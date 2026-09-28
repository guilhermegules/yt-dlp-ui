import { create } from 'zustand'
import type { AppSettings, DownloadOptions, HistoryEntry, YtDlpInfo } from '@shared/types'

const FALLBACK: AppSettings = {
  outputDir: '',
  maxConcurrent: 3,
  options: {
    format: 'bv*+ba/b',
    audioOnly: false,
    audioFormat: 'mp3',
    audioQuality: '0',
    subtitleLangs: [],
    embedSubtitles: true,
    writeSubs: false,
    autoSubs: false,
    thumbnail: true,
    embedThumbnail: true,
    embedMetadata: true,
    embedChapters: true,
    writeInfoJson: false,
    archive: true,
    cookiesFromBrowser: null,
    rateLimit: null,
    concurrentFragments: 4,
    filenameTemplate: '%(title).200B [%(id)s].%(ext)s',
    sponsorBlock: false,
    sponsorBlockCategories: ['sponsor', 'intro', 'outro', 'selfpromo'],
    sectionStart: null,
    sectionEnd: null,
    extraArgs: ''
  }
}

interface SettingsState {
  settings: AppSettings
  info: YtDlpInfo | null
  history: HistoryEntry[]
  loaded: boolean
  init: () => Promise<void>
  patchSettings: (patch: Partial<Omit<AppSettings, 'options'>>) => Promise<void>
  patchOptions: (patch: Partial<Omit<DownloadOptions, 'outputDir'>>) => Promise<void>
  setOutputDir: (dir: string) => Promise<void>
  refreshInfo: () => Promise<void>
  refreshHistory: () => Promise<void>
  removeHistory: (id: string) => Promise<void>
  clearHistory: () => Promise<void>
}

export const useSettings = create<SettingsState>((set, get) => ({
  settings: FALLBACK,
  info: null,
  history: [],
  loaded: false,

  init: async () => {
    const [settings, info, history] = await Promise.all([
      window.ytdlp.getSettings(),
      window.ytdlp.getInfo(),
      window.ytdlp.listHistory()
    ])
    set({ settings, info, history, loaded: true })
  },

  patchSettings: async (patch) => {
    const settings = await window.ytdlp.setSettings(patch)
    set({ settings })
  },

  patchOptions: async (patch) => {
    const settings = await window.ytdlp.setSettings({ options: patch })
    set({ settings })
  },

  setOutputDir: async (dir) => {
    const settings = await window.ytdlp.setSettings({ outputDir: dir })
    set({ settings })
  },

  refreshInfo: async () => {
    const info = await window.ytdlp.getInfo()
    set({ info })
  },

  refreshHistory: async () => {
    const history = await window.ytdlp.listHistory()
    set({ history })
  },

  removeHistory: async (id) => {
    await window.ytdlp.removeHistory(id)
    await get().refreshHistory()
  },

  clearHistory: async () => {
    await window.ytdlp.clearHistory()
    set({ history: [] })
  }
}))
