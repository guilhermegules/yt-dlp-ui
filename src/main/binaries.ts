import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import type { YtDlpInfo } from '@shared/types'

let cached: { key: string; info: YtDlpInfo } | null = null

function bundledBinDir(): string | null {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'bin')
  }
  const devBin = join(app.getAppPath(), 'resources', 'bin')
  if (existsSync(devBin)) return devBin
  const cwdBin = join(process.cwd(), 'resources', 'bin')
  if (existsSync(cwdBin)) return cwdBin
  return null
}

function candidatesFor(name: string, extra: string[] = []): string[] {
  const exe = process.platform === 'win32' ? `${name}.exe` : name
  const list = [...extra]
  const bundled = bundledBinDir()
  if (bundled) list.push(join(bundled, exe))
  list.push(exe)
  return list
}

function probe(cmd: string, args: string[]): { ok: boolean; output: string } {
  try {
    const res = spawnSync(cmd, args, {
      encoding: 'utf8',
      windowsHide: true,
      shell: false,
      timeout: 15000
    })
    if (res.error) return { ok: false, output: res.error.message }
    const output = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim()
    return { ok: res.status === 0, output }
  } catch (err) {
    return { ok: false, output: err instanceof Error ? err.message : String(err) }
  }
}

function versionFlags(name: string): string[] {
  return name === 'yt-dlp' ? ['--version'] : ['-version', '--version']
}

function probeVersion(cmd: string, name: string): { ok: boolean; output: string } {
  let result = { ok: false, output: '' }
  for (const flag of versionFlags(name)) {
    result = probe(cmd, [flag])
    if (result.ok) return result
  }
  return result
}

function findExecutable(name: string, extra: string[] = []): string | null {
  for (const candidate of candidatesFor(name, extra)) {
    if (candidate.includes('/') || candidate.includes('\\')) {
      if (existsSync(candidate)) return candidate
      continue
    }
    const { ok } = probeVersion(candidate, name)
    if (ok) return candidate
  }
  return null
}

export function resolveYtDlp(override?: string | null): string | null {
  if (override && existsSync(override)) return override
  return findExecutable('yt-dlp', process.env['YTDLP_PATH'] ? [process.env['YTDLP_PATH']] : [])
}

export function resolveFfmpeg(override?: string | null): string | null {
  if (override && existsSync(override)) return override
  return findExecutable('ffmpeg', process.env['FFMPEG_PATH'] ? [process.env['FFMPEG_PATH']] : [])
}

export function getYtDlpInfo(
  ytdlpOverride?: string | null,
  ffmpegOverride?: string | null
): YtDlpInfo {
  const ytdlpPath = resolveYtDlp(ytdlpOverride)
  if (!ytdlpPath) {
    return {
      path: '',
      version: '',
      ffmpegPath: null,
      ffprobePath: null,
      error: 'yt-dlp was not found. Install it or set the binary path in Settings.'
    }
  }
  const versionRes = probeVersion(ytdlpPath, 'yt-dlp')
  const ffmpegPath = resolveFfmpeg(ffmpegOverride)
  return {
    path: ytdlpPath,
    version: versionRes.ok ? versionRes.output.split(/\r?\n/)[0] : 'unknown',
    ffmpegPath,
    ffprobePath: ffmpegPath ? ffmpegPath.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1') : null,
    error: null
  }
}

export function invalidateBinaryCache(): void {
  cached = null
}

export function getCachedYtDlpInfo(settings?: {
  ytdlpPath?: string | null
  ffmpegPath?: string | null
}): YtDlpInfo {
  const key = `${settings?.ytdlpPath ?? ''}|${settings?.ffmpegPath ?? ''}`
  if (!cached || cached.key !== key) {
    cached = { key, info: getYtDlpInfo(settings?.ytdlpPath, settings?.ffmpegPath) }
  }
  return cached.info
}
