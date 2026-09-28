import { app } from 'electron'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import type { AppSettings, AppSettingsPatch, DownloadOptions, HistoryEntry } from '@shared/types'

const DEFAULT_OPTIONS: Omit<DownloadOptions, 'outputDir'> = {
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

const DEFAULT_SETTINGS: AppSettings = {
  outputDir: join(homedir(), 'Downloads', 'yt-dlp'),
  options: DEFAULT_OPTIONS,
  maxConcurrent: 3
}

let state: AppSettings = { ...DEFAULT_SETTINGS }
let history: HistoryEntry[] = []
let loaded = false

function dataFile(name: string): string {
  return join(app.getPath('userData'), name)
}

function readJson<T>(path: string, fallback: T): T {
  try {
    if (!existsSync(path)) return fallback
    return JSON.parse(readFileSync(path, 'utf8')) as T
  } catch {
    return fallback
  }
}

function writeJson(path: string, value: unknown): void {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(path, JSON.stringify(value, null, 2), 'utf8')
  } catch (err) {
    console.error('[store] failed to persist', path, err)
  }
}

export function loadStore(): void {
  if (loaded) return
  loaded = true
  const persisted = readJson<Partial<AppSettings>>(dataFile('settings.json'), {})
  state = {
    ...DEFAULT_SETTINGS,
    ...persisted,
    options: { ...DEFAULT_OPTIONS, ...(persisted.options ?? {}) }
  }
  history = readJson<HistoryEntry[]>(dataFile('history.json'), [])
}

export function getSettings(): AppSettings {
  loadStore()
  return state
}

export function updateSettings(patch: AppSettingsPatch): AppSettings {
  loadStore()
  state = {
    ...state,
    ...patch,
    options: { ...state.options, ...(patch.options ?? {}) }
  }
  writeJson(dataFile('settings.json'), state)
  return state
}

export function getHistory(): HistoryEntry[] {
  loadStore()
  return history
}

export function addHistoryEntries(entries: HistoryEntry[]): void {
  loadStore()
  const existing = new Set(history.map((h) => `${h.url}|${h.finishedAt}`))
  const additions = entries.filter((e) => !existing.has(`${e.url}|${e.finishedAt}`))
  if (additions.length === 0) return
  history = [...additions, ...history].slice(0, 500)
  writeJson(dataFile('history.json'), history)
}

export function removeHistoryEntry(id: string): void {
  loadStore()
  history = history.filter((h) => h.id !== id)
  writeJson(dataFile('history.json'), history)
}

export function clearHistory(): void {
  loadStore()
  history = []
  writeJson(dataFile('history.json'), history)
}
