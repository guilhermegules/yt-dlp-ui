import { BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AppSettings, AppSettingsPatch, DownloadOptions, VideoInfo } from '@shared/types'
import { getCachedYtDlpInfo, invalidateBinaryCache } from './binaries'
import { probeUrl } from './probe'
import {
  addJobs,
  cancelJob,
  clearFinishedJobs,
  listJobs,
  pauseJob,
  removeJob,
  resumeJob,
  retryJob,
  type QueueInput
} from './queue'
import {
  addHistoryEntries,
  clearHistory,
  getHistory,
  getSettings,
  loadStore,
  removeHistoryEntry,
  updateSettings
} from './store'

function ensureDir(path: string): string {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true })
  }
  return path
}

export function registerIpc(): void {
  loadStore()

  ipcMain.handle('yt-dlp:info', () => {
    invalidateBinaryCache()
    return getCachedYtDlpInfo()
  })

  ipcMain.handle('settings:get', (): AppSettings => getSettings())

  ipcMain.handle('settings:set', (_e, patch: AppSettingsPatch): AppSettings => {
    const next = updateSettings(patch)
    invalidateBinaryCache()
    return next
  })

  ipcMain.handle('probe:url', async (_e, url: string): Promise<VideoInfo> => {
    const trimmed = url.trim()
    if (!trimmed) throw new Error('URL is empty')
    if (!/^https?:\/\//i.test(trimmed)) {
      throw new Error('Only http(s) URLs are supported')
    }
    return probeUrl(trimmed)
  })

  ipcMain.handle(
    'queue:add',
    (_e, payload: { items: QueueInput[]; options?: Partial<DownloadOptions> }) => {
      const settings = getSettings()
      const options: DownloadOptions = {
        ...settings.options,
        ...(payload.options ?? {}),
        outputDir: payload.options?.outputDir ?? settings.outputDir
      }
      return addJobs(payload.items, options)
    }
  )

  ipcMain.handle('queue:list', () => listJobs())
  ipcMain.handle('queue:pause', (_e, id: string) => pauseJob(id))
  ipcMain.handle('queue:resume', (_e, id: string) => resumeJob(id))
  ipcMain.handle('queue:retry', (_e, id: string) => retryJob(id))
  ipcMain.handle('queue:cancel', (_e, id: string) => cancelJob(id))
  ipcMain.handle('queue:remove', (_e, id: string) => removeJob(id))
  ipcMain.handle('queue:clear-finished', () => clearFinishedJobs())

  ipcMain.handle('dialog:pick-dir', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const defaultPath = getSettings().outputDir
    const result = win
      ? await dialog.showOpenDialog(win, {
          properties: ['openDirectory', 'createDirectory'],
          defaultPath: existsSync(defaultPath) ? defaultPath : homedir()
        })
      : await dialog.showOpenDialog({ properties: ['openDirectory', 'createDirectory'] })
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  ipcMain.handle('dialog:pick-file', async (event, title?: string) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const options = {
      title: title ?? 'Select file',
      properties: ['openFile' as const]
    }
    const result = win
      ? await dialog.showOpenDialog(win, options)
      : await dialog.showOpenDialog(options)
    return result.canceled ? null : (result.filePaths[0] ?? null)
  })

  ipcMain.handle('shell:open-path', async (_e, target: string) => {
    if (!target) return false
    const dir = existsSync(target) && statSync(target).isDirectory() ? target : join(target, '..')
    const error = await shell.openPath(dir)
    return error === ''
  })

  ipcMain.handle('shell:show-in-folder', (_e, target: string) => {
    if (target && existsSync(target)) {
      shell.showItemInFolder(target)
      return true
    }
    return false
  })

  ipcMain.handle('shell:open-external', async (_e, url: string) => {
    if (!/^https?:\/\//i.test(url)) return false
    await shell.openExternal(url)
    return true
  })

  ipcMain.handle('path:ensure-dir', (_e, path: string) => {
    try {
      return ensureDir(path)
    } catch {
      return null
    }
  })

  ipcMain.handle('history:list', () => getHistory())
  ipcMain.handle('history:remove', (_e, id: string) => removeHistoryEntry(id))
  ipcMain.handle('history:clear', () => clearHistory())
  ipcMain.handle('history:add', (_e, entries: Parameters<typeof addHistoryEntries>[0]) => {
    addHistoryEntries(entries)
  })
}
