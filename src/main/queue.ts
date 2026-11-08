import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { readFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { BrowserWindow } from 'electron'
import { randomUUID } from 'node:crypto'
import type { DownloadJob, DownloadOptions, DownloadProgress, JobStatus } from '@shared/types'
import { buildDownloadArgs } from './args'
import { getCachedYtDlpInfo } from './binaries'
import { parseLine } from './progress'
import { addHistoryEntries, getSettings } from './store'

export interface QueueInput {
  url: string
  title: string
  thumbnail?: string | null
  uploader?: string | null
  duration?: number | null
  playlistTitle?: string | null
}

interface Entry {
  job: DownloadJob
  child: ChildProcessWithoutNullStreams | null
  stopReason: 'pause' | 'cancel' | null
  printFile: string | null
  lastEmit: number
  pending: DownloadProgress | null
}

const entries = new Map<string, Entry>()
const PROGRESS_INTERVAL_MS = 180

function broadcast(channel: string, ...args: unknown[]): void {
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, ...args)
  }
}

function setStatus(job: DownloadJob, status: JobStatus, error: string | null = null): void {
  job.status = status
  job.error = error
  if (status === 'done' || status === 'error' || status === 'canceled') {
    job.finishedAt = Date.now()
  }
  broadcast('job:status', job.id, status, error)
}

function printFileFor(id: string): string {
  const dir = join(tmpdir(), 'yt-dlp-ui')
  mkdirSync(dir, { recursive: true })
  return join(dir, `${id}.out`)
}

async function readPrintFile(path: string | null): Promise<string | null> {
  if (!path) return null
  try {
    const content = (await readFile(path, 'utf8')).trim()
    const lines = content.split(/\r?\n/).filter(Boolean)
    const last = lines.at(-1)
    return last && last.length > 0 ? last : null
  } catch {
    return null
  }
}

function killTree(child: ChildProcessWithoutNullStreams): void {
  if (child.pid == null) return
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true })
  } else {
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      child.kill('SIGTERM')
    }
  }
}

function cleanupPartials(filename: string | null): void {
  if (!filename) return
  for (const suffix of ['.part', '.ytdl', '.temp'] as const) {
    try {
      rmSync(`${filename}${suffix}`, { force: true })
    } catch {
      /* best effort */
    }
  }
}

function handleLine(entry: Entry, line: string): void {
  broadcast('job:log', entry.job.id, line)
  const parsed = parseLine(line)
  if (!parsed) return

  switch (parsed.kind) {
    case 'progress': {
      entry.job.progress = parsed.progress
      entry.pending = parsed.progress
      const now = Date.now()
      if (now - entry.lastEmit >= PROGRESS_INTERVAL_MS) {
        entry.lastEmit = now
        broadcast('job:progress', entry.job.id, parsed.progress)
      }
      break
    }
    case 'postprocess': {
      if (parsed.status) {
        entry.job.status = 'merging'
        broadcast('job:status', entry.job.id, 'merging', null)
      }
      break
    }
    case 'destination':
    case 'merge':
    case 'already-downloaded': {
      entry.job.outputPath = parsed.path
      break
    }
    case 'error': {
      entry.job.error = parsed.message
      break
    }
  }
}

function finalize(entry: Entry, code: number | null): void {
  const { job } = entry
  if (entry.stopReason === 'cancel') {
    if (entry.pending?.filename) cleanupPartials(entry.pending.filename)
    setStatus(job, 'canceled')
  } else if (entry.stopReason === 'pause') {
    setStatus(job, 'paused')
  } else if (code === 0) {
    setStatus(job, 'done')
  } else {
    setStatus(job, 'error', job.error ?? `yt-dlp exited with code ${code ?? 'unknown'}`)
  }

  void readPrintFile(entry.printFile).then((filepath) => {
    if (filepath) job.outputPath = filepath
    if (entry.printFile) void unlink(entry.printFile).catch(() => undefined)
    if (job.status === 'done') {
      addHistoryEntries([
        {
          id: job.id,
          title: job.title,
          url: job.url,
          uploader: job.uploader,
          thumbnail: job.thumbnail,
          duration: job.duration,
          outputPath: job.outputPath,
          finishedAt: job.finishedAt ?? Date.now()
        }
      ])
    }
    broadcast('job:done', { ...job })
    pump()
  })
}

function start(entry: Entry): void {
  const { job } = entry
  const info = getCachedYtDlpInfo()
  if (!info.path) {
    setStatus(job, 'error', info.error ?? 'yt-dlp not found')
    return
  }

  try {
    mkdirSync(job.options.outputDir, { recursive: true })
  } catch (err) {
    setStatus(job, 'error', `Cannot create output folder: ${(err as Error).message}`)
    return
  }

  const printFile = printFileFor(job.id)
  if (existsSync(printFile)) rmSync(printFile, { force: true })
  entry.printFile = printFile
  entry.stopReason = null

  const args = [...buildDownloadArgs(job.options, printFile), '--', job.url]
  const hasFfmpegLocation = args.some(
    (arg) => arg === '--ffmpeg-location' || arg.startsWith('--ffmpeg-location=')
  )
  if (!hasFfmpegLocation && info.ffmpegPath && existsSync(info.ffmpegPath)) {
    args.unshift('--ffmpeg-location', info.ffmpegPath)
  }

  const child = spawn(info.path, args, { windowsHide: true, stdio: 'pipe' })
  entry.child = child
  entry.lastEmit = 0
  entry.pending = null
  job.progress = null
  job.error = null
  setStatus(job, 'downloading')

  let stdoutBuffer = ''
  let stderrBuffer = ''
  const makeLineHandler =
    (bufferName: 'stdout' | 'stderr') =>
    (chunk: Buffer): void => {
      const buffer =
        bufferName === 'stdout' ? stdoutBuffer + chunk.toString() : stderrBuffer + chunk.toString()
      const lines = buffer.split(/\r?\n/)
      const remainder = lines.pop() ?? ''
      if (bufferName === 'stdout') stdoutBuffer = remainder
      else stderrBuffer = remainder
      for (const line of lines) handleLine(entry, line)
    }
  child.stdout.on('data', makeLineHandler('stdout'))
  child.stderr.on('data', makeLineHandler('stderr'))

  child.on('error', (err) => {
    entry.child = null
    setStatus(job, 'error', err.message)
    void readPrintFile(entry.printFile).then(() => {
      broadcast('job:done', { ...job })
      pump()
    })
  })

  child.on('close', (code) => {
    entry.child = null
    if (stdoutBuffer.trim()) handleLine(entry, stdoutBuffer)
    if (stderrBuffer.trim()) handleLine(entry, stderrBuffer)
    if (entry.pending) broadcast('job:progress', job.id, entry.pending)
    finalize(entry, code)
  })
}

function pump(): void {
  const settings = getSettings()
  let active = [...entries.values()].filter((e) => e.child != null).length
  for (const entry of entries.values()) {
    if (active >= settings.maxConcurrent) return
    if (entry.job.status === 'queued' && entry.child == null) {
      start(entry)
      active++
    }
  }
}

export function addJobs(inputs: QueueInput[], options: DownloadOptions): DownloadJob[] {
  const created = inputs.map<DownloadJob>((input) => ({
    id: randomUUID(),
    url: input.url,
    title: input.title,
    thumbnail: input.thumbnail ?? null,
    uploader: input.uploader ?? null,
    duration: input.duration ?? null,
    playlistTitle: input.playlistTitle ?? null,
    status: 'queued',
    progress: null,
    error: null,
    outputPath: null,
    options,
    createdAt: Date.now(),
    finishedAt: null
  }))
  for (const job of created) {
    entries.set(job.id, {
      job,
      child: null,
      stopReason: null,
      printFile: null,
      lastEmit: 0,
      pending: null
    })
  }
  pump()
  return created
}

export function listJobs(): DownloadJob[] {
  return [...entries.values()].map((e) => e.job).sort((a, b) => a.createdAt - b.createdAt)
}

export function pauseJob(id: string): void {
  const entry = entries.get(id)
  if (!entry || !entry.child) return
  entry.stopReason = 'pause'
  killTree(entry.child)
}

export function resumeJob(id: string): void {
  const entry = entries.get(id)
  if (!entry) return
  if (entry.child) return
  if (entry.job.status !== 'paused' && entry.job.status !== 'error') return
  entry.job.status = 'queued'
  entry.stopReason = null
  broadcast('job:status', id, 'queued', null)
  pump()
}

export function retryJob(id: string): void {
  const entry = entries.get(id)
  if (!entry) return
  if (entry.job.status !== 'error' && entry.job.status !== 'canceled') return
  entry.job.status = 'queued'
  entry.job.error = null
  entry.stopReason = null
  broadcast('job:status', id, 'queued', null)
  pump()
}

export function cancelJob(id: string): void {
  const entry = entries.get(id)
  if (!entry) return
  entry.stopReason = 'cancel'
  if (entry.child) {
    killTree(entry.child)
  } else {
    setStatus(entry.job, 'canceled')
    broadcast('job:done', { ...entry.job })
    pump()
  }
}

export function removeJob(id: string): void {
  const entry = entries.get(id)
  if (!entry) return
  if (entry.child) {
    entry.stopReason = 'cancel'
    killTree(entry.child)
  }
  entries.delete(id)
}

export function clearFinishedJobs(): void {
  for (const entry of [...entries.values()]) {
    const { status } = entry.job
    if (status === 'done' || status === 'error' || status === 'canceled') {
      if (!entry.child) entries.delete(entry.job.id)
    }
  }
}

export function stopAll(): void {
  for (const entry of entries.values()) {
    if (entry.child) {
      entry.stopReason = 'pause'
      killTree(entry.child)
    }
  }
}
