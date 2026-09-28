import { create } from 'zustand'
import type { DownloadJob, DownloadProgress, JobStatus } from '@shared/types'

type AddItems = Parameters<typeof window.ytdlp.addJobs>[0]
type AddOptions = Parameters<typeof window.ytdlp.addJobs>[1]

interface QueueState {
  jobs: DownloadJob[]
  selectedId: string | null
  logs: Record<string, string[]>
  init: () => Promise<void>
  addJobs: (items: AddItems, options?: AddOptions) => Promise<void>
  pause: (id: string) => Promise<void>
  resume: (id: string) => Promise<void>
  retry: (id: string) => Promise<void>
  cancel: (id: string) => Promise<void>
  remove: (id: string) => Promise<void>
  clearFinished: () => Promise<void>
  select: (id: string | null) => void
  applyProgress: (id: string, progress: DownloadProgress) => void
  applyStatus: (id: string, status: JobStatus, error?: string | null) => void
  applyDone: (job: DownloadJob) => void
  appendLog: (id: string, line: string) => void
  clearLog: (id: string) => void
}

const MAX_LOG_LINES = 400

function sortJobs(jobs: DownloadJob[]): DownloadJob[] {
  return [...jobs].sort((a, b) => a.createdAt - b.createdAt)
}

export const useQueue = create<QueueState>((set, get) => ({
  jobs: [],
  selectedId: null,
  logs: {},

  init: async () => {
    const jobs = sortJobs(await window.ytdlp.listJobs())
    set({ jobs, selectedId: jobs[0]?.id ?? null })
  },

  addJobs: async (items, options) => {
    const created = await window.ytdlp.addJobs(items, options)
    set((state) => ({ jobs: sortJobs([...state.jobs, ...created]) }))
    if (get().selectedId == null && created[0]) set({ selectedId: created[0].id })
  },

  pause: (id) => window.ytdlp.pauseJob(id),
  resume: (id) => window.ytdlp.resumeJob(id),
  retry: (id) => window.ytdlp.retryJob(id),
  cancel: (id) => window.ytdlp.cancelJob(id),
  remove: (id) => window.ytdlp.removeJob(id),

  clearFinished: async () => {
    await window.ytdlp.clearFinishedJobs()
    const jobs = sortJobs(await window.ytdlp.listJobs())
    set((state) => ({
      jobs,
      selectedId: jobs.some((j) => j.id === state.selectedId)
        ? state.selectedId
        : (jobs[0]?.id ?? null)
    }))
  },

  select: (id) => set({ selectedId: id }),

  applyProgress: (id, progress) =>
    set((state) => ({
      jobs: state.jobs.map((job) => (job.id === id ? { ...job, progress } : job))
    })),

  applyStatus: (id, status, error) =>
    set((state) => ({
      jobs: state.jobs.map((job) =>
        job.id === id
          ? {
              ...job,
              status,
              error: error === undefined ? job.error : error,
              finishedAt:
                status === 'done' || status === 'error' || status === 'canceled'
                  ? Date.now()
                  : job.finishedAt
            }
          : job
      )
    })),

  applyDone: (job) =>
    set((state) => ({
      jobs: state.jobs.map((existing) => (existing.id === job.id ? job : existing))
    })),

  appendLog: (id, line) =>
    set((state) => {
      const current = state.logs[id] ?? []
      const next = current.length >= MAX_LOG_LINES ? current.slice(-MAX_LOG_LINES + 1) : current
      return { logs: { ...state.logs, [id]: [...next, line] } }
    }),

  clearLog: (id) =>
    set((state) => {
      const logs = { ...state.logs }
      delete logs[id]
      return { logs }
    })
}))

export function activeCount(jobs: DownloadJob[]): number {
  return jobs.filter((job) => job.status === 'downloading' || job.status === 'merging').length
}

export function queuedCount(jobs: DownloadJob[]): number {
  return jobs.filter((job) => job.status === 'queued').length
}
