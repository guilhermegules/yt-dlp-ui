import { Clock, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { formatDuration } from '@/lib/utils'

interface TimeRangePickerProps {
  duration: number | null
  start: string
  end: string
  error: string | null
  onStartChange: (value: string) => void
  onEndChange: (value: string) => void
  onClear: () => void
}

export function TimeRangePicker({
  duration,
  start,
  end,
  error,
  onStartChange,
  onEndChange,
  onClear
}: TimeRangePickerProps): React.ReactElement {
  const dirty = start.trim().length > 0 || end.trim().length > 0

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <Label className="flex items-center gap-1.5 text-sm font-normal">
          <Clock className="size-3.5" />
          Time range
        </Label>
        {dirty && (
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[11px]"
            onClick={onClear}
            aria-label="Clear time range"
          >
            <RotateCcw className="size-3" />
            Whole video
          </Button>
        )}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Input
          value={start}
          onChange={(e) => onStartChange(e.target.value)}
          placeholder="00:00"
          aria-label="Start time"
          aria-invalid={error != null}
          className="font-mono text-xs"
          spellCheck={false}
        />
        <span className="text-muted-foreground text-xs">to</span>
        <Input
          value={end}
          onChange={(e) => onEndChange(e.target.value)}
          placeholder={duration != null ? formatDuration(duration) : '00:00'}
          aria-label="End time"
          aria-invalid={error != null}
          className="font-mono text-xs"
          spellCheck={false}
        />
      </div>

      <p className={error ? 'text-destructive text-[11px]' : 'text-muted-foreground text-[11px]'}>
        {error ??
          (dirty
            ? 'Only the selected part is downloaded and cut with ffmpeg.'
            : 'Leave empty to download the full video.')}
      </p>
    </div>
  )
}
