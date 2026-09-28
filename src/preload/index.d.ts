import type { ElectronAPI } from '@electron-toolkit/preload'
import type { YtDlpApi } from './index'

declare global {
  interface Window {
    electron: ElectronAPI
    ytdlp: YtDlpApi
  }
}

export {}
