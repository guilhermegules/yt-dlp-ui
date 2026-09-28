export type JobStatus =
  'queued' | 'downloading' | 'merging' | 'done' | 'error' | 'canceled' | 'paused'

export interface FormatOption {
  formatId: string
  ext: string
  resolution: string
  fps: number | null
  vcodec: string
  acodec: string
  filesize: number | null
  filesizeApprox: number | null
  tbr: number | null
  abr: number | null
  protocol: string
  note: string | null
  hasVideo: boolean
  hasAudio: boolean
  isHdr: boolean
}

export interface SubtitleLang {
  code: string
  name: string
  isAutomatic: boolean
  formats: string[]
}

export interface VideoInfo {
  id: string
  title: string
  uploader: string | null
  uploaderUrl: string | null
  duration: number | null
  thumbnail: string | null
  isLive: boolean
  isPlaylist: boolean
  extractor: string
  webpageUrl: string
  playlistTitle: string | null
  playlistCount: number | null
  entries: PlaylistEntry[] | null
  formats: FormatOption[]
  subtitles: SubtitleLang[]
  automaticCaptions: SubtitleLang[]
}

export interface PlaylistEntry {
  id: string
  title: string
  url: string
  duration: number | null
  thumbnail: string | null
  uploader: string | null
  selected: boolean
}

export interface DownloadOptions {
  outputDir: string
  format: string
  audioOnly: boolean
  audioFormat: string
  audioQuality: string
  subtitleLangs: string[]
  embedSubtitles: boolean
  writeSubs: boolean
  autoSubs: boolean
  thumbnail: boolean
  embedThumbnail: boolean
  embedMetadata: boolean
  embedChapters: boolean
  writeInfoJson: boolean
  archive: boolean
  cookiesFromBrowser: string | null
  rateLimit: string | null
  concurrentFragments: number
  filenameTemplate: string
  sponsorBlock: boolean
  sponsorBlockCategories: string[]
  sectionStart: number | null
  sectionEnd: number | null
  extraArgs: string
}

export interface DownloadProgress {
  status: 'downloading' | 'merging' | 'finished'
  percent: number
  downloadedBytes: number
  totalBytes: number | null
  totalBytesEstimate: number | null
  speed: number | null
  eta: number | null
  fragmentIndex: number | null
  fragmentCount: number | null
  filename: string | null
  raw: string
}

export interface DownloadJob {
  id: string
  url: string
  title: string
  thumbnail: string | null
  uploader: string | null
  duration: number | null
  playlistTitle: string | null
  status: JobStatus
  progress: DownloadProgress | null
  error: string | null
  outputPath: string | null
  options: DownloadOptions
  createdAt: number
  finishedAt: number | null
}

export interface HistoryEntry {
  id: string
  title: string
  url: string
  uploader: string | null
  thumbnail: string | null
  duration: number | null
  outputPath: string | null
  finishedAt: number
}

export interface AppSettings {
  outputDir: string
  options: Omit<DownloadOptions, 'outputDir'>
  maxConcurrent: number
}

export type AppSettingsPatch = {
  outputDir?: string
  maxConcurrent?: number
  options?: Partial<Omit<DownloadOptions, 'outputDir'>>
}

export interface YtDlpInfo {
  path: string
  version: string
  ffmpegPath: string | null
  ffprobePath: string | null
  error: string | null
}

export interface YtDlpEventMap {
  'job:progress': (id: string, progress: DownloadProgress) => void
  'job:status': (id: string, status: JobStatus, error?: string | null) => void
  'job:done': (job: DownloadJob) => void
  'job:log': (id: string, line: string) => void
  'yt-dlp:info': (info: YtDlpInfo) => void
}

export type YtDlpEventName = keyof YtDlpEventMap
