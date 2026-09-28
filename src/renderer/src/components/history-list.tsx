import { FolderOpen, History as HistoryIcon, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, formatDuration } from '@/lib/utils'
import { useSettings } from '@/store/settings-store'

export function HistoryList(): React.ReactElement {
  const { history, removeHistory, clearHistory } = useSettings()

  if (history.length === 0) {
    return (
      <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-xs">
        <HistoryIcon className="size-8 opacity-40" />
        No downloads yet.
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-1.5 pr-3">
      <div className="flex items-center justify-between pb-1">
        <span className="text-muted-foreground text-[11px]">{history.length} items</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs"
          onClick={() => void clearHistory()}
        >
          <Trash2 /> Clear
        </Button>
      </div>
      {history.map((entry) => (
        <div
          key={entry.id}
          className="bg-card group flex items-center gap-2.5 rounded-lg border p-2"
        >
          <div className="bg-muted aspect-video w-16 shrink-0 overflow-hidden rounded">
            {entry.thumbnail && (
              <img src={entry.thumbnail} alt="" className="size-full object-cover" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{entry.title}</p>
            <p className="text-muted-foreground truncate text-[10px]">
              {formatDate(entry.finishedAt)}
              {entry.duration != null ? ` · ${formatDuration(entry.duration)}` : ''}
              {entry.uploader ? ` · ${entry.uploader}` : ''}
            </p>
          </div>
          {entry.outputPath && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7 shrink-0"
              onClick={() => void window.ytdlp.showInFolder(entry.outputPath!)}
              aria-label="Show in folder"
            >
              <FolderOpen className="size-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
            onClick={() => void removeHistory(entry.id)}
            aria-label="Remove from history"
          >
            <Trash2 className="size-3.5" />
          </Button>
        </div>
      ))}
    </div>
  )
}
