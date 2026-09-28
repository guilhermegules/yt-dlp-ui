import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import type {
  AppSettings,
  AppSettingsPatch,
  DownloadJob,
  DownloadOptions,
  DownloadProgress,
  HistoryEntry,
  JobStatus,
  VideoInfo,
  YtDlpInfo
} from '@shared/types'

export interface YtDlpApi {
  getInfo: () => Promise<YtDlpInfo>
  getSettings: () => Promise<AppSettings>
  setSettings: (patch: AppSettingsPatch) => Promise<AppSettings>
  probeUrl: (url: string) => Promise<VideoInfo>
  addJobs: (
    items: {
      url: string
      title: string
      thumbnail?: string | null
      uploader?: string | null
      duration?: number | null
      playlistTitle?: string | null
    }[],
    options?: Partial<DownloadOptions>
  ) => Promise<DownloadJob[]>
  listJobs: () => Promise<DownloadJob[]>
  pauseJob: (id: string) => Promise<void>
  resumeJob: (id: string) => Promise<void>
  retryJob: (id: string) => Promise<void>
  cancelJob: (id: string) => Promise<void>
  removeJob: (id: string) => Promise<void>
  clearFinishedJobs: () => Promise<void>
  pickDirectory: () => Promise<string | null>
  pickFile: (title?: string) => Promise<string | null>
  openPath: (path: string) => Promise<boolean>
  showInFolder: (path: string) => Promise<boolean>
  openExternal: (url: string) => Promise<boolean>
  ensureDir: (path: string) => Promise<string | null>
  listHistory: () => Promise<HistoryEntry[]>
  removeHistory: (id: string) => Promise<void>
  clearHistory: () => Promise<void>
  onProgress: (cb: (id: string, progress: DownloadProgress) => void) => () => void
  onStatus: (cb: (id: string, status: JobStatus, error?: string | null) => void) => () => void
  onDone: (cb: (job: DownloadJob) => void) => () => void
  onLog: (cb: (id: string, line: string) => void) => () => void
  onYtDlpInfo: (cb: (info: YtDlpInfo) => void) => () => void
}

const api: YtDlpApi = {
  getInfo: () => ipcRenderer.invoke('yt-dlp:info'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (patch) => ipcRenderer.invoke('settings:set', patch),
  probeUrl: (url) => ipcRenderer.invoke('probe:url', url),
  addJobs: (items, options) => ipcRenderer.invoke('queue:add', { items, options }),
  listJobs: () => ipcRenderer.invoke('queue:list'),
  pauseJob: (id) => ipcRenderer.invoke('queue:pause', id),
  resumeJob: (id) => ipcRenderer.invoke('queue:resume', id),
  retryJob: (id) => ipcRenderer.invoke('queue:retry', id),
  cancelJob: (id) => ipcRenderer.invoke('queue:cancel', id),
  removeJob: (id) => ipcRenderer.invoke('queue:remove', id),
  clearFinishedJobs: () => ipcRenderer.invoke('queue:clear-finished'),
  pickDirectory: () => ipcRenderer.invoke('dialog:pick-dir'),
  pickFile: (title) => ipcRenderer.invoke('dialog:pick-file', title),
  openPath: (path) => ipcRenderer.invoke('shell:open-path', path),
  showInFolder: (path) => ipcRenderer.invoke('shell:show-in-folder', path),
  openExternal: (url) => ipcRenderer.invoke('shell:open-external', url),
  ensureDir: (path) => ipcRenderer.invoke('path:ensure-dir', path),
  listHistory: () => ipcRenderer.invoke('history:list'),
  removeHistory: (id) => ipcRenderer.invoke('history:remove', id),
  clearHistory: () => ipcRenderer.invoke('history:clear'),

  onProgress: (cb) => subscribe('job:progress', cb),
  onStatus: (cb) => subscribe('job:status', cb),
  onDone: (cb) => subscribe('job:done', cb),
  onLog: (cb) => subscribe('job:log', cb),
  onYtDlpInfo: (cb) => subscribe('yt-dlp:info', cb)
}

function subscribe<T extends unknown[]>(channel: string, cb: (...args: T) => void): () => void {
  const listener = (_event: Electron.IpcRendererEvent, ...args: T): void => cb(...args)
  ipcRenderer.on(channel, listener)
  return () => {
    ipcRenderer.removeListener(channel, listener)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('ytdlp', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore -- contextBridge is unavailable when isolation is off, fall back to globals
  window.electron = electronAPI
  // @ts-ignore -- contextBridge is unavailable when isolation is off, fall back to globals
  window.ytdlp = api
}
