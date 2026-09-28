import {
  Ban,
  CheckCircle2,
  CircleSlash,
  FolderOpen,
  Loader2,
  MoreVertical,
  Pause,
  Play,
  RotateCw,
  Terminal,
  Trash2,
  XCircle
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { formatBytes, formatDuration, formatEta, formatSpeed } from '@/lib/utils'
import type { DownloadJob, JobStatus } from '@shared/types'

interface JobCardProps {
  job: DownloadJob
  selected: boolean
  onSelect: () => void
  onPause: () => void
  onResume: () => void
  onRetry: () => void
  onCancel: () => void
  onRemove: () => void
  onShowLog: () => void
}

const STATUS_META: Record<
  JobStatus,
  {
    label: string
    variant: 'secondary' | 'default' | 'success' | 'destructive' | 'warning' | 'outline'
    icon: React.ReactElement
  }
> = {
  queued: { label: 'Queued', variant: 'secondary', icon: <CircleSlash className="size-3" /> },
  downloading: {
    label: 'Downloading',
    variant: 'default',
    icon: <Loader2 className="size-3 animate-spin" />
  },
  merging: {
    label: 'Merging',
    variant: 'warning',
    icon: <Loader2 className="size-3 animate-spin" />
  },
  done: { label: 'Done', variant: 'success', icon: <CheckCircle2 className="size-3" /> },
  error: { label: 'Error', variant: 'destructive', icon: <XCircle className="size-3" /> },
  canceled: { label: 'Canceled', variant: 'outline', icon: <Ban className="size-3" /> },
  paused: { label: 'Paused', variant: 'warning', icon: <Pause className="size-3" /> }
}

export function JobCard({
  job,
  selected,
  onSelect,
  onPause,
  onResume,
  onRetry,
  onCancel,
  onRemove,
  onShowLog
}: JobCardProps): React.ReactElement {
  const meta = STATUS_META[job.status]
  const progress = job.progress
  const isActive = job.status === 'downloading' || job.status === 'merging'
  const percent = progress?.percent ?? (job.status === 'done' ? 100 : 0)
  const total = progress?.totalBytes ?? progress?.totalBytesEstimate ?? null

  return (
    <div
      onClick={onSelect}
      className={`bg-card cursor-pointer rounded-lg border p-3 transition-colors ${
        selected ? 'border-primary/60 bg-accent/40' : 'hover:bg-accent/20'
      }`}
    >
      <div className="flex gap-3">
        <div className="bg-muted aspect-video w-24 shrink-0 overflow-hidden rounded">
          {job.thumbnail ? (
            <img src={job.thumbnail} alt="" className="size-full object-cover" />
          ) : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <p className="line-clamp-2 flex-1 text-xs leading-snug font-medium">{job.title}</p>
            <div onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 shrink-0"
                    aria-label="Job actions"
                  >
                    <MoreVertical className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {isActive && (
                    <DropdownMenuItem onSelect={onPause}>
                      <Pause /> Pause
                    </DropdownMenuItem>
                  )}
                  {job.status === 'paused' && (
                    <DropdownMenuItem onSelect={onResume}>
                      <Play /> Resume
                    </DropdownMenuItem>
                  )}
                  {(job.status === 'error' || job.status === 'canceled') && (
                    <DropdownMenuItem onSelect={onRetry}>
                      <RotateCw /> Retry
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onSelect={onShowLog}>
                    <Terminal /> Show log
                  </DropdownMenuItem>
                  {job.outputPath && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onSelect={() => void window.ytdlp.showInFolder(job.outputPath!)}
                      >
                        <FolderOpen /> Show in folder
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={onRemove}>
                    <Trash2 /> Remove from list
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
            <Badge variant={meta.variant} className="text-[10px]">
              {meta.icon}
              {meta.label}
            </Badge>
            {job.duration != null && (
              <span className="font-mono">{formatDuration(job.duration)}</span>
            )}
            {job.playlistTitle && (
              <span className="max-w-40 truncate">from {job.playlistTitle}</span>
            )}
            {job.uploader && <span className="truncate">· {job.uploader}</span>}
          </div>

          {job.status === 'done' || job.status === 'merging' ? (
            <Progress
              value={job.status === 'done' ? 100 : 99}
              className="mt-2"
              indicatorClassName={job.status === 'done' ? 'bg-success' : 'bg-warning'}
            />
          ) : job.status === 'downloading' || job.status === 'paused' ? (
            <Progress value={percent} className="mt-2" />
          ) : null}

          {(isActive || job.status === 'paused') && progress && (
            <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px]">
              <span className="text-foreground font-semibold">{percent.toFixed(1)}%</span>
              <span>
                {formatBytes(progress.downloadedBytes)} / {formatBytes(total)}
              </span>
              {progress.speed != null && <span>{formatSpeed(progress.speed)}</span>}
              {progress.eta != null && <span>ETA {formatEta(progress.eta)}</span>}
              {progress.fragmentCount != null && progress.fragmentCount > 1 && (
                <span>
                  frag {progress.fragmentIndex ?? 0}/{progress.fragmentCount}
                </span>
              )}
            </div>
          )}

          {job.error && (
            <p className="text-destructive mt-1.5 line-clamp-2 text-[11px] leading-snug">
              {job.error}
            </p>
          )}
        </div>
      </div>

      <div className="mt-2 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
        {isActive && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onPause}>
                <Pause /> Pause
              </Button>
            </TooltipTrigger>
            <TooltipContent>Stops the process; partial file is kept for resume</TooltipContent>
          </Tooltip>
        )}
        {job.status === 'paused' && (
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onResume}>
            <Play /> Resume
          </Button>
        )}
        {(job.status === 'error' || job.status === 'canceled') && (
          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onRetry}>
            <RotateCw /> Retry
          </Button>
        )}
        {job.status === 'done' && job.outputPath && (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => void window.ytdlp.openPath(job.outputPath!)}
          >
            <FolderOpen /> Open
          </Button>
        )}
        {(isActive || job.status === 'queued' || job.status === 'paused') && (
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onCancel}>
            <Ban /> Cancel
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-7"
          onClick={onRemove}
          aria-label="Remove"
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
