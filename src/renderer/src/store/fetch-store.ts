import { create } from 'zustand'
import type { PlaylistEntry, SubtitleLang, VideoInfo } from '@shared/types'
import { formatDuration, parseTimestamp } from '@/lib/utils'

interface FetchState {
  url: string
  info: VideoInfo | null
  loading: boolean
  error: string | null
  selectedEntries: Record<string, boolean>
  selectedFormat: string
  selectedSubs: string[]
  rangeStart: string
  rangeEnd: string
  setUrl: (url: string) => void
  analyze: (url?: string) => Promise<void>
  reset: () => void
  toggleEntry: (id: string) => void
  setAllEntries: (selected: boolean) => void
  invertEntries: () => void
  setSelectedFormat: (format: string) => void
  toggleSub: (code: string) => void
  setRangeStart: (value: string) => void
  setRangeEnd: (value: string) => void
  clearRange: () => void
}

export const useFetch = create<FetchState>((set, get) => ({
  url: '',
  info: null,
  loading: false,
  error: null,
  selectedEntries: {},
  selectedFormat: '',
  selectedSubs: [],
  rangeStart: '',
  rangeEnd: '',

  setUrl: (url) => set({ url }),

  reset: () =>
    set({
      url: '',
      info: null,
      loading: false,
      error: null,
      selectedEntries: {},
      selectedFormat: '',
      selectedSubs: [],
      rangeStart: '',
      rangeEnd: ''
    }),

  analyze: async (urlOverride) => {
    const url = (urlOverride ?? get().url).trim()
    if (!url) {
      set({ error: 'Paste a video or playlist URL first' })
      return
    }
    if (!/^https?:\/\//i.test(url)) {
      set({ error: 'Only http:// and https:// links are supported' })
      return
    }
    set({ loading: true, error: null })
    try {
      const info = await window.ytdlp.probeUrl(url)
      const selectedEntries: Record<string, boolean> = {}
      for (const entry of info.entries ?? []) selectedEntries[entry.id] = true
      set({
        info,
        loading: false,
        error: null,
        selectedEntries,
        selectedFormat: get().selectedFormat || 'bv*+ba/b',
        selectedSubs: [],
        rangeStart: '',
        rangeEnd: ''
      })
    } catch (err) {
      set({
        loading: false,
        info: null,
        error:
          err instanceof Error
            ? err.message.replace(/^Error invoking remote method '[^']+':\s*/, '')
            : String(err)
      })
    }
  },

  toggleEntry: (id) =>
    set((state) => ({
      selectedEntries: { ...state.selectedEntries, [id]: !state.selectedEntries[id] }
    })),

  setAllEntries: (selected) =>
    set((state) => {
      const next: Record<string, boolean> = {}
      for (const entry of state.info?.entries ?? []) next[entry.id] = selected
      return { selectedEntries: next }
    }),

  invertEntries: () =>
    set((state) => {
      const next: Record<string, boolean> = {}
      for (const [id, value] of Object.entries(state.selectedEntries)) next[id] = !value
      return { selectedEntries: next }
    }),

  setSelectedFormat: (format) => set({ selectedFormat: format }),

  toggleSub: (code) =>
    set((state) => ({
      selectedSubs: state.selectedSubs.includes(code)
        ? state.selectedSubs.filter((c) => c !== code)
        : [...state.selectedSubs, code]
    })),

  setRangeStart: (value) => set({ rangeStart: value }),

  setRangeEnd: (value) => set({ rangeEnd: value }),

  clearRange: () => set({ rangeStart: '', rangeEnd: '' })
}))

export function selectedEntries(
  info: VideoInfo | null,
  selected: Record<string, boolean>
): PlaylistEntry[] {
  if (!info?.entries) return []
  return info.entries.filter((entry) => selected[entry.id] !== false)
}

export function allSubtitles(info: VideoInfo | null): SubtitleLang[] {
  if (!info) return []
  const map = new Map<string, SubtitleLang>()
  for (const sub of info.subtitles) map.set(sub.code, sub)
  for (const sub of info.automaticCaptions) {
    if (!map.has(sub.code)) map.set(sub.code, sub)
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name))
}

export interface ResolvedSection {
  start: number | null
  end: number | null
  error: string | null
}

export function resolveSection(
  startText: string,
  endText: string,
  duration?: number | null
): ResolvedSection {
  if (!startText.trim() && !endText.trim()) {
    return { start: null, end: null, error: null }
  }

  const start = startText.trim() ? parseTimestamp(startText) : 0
  const end = endText.trim() ? parseTimestamp(endText) : null

  if (startText.trim() && start == null) {
    return { start: null, end: null, error: 'Start must look like 90, 1:30 or 1:02:03' }
  }
  if (endText.trim() && end == null) {
    return { start: null, end: null, error: 'End must look like 90, 1:30 or 1:02:03' }
  }
  if (start != null && end != null && end <= start) {
    return { start: null, end: null, error: 'End must be greater than start' }
  }
  if (duration != null && end != null && end > duration) {
    return { start: null, end: null, error: `Video is only ${formatDuration(duration)} long` }
  }

  return { start, end, error: null }
}
