import type { DownloadProgress } from '@shared/types'

const PGL = '@@PGL@@'
const PPL = '@@PPL@@'

function toNumber(raw: string | undefined): number | null {
  if (raw == null) return null
  const trimmed = raw.trim()
  if (trimmed === '' || trimmed === 'None' || trimmed === 'NA') return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

function toInt(raw: string | undefined): number | null {
  const value = toNumber(raw)
  return value == null ? null : Math.trunc(value)
}

export type ParsedLine =
  | { kind: 'progress'; progress: DownloadProgress }
  | { kind: 'postprocess'; status: string }
  | { kind: 'destination'; path: string }
  | { kind: 'merge'; path: string }
  | { kind: 'already-downloaded'; path: string }
  | { kind: 'error'; message: string }
  | null

function extractQuoted(line: string): string | null {
  const match = /"([^"]+)"/.exec(line)
  return match ? match[1] : null
}

export function parseLine(line: string): ParsedLine {
  const trimmed = line.trim()
  if (!trimmed) return null

  const pglIndex = trimmed.indexOf(PGL)
  if (pglIndex !== -1) {
    const json = trimmed.slice(pglIndex + PGL.length)
    try {
      const data = JSON.parse(json) as Record<string, string>
      const total = toInt(data.t)
      const totalEstimate = toInt(data.te)
      const percent = toNumber(data.p)
      const progress: DownloadProgress = {
        status: 'downloading',
        percent: percent == null ? 0 : Math.max(0, Math.min(1, percent)) * 100,
        downloadedBytes: toInt(data.d) ?? 0,
        totalBytes: total,
        totalBytesEstimate: totalEstimate,
        speed: toNumber(data.s),
        eta: toNumber(data.e),
        fragmentIndex: toInt(data.fi),
        fragmentCount: toInt(data.fc),
        filename: data.f ?? null,
        raw: trimmed
      }
      return { kind: 'progress', progress }
    } catch {
      return null
    }
  }

  const pplIndex = trimmed.indexOf(PPL)
  if (pplIndex !== -1) {
    return { kind: 'postprocess', status: trimmed.slice(pplIndex + PPL.length).trim() }
  }

  if (trimmed.startsWith('[download] Destination:')) {
    return { kind: 'destination', path: trimmed.slice('[download] Destination:'.length).trim() }
  }
  if (trimmed.startsWith('[Merger]')) {
    const path = extractQuoted(trimmed)
    return path ? { kind: 'merge', path } : null
  }
  if (trimmed.includes('has already been downloaded')) {
    const path = extractQuoted(trimmed)
    return path ? { kind: 'already-downloaded', path } : null
  }
  if (trimmed.startsWith('ERROR:')) {
    return { kind: 'error', message: trimmed.slice('ERROR:'.length).trim() }
  }
  return null
}
