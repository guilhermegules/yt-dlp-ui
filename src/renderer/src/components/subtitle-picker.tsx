import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Languages } from 'lucide-react'
import { allSubtitles } from '@/store/fetch-store'
import type { VideoInfo } from '@shared/types'

interface SubtitlePickerProps {
  info: VideoInfo | null
  value: string[]
  onToggle: (code: string) => void
}

const COMMON = ['en', 'en-orig', 'pt', 'pt-BR', 'es', 'fr', 'de', 'it', 'ja', 'ko', 'zh-Hans', 'ru']

export function SubtitlePicker({ info, value, onToggle }: SubtitlePickerProps): React.ReactElement {
  const [open, setOpen] = useState(false)
  const subs = useMemo(() => allSubtitles(info), [info])

  if (!info || info.isPlaylist) return <></>

  const common = COMMON.filter((code) => subs.some((s) => s.code === code))
  const rest = subs.filter((s) => !COMMON.includes(s.code))

  const renderItem = (code: string): React.ReactElement => {
    const sub = subs.find((s) => s.code === code)
    if (!sub) return <></>
    return (
      <label
        key={sub.code}
        className="hover:bg-accent/50 flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5"
      >
        <Checkbox
          checked={value.includes(sub.code)}
          onCheckedChange={() => onToggle(sub.code)}
          aria-label={`Toggle ${sub.name}`}
        />
        <span className="truncate text-xs">{sub.name}</span>
        <span className="text-muted-foreground ml-auto font-mono text-[10px]">{sub.code}</span>
        {sub.isAutomatic && (
          <Badge variant="outline" className="px-1 text-[9px]">
            auto
          </Badge>
        )}
      </label>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="w-full justify-start">
          <Languages className="size-4" />
          {value.length > 0 ? `${value.length} subtitle track(s)` : 'Subtitles'}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <ScrollArea className="max-h-72">
          <div className="p-1">
            {common.length > 0 && (
              <p className="text-muted-foreground px-2 py-1 text-[10px] font-semibold tracking-wide uppercase">
                Common
              </p>
            )}
            {common.map(renderItem)}
            {rest.length > 0 && (
              <p className="text-muted-foreground px-2 py-1 text-[10px] font-semibold tracking-wide uppercase">
                All languages
              </p>
            )}
            {rest.map((sub) => renderItem(sub.code))}
            {subs.length === 0 && (
              <p className="text-muted-foreground px-2 py-6 text-center text-xs">
                No subtitles available
              </p>
            )}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}
