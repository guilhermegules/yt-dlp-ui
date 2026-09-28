import { Check, Music2, Video } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { formatBytes } from '@/lib/utils'
import type { FormatOption } from '@shared/types'

interface FormatPickerProps {
  formats: FormatOption[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

const PRESETS: { value: string; label: string }[] = [
  { value: 'bv*+ba/b', label: 'Best video + best audio (recommended)' },
  { value: 'bv*+ba', label: 'Best video + best audio (no fallback)' },
  { value: 'b', label: 'Best single file' },
  { value: 'bv*', label: 'Best video only' },
  { value: 'ba', label: 'Best audio only' }
]

function sizeLabel(format: FormatOption): number | null {
  return format.filesize ?? format.filesizeApprox
}

function sortFormats(formats: FormatOption[]): FormatOption[] {
  return [...formats].sort((a, b) => {
    if (a.hasVideo !== b.hasVideo) return a.hasVideo ? -1 : 1
    const aSize = sizeLabel(a) ?? 0
    const bSize = sizeLabel(b) ?? 0
    if (aSize !== bSize) return bSize - aSize
    return a.formatId.localeCompare(b.formatId)
  })
}

export function FormatPicker({
  formats,
  value,
  onChange,
  disabled
}: FormatPickerProps): React.ReactElement {
  const sorted = sortFormats(formats)
  const video = sorted.filter((f) => f.hasVideo)
  const audioOnly = sorted.filter((f) => !f.hasVideo)
  const current = sorted.find((f) => f.formatId === value)

  return (
    <div className="flex flex-col gap-1.5">
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger className="w-full" aria-label="Format">
          <SelectValue placeholder="Select a format" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectLabel>Presets</SelectLabel>
            {PRESETS.map((preset) => (
              <SelectItem key={preset.value} value={preset.value}>
                {preset.label}
              </SelectItem>
            ))}
          </SelectGroup>
          {video.length > 0 && (
            <SelectGroup>
              <SelectSeparator />
              <SelectLabel>Video</SelectLabel>
              {video.map((format) => (
                <SelectItem key={format.formatId} value={format.formatId}>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Video className="text-muted-foreground size-3.5 shrink-0" />
                    <span className="truncate">
                      {format.resolution}
                      {format.fps && format.fps > 30 ? ` ${format.fps}fps` : ''}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {format.ext} · {format.vcodec.split('.')[0]}
                    </span>
                    <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">
                      {formatBytes(sizeLabel(format))}
                    </span>
                    {format.isHdr && (
                      <Badge variant="warning" className="px-1 text-[9px]">
                        HDR
                      </Badge>
                    )}
                  </div>
                </SelectItem>
              ))}
            </SelectGroup>
          )}
          {audioOnly.length > 0 && (
            <SelectGroup>
              <SelectSeparator />
              <SelectLabel>Audio only</SelectLabel>
              {audioOnly.map((format) => (
                <SelectItem key={format.formatId} value={format.formatId}>
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Music2 className="text-muted-foreground size-3.5 shrink-0" />
                    <span className="truncate">
                      {format.abr ? `${Math.round(format.abr)} kbps` : 'audio'}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">{format.ext}</span>
                    <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">
                      {formatBytes(sizeLabel(format))}
                    </span>
                  </div>
                </SelectItem>
              ))}
            </SelectGroup>
          )}
        </SelectContent>
      </Select>
      {current && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <Check className="text-success size-3" />
          {current.resolution} · {current.ext} · {current.protocol}
          {current.note ? ` · ${current.note}` : ''}
        </p>
      )}
    </div>
  )
}
