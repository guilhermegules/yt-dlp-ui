import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { delimiter, join, resolve } from 'node:path'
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

function staticBinDir(): string | null {
  try {
    const staticDir = join(app.getAppPath(), 'node_modules', 'ffmpeg-ffprobe-static')
    if (existsSync(staticDir)) return staticDir
    const cwdStatic = join(process.cwd(), 'node_modules', 'ffmpeg-ffprobe-static')
    if (existsSync(cwdStatic)) return cwdStatic
  } catch {
    // ignore
  }
  return null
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

function resolveInPath(name: string): string | null {
  const isWin = process.platform === 'win32'
  const pathEnv = process.env.PATH ?? ''
  const dirs = pathEnv.split(delimiter)
  const extensions = isWin ? (process.env.PATHEXT?.split(';') ?? ['.exe', '.cmd', '.bat']) : ['']

  for (const dir of dirs) {
    if (!dir) continue
    for (const ext of extensions) {
      const candidateName =
        isWin && !name.toLowerCase().endsWith(ext.toLowerCase()) ? `${name}${ext}` : name
      const full = join(dir, candidateName)
      try {
        if (existsSync(full)) {
          return full
        }
      } catch {
        // ignore
      }
    }
  }

  const lookupCmd = isWin ? 'where' : 'which'
  const res = probe(lookupCmd, [name])
  if (res.ok) {
    const hit = res.output
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('.'))
    if (hit && existsSync(hit)) return hit
  }

  return null
}

function candidatesFor(name: string, extra: string[] = []): string[] {
  const exe = process.platform === 'win32' ? `${name}.exe` : name
  const list: string[] = []

  for (const item of extra) {
    if (!item) continue
    const full = resolve(item)
    if (existsSync(full)) {
      try {
        if (statSync(full).isDirectory()) {
          list.push(join(full, exe))
          continue
        }
      } catch {
        // ignore
      }
      list.push(full)
    } else {
      list.push(item)
    }
  }

  const bundled = bundledBinDir()
  if (bundled) list.push(join(bundled, exe))

  if (name === 'ffmpeg' || name === 'ffprobe') {
    const staticDir = staticBinDir()
    if (staticDir) list.push(join(staticDir, exe))
  }

  const inPath = resolveInPath(name)
  if (inPath) list.push(inPath)

  list.push(exe)
  return list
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
  let ffprobePath: string | null = null
  if (ffmpegPath) {
    const siblingProbe = ffmpegPath.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1')
    if (siblingProbe !== ffmpegPath && existsSync(siblingProbe)) {
      ffprobePath = siblingProbe
    } else {
      ffprobePath = findExecutable('ffprobe')
    }
  }
  return {
    path: ytdlpPath,
    version: versionRes.ok ? versionRes.output.split(/\r?\n/)[0] : 'unknown',
    ffmpegPath,
    ffprobePath,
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
