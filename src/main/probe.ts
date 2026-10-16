import { execFile } from 'node:child_process'
import type { FormatOption, PlaylistEntry, SubtitleLang, VideoInfo } from '@shared/types'
import { buildProbeArgs } from './args'
import { getCachedYtDlpInfo } from './binaries'
import { getSettings } from './store'

interface RawFormat {
  format_id?: string
  ext?: string
  resolution?: string
  fps?: number | null
  vcodec?: string
  acodec?: string
  filesize?: number | null
  filesize_approx?: number | null
  tbr?: number | null
  abr?: number | null
  protocol?: string
  format_note?: string | null
}

interface RawEntry {
  id?: string
  title?: string
  url?: string
  webpage_url?: string
  duration?: number | null
  thumbnail?: string | null
  uploader?: string | null
}

interface RawInfo {
  _type?: string
  id?: string
  title?: string
  uploader?: string | null
  uploader_url?: string | null
  duration?: number | null
  thumbnail?: string | null
  is_live?: boolean
  extractor?: string
  extractor_key?: string
  webpage_url?: string
  original_url?: string
  playlist_title?: string | null
  playlist_count?: number | null
  entries?: RawEntry[] | null
  formats?: RawFormat[]
  subtitles?: Record<string, { ext?: string; name?: string }[]>
  automatic_captions?: Record<string, { ext?: string; name?: string }[]>
}

const NO_CODEC = 'none'

function detectHdr(raw: RawFormat): boolean {
  if (/hdr|hlg|pq|dolby.?vision|dv/i.test(raw.format_note ?? '')) return true
  const vcodec = raw.vcodec ?? ''
  if (/^vp0?9(\.\d+)?/i.test(vcodec)) return /\.2\b/.test(vcodec)
  if (/^av01/i.test(vcodec)) return /hdr|hlg/i.test(raw.format_note ?? '')
  return false
}

function toFormat(raw: RawFormat): FormatOption {
  const vcodec = raw.vcodec && raw.vcodec !== NO_CODEC ? raw.vcodec : 'none'
  const acodec = raw.acodec && raw.acodec !== NO_CODEC ? raw.acodec : 'none'
  return {
    formatId: String(raw.format_id ?? ''),
    ext: raw.ext ?? 'unknown',
    resolution: raw.resolution ?? 'audio only',
    fps: raw.fps ?? null,
    vcodec,
    acodec,
    filesize: raw.filesize ?? null,
    filesizeApprox: raw.filesize_approx ?? null,
    tbr: raw.tbr ?? null,
    abr: raw.abr ?? null,
    protocol: raw.protocol ?? 'https',
    note: raw.format_note ?? null,
    hasVideo: vcodec !== 'none',
    hasAudio: acodec !== 'none',
    isHdr: detectHdr(raw)
  }
}

function toSubs(
  source: Record<string, { ext?: string; name?: string }[]> | undefined,
  isAutomatic: boolean
): SubtitleLang[] {
  if (!source) return []
  return Object.entries(source)
    .map(([code, entries]) => {
      const formats = Array.isArray(entries) ? entries.map((e) => e?.ext ?? 'vtt') : []
      return {
        code,
        name: entries?.[0]?.name ?? code,
        isAutomatic,
        formats
      }
    })
    .filter((sub) => sub.formats.length > 0)
    .sort((a, b) => a.code.localeCompare(b.code))
}

function runYtDlp(args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
  return new Promise((resolve, reject) => {
    const info = getCachedYtDlpInfo()
    if (!info.path) {
      reject(new Error(info.error ?? 'yt-dlp not found'))
      return
    }
    const binary = info.path
    execFile(
      binary,
      args,
      { maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: 'utf8' },
      (error, stdout, stderr) => {
        if (error && (error as NodeJS.ErrnoException & { code?: number }).code === 'ENOENT') {
          reject(new Error('yt-dlp not found'))
          return
        }
        const code = error ? ((error as unknown as { code?: number }).code ?? 1) : 0
        if (error && typeof code !== 'number') {
          reject(new Error(error.message))
          return
        }
        resolve({ stdout: stdout ?? '', stderr: stderr ?? '', code })
      }
    )
  })
}

export async function probeUrl(url: string): Promise<VideoInfo> {
  const settings = getSettings()
  const { cookiesFromBrowser, extraArgs } = settings.options
  const args = buildProbeArgs(url, cookiesFromBrowser, extraArgs)
  const { stdout, stderr } = await runYtDlp(args)

  let data: RawInfo | null = null
  try {
    data = JSON.parse(stdout) as RawInfo | null
  } catch {
    data = null
  }

  if (!data || typeof data !== 'object') {
    const errorLine =
      stderr
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.startsWith('ERROR:')) ??
      stderr
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l.length > 0)
    throw new Error(
      errorLine ? errorLine.replace(/^ERROR:\s*/, '') : 'Could not read metadata from yt-dlp'
    )
  }

  if (data._type === 'playlist' || data._type === 'multi_video') {
    const entries: PlaylistEntry[] = (data.entries ?? [])
      .filter((entry): entry is RawEntry => Boolean(entry))
      .map((entry, index) => ({
        id: entry.id ?? `entry-${index}`,
        title: entry.title ?? entry.id ?? `Item ${index + 1}`,
        url: entry.url ?? entry.webpage_url ?? '',
        duration: entry.duration ?? null,
        thumbnail: entry.thumbnail ?? null,
        uploader: entry.uploader ?? null,
        selected: true
      }))
      .filter((entry) => entry.url.length > 0)

    return {
      id: data.id ?? url,
      title: data.title ?? 'Playlist',
      uploader: data.uploader ?? null,
      uploaderUrl: data.uploader_url ?? null,
      duration: data.duration ?? null,
      thumbnail: data.thumbnail ?? null,
      isLive: false,
      isPlaylist: true,
      extractor: data.extractor_key ?? data.extractor ?? 'generic',
      webpageUrl: data.webpage_url ?? url,
      playlistTitle: data.title ?? null,
      playlistCount: data.playlist_count ?? entries.length,
      entries,
      formats: [],
      subtitles: [],
      automaticCaptions: []
    }
  }

  const formats = (data.formats ?? []).filter((f): f is RawFormat => Boolean(f)).map(toFormat)

  return {
    id: data.id ?? url,
    title: data.title ?? 'Untitled',
    uploader: data.uploader ?? null,
    uploaderUrl: data.uploader_url ?? null,
    duration: data.duration ?? null,
    thumbnail: data.thumbnail ?? null,
    isLive: Boolean(data.is_live),
    isPlaylist: false,
    extractor: data.extractor_key ?? data.extractor ?? 'generic',
    webpageUrl: data.webpage_url ?? data.original_url ?? url,
    playlistTitle: null,
    playlistCount: null,
    entries: null,
    formats,
    subtitles: toSubs(data.subtitles, false),
    automaticCaptions: toSubs(data.automatic_captions, true)
  }
}
