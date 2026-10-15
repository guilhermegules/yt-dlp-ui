import { ListVideo, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { formatDuration } from '@/lib/utils'
import type { PlaylistEntry } from '@shared/types'

interface PlaylistPickerProps {
  entries: PlaylistEntry[]
  selected: Record<string, boolean>
  onToggle: (id: string) => void
  onSetAll: (selected: boolean) => void
  onInvert: () => void
}

export function PlaylistPicker({
  entries,
  selected,
  onToggle,
  onSetAll,
  onInvert
}: PlaylistPickerProps): React.ReactElement {
  const [filter, setFilter] = useState('')

  const filtered = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return entries
    return entries.filter(
      (entry) =>
        entry.title.toLowerCase().includes(query) ||
        (entry.uploader ?? '').toLowerCase().includes(query)
    )
  }, [entries, filter])

  const selectedCount = entries.filter((entry) => selected[entry.id] !== false).length
  const allSelected = selectedCount === entries.length

  return (
    <div className="bg-card flex min-h-0 flex-col rounded-lg border overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b p-2">
        <ListVideo className="text-muted-foreground size-4" />
        <span className="text-sm font-medium">
          {selectedCount} of {entries.length} selected
        </span>
        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onSetAll(true)}>
            All
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onInvert}>
            Invert
          </Button>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onSetAll(false)}>
            None
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b p-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter items…"
            className="h-8 pl-8 text-xs"
          />
          {filter && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-0 size-7 -translate-y-1/2"
              onClick={() => setFilter('')}
              aria-label="Clear filter"
            >
              <X />
            </Button>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          className="h-8 shrink-0 text-xs"
          onClick={() => onSetAll(!allSelected)}
        >
          {allSelected ? 'Clear' : 'Select all'}
        </Button>
      </div>

      <ScrollArea className="max-h-72 min-h-0 flex-1">
        <ul className="divide-border divide-y">
          {filtered.map((entry) => {
            const isSelected = selected[entry.id] !== false
            return (
              <li key={entry.id}>
                <label className="hover:bg-accent/50 flex cursor-pointer items-center gap-3 px-2 py-1.5">
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => onToggle(entry.id)}
                    aria-label={`Select ${entry.title}`}
                  />
                  <div className="bg-muted aspect-video w-20 shrink-0 overflow-hidden rounded">
                    {entry.thumbnail && (
                      <img src={entry.thumbnail} alt="" className="size-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">{entry.title}</p>
                    {entry.uploader && (
                      <p className="text-muted-foreground truncate text-[11px]">{entry.uploader}</p>
                    )}
                  </div>
                  {entry.duration != null && (
                    <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                      {formatDuration(entry.duration)}
                    </Badge>
                  )}
                </label>
              </li>
            )
          })}
          {filtered.length === 0 && (
            <li className="text-muted-foreground px-3 py-6 text-center text-xs">
              No items match “{filter}”
            </li>
          )}
        </ul>
      </ScrollArea>
    </div>
  )
}
