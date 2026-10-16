import type { DownloadOptions } from '@shared/types'

const SPONSOR_CATEGORIES = [
  'sponsor',
  'intro',
  'outro',
  'selfpromo',
  'interaction',
  'music_offtopic',
  'preview',
  'filler',
  'poi_highlight'
] as const

function parseExtraArgs(raw: string): string[] {
  if (!raw.trim()) return []
  const args: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  let started = false
  for (const char of raw) {
    if (quote) {
      if (char === quote) {
        quote = null
      } else {
        current += char
      }
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      started = true
      continue
    }
    if (/\s/.test(char)) {
      if (current || started) args.push(current)
      current = ''
      started = false
      continue
    }
    current += char
  }
  if (current || started) args.push(current)
  return args
}

export interface BuildArgsResult {
  args: string[]
  outtmpl: string
}

function isValidSection(start: number | null, end: number | null): boolean {
  if (start == null && end == null) return false
  const from = start ?? 0
  const to = end ?? Number.POSITIVE_INFINITY
  if (!Number.isFinite(from) || from < 0) return false
  return to > from
}

export function buildSectionSpec(start: number | null, end: number | null): string | null {
  if (!isValidSection(start, end)) return null
  const from = start ?? 0
  const to = end ?? Number.POSITIVE_INFINITY
  const toLabel = Number.isFinite(to) ? String(Math.floor(to)) : 'inf'
  return `*${Math.floor(from)}-${toLabel}`
}

export function buildDownloadArgs(options: DownloadOptions, printFile: string): string[] {
  const args: string[] = [
    '--newline',
    '--no-colors',
    '--progress',
    '--progress-template',
    'download:@@PGL@@{"p":%(progress)s,"d":%(progress.downloaded_bytes)s,"t":%(progress.total_bytes)s,"te":%(progress.total_bytes_estimate)s,"s":%(progress.speed)s,"e":%(progress.eta)s,"fi":%(progress.fragment_index)s,"fc":%(progress.fragment_count)s,"f":"%(info.filename)s"}',
    '--progress-template',
    'postprocess:@@PPL@@%(progress.status)s',
    '--print-to-file',
    'after_move:%(filepath)s',
    printFile
  ]

  if (options.audioOnly) {
    args.push('-x', '--audio-format', options.audioFormat || 'mp3')
    if (options.audioQuality && options.audioQuality !== '0') {
      args.push('--audio-quality', options.audioQuality)
    }
  } else if (options.format && options.format !== 'best') {
    args.push('-f', options.format)
  }

  const outtmpl = options.filenameTemplate?.trim() || '%(title).200B [%(id)s].%(ext)s'
  args.push('-o', `${options.outputDir}/${outtmpl}`)

  const section = buildSectionSpec(options.sectionStart, options.sectionEnd)
  if (section) {
    args.push('--download-sections', section, '--force-keyframes-at-cuts')
  }

  if (options.subtitleLangs.length > 0) {
    const langs = options.subtitleLangs.join(',')
    if (options.embedSubtitles) {
      args.push('--embed-subs', '--sub-format', 'srt/best')
    }
    if (options.writeSubs) {
      args.push('--write-subs', '--sub-format', 'srt/best')
    }
    args.push('--sub-langs', `${langs}${options.autoSubs ? ',*' : ''}`)
  } else if (options.autoSubs) {
    args.push('--write-auto-subs', '--sub-format', 'srt/best', '--sub-langs', '*')
  }

  if (options.thumbnail) {
    args.push('--write-thumbnail', '--convert-thumbnails', 'jpg')
  }
  if (options.embedThumbnail && !options.audioOnly) {
    args.push('--embed-thumbnail')
  }
  if (options.embedMetadata) {
    args.push('--embed-metadata')
  }
  if (options.embedChapters) {
    args.push('--embed-chapters')
  }
  if (options.writeInfoJson) {
    args.push('--write-info-json')
  }
  if (options.archive) {
    args.push('--download-archive', `${options.outputDir}/archive.txt`)
  }
  if (options.sponsorBlock && options.sponsorBlockCategories.length > 0) {
    const valid = options.sponsorBlockCategories.filter((c) =>
      (SPONSOR_CATEGORIES as readonly string[]).includes(c)
    )
    if (valid.length > 0) {
      args.push('--sponsorblock-remove', valid.join(','))
    }
  }
  if (options.cookiesFromBrowser) {
    args.push('--cookies-from-browser', options.cookiesFromBrowser)
  }
  if (options.rateLimit) {
    args.push('-r', options.rateLimit)
  }
  if (options.concurrentFragments > 1) {
    args.push('--concurrent-fragments', String(options.concurrentFragments))
  }

  args.push('--no-mtime')
  const extra = parseExtraArgs(options.extraArgs)
  if (!extra.some((arg) => arg === '--extractor-args' || arg.startsWith('--extractor-args='))) {
    args.push('--extractor-args', 'youtube:player_client=web_safari,default')
  }
  args.push(...extra)

  return args
}

export function buildProbeArgs(
  url: string,
  cookiesFromBrowser: string | null,
  extraArgs = ''
): string[] {
  const args = ['-J', '--flat-playlist', '--no-warnings', '--no-playlist-reverse']
  if (cookiesFromBrowser) {
    args.push('--cookies-from-browser', cookiesFromBrowser)
  }
  const extra = parseExtraArgs(extraArgs)
  if (!extra.some((arg) => arg === '--extractor-args' || arg.startsWith('--extractor-args='))) {
    args.push('--extractor-args', 'youtube:player_client=web_safari,default')
  }
  args.push(...extra)
  args.push('--', url)
  return args
}
