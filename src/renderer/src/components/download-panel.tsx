import { useMemo, useState } from 'react'
import { Download, Loader2, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { FormatPicker } from '@/components/format-picker'
import { OptionsPanel } from '@/components/options-panel'
import { PlaylistPicker } from '@/components/playlist-picker'
import { SubtitlePicker } from '@/components/subtitle-picker'
import { TimeRangePicker } from '@/components/time-range-picker'
import { VideoPreview } from '@/components/video-preview'
import { formatDuration } from '@/lib/utils'
import { selectedEntries, resolveSection, useFetch } from '@/store/fetch-store'
import { useQueue } from '@/store/queue-store'
import { useSettings } from '@/store/settings-store'

export function DownloadPanel(): React.ReactElement {
  const {
    info,
    loading,
    selectedEntries: selectedMap,
    toggleEntry,
    setAllEntries,
    invertEntries
  } = useFetch()
  const {
    selectedFormat,
    setSelectedFormat,
    selectedSubs,
    toggleSub,
    rangeStart,
    rangeEnd,
    setRangeStart,
    setRangeEnd,
    clearRange
  } = useFetch()
  const { settings } = useSettings()
  const addJobs = useQueue((state) => state.addJobs)
  const [adding, setAdding] = useState(false)

  const section = useMemo(
    () => resolveSection(rangeStart, rangeEnd, info?.duration),
    [rangeStart, rangeEnd, info?.duration]
  )

  const start = async (): Promise<void> => {
    if (!info) return
    setAdding(true)
    try {
      if (info.isPlaylist) {
        const chosen = selectedEntries(info, selectedMap)
        if (chosen.length === 0) return
        await addJobs(
          chosen.map((entry) => ({
            url: entry.url,
            title: entry.title,
            thumbnail: entry.thumbnail,
            uploader: entry.uploader,
            duration: entry.duration,
            playlistTitle: info.title
          })),
          {
            format: selectedFormat,
            subtitleLangs: selectedSubs,
            audioOnly: settings.options.audioOnly,
            embedThumbnail: settings.options.embedThumbnail && !settings.options.audioOnly,
            sectionStart: null,
            sectionEnd: null
          }
        )
      } else {
        await addJobs(
          [
            {
              url: info.webpageUrl,
              title: info.title,
              thumbnail: info.thumbnail,
              uploader: info.uploader,
              duration: info.duration
            }
          ],
          {
            format: selectedFormat,
            subtitleLangs: selectedSubs,
            audioOnly: settings.options.audioOnly,
            embedThumbnail: settings.options.embedThumbnail && !settings.options.audioOnly,
            sectionStart: section.start,
            sectionEnd: section.end
          }
        )
      }
    } finally {
      setAdding(false)
    }
  }

  const chosenCount = info?.isPlaylist ? selectedEntries(info, selectedMap).length : 1
  const rangeDirty = rangeStart.trim().length > 0 || rangeEnd.trim().length > 0
  const busy = !info || loading || adding || chosenCount === 0 || (rangeDirty && !!section.error)

  return (
    <div className="flex flex-col gap-4">
      {loading && (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      )}

      {info && !loading && (
        <>
          <VideoPreview info={info} />

          {info.isPlaylist ? (
            <PlaylistPicker
              entries={info.entries ?? []}
              selected={selectedMap}
              onToggle={toggleEntry}
              onSetAll={setAllEntries}
              onInvert={invertEntries}
            />
          ) : (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-[2fr_1fr] gap-2">
                <FormatPicker
                  formats={info.formats}
                  value={selectedFormat}
                  onChange={setSelectedFormat}
                  disabled={settings.options.audioOnly}
                />
                <SubtitlePicker info={info} value={selectedSubs} onToggle={toggleSub} />
              </div>
              <TimeRangePicker
                duration={info.duration}
                start={rangeStart}
                end={rangeEnd}
                error={section.error}
                onStartChange={setRangeStart}
                onEndChange={setRangeEnd}
                onClear={clearRange}
              />
            </div>
          )}

          <Button size="lg" className="h-10 w-full" onClick={() => void start()} disabled={busy}>
            {adding ? (
              <Loader2 className="animate-spin" />
            ) : info.isPlaylist ? (
              <Plus />
            ) : (
              <Download />
            )}
            {info.isPlaylist
              ? `Add ${chosenCount} item${chosenCount === 1 ? '' : 's'} to queue`
              : 'Add to queue'}
          </Button>

          <Separator />

          <div className="flex items-center gap-2">
            <span className="text-muted-foreground text-[11px]">Selected format:</span>
            <span className="text-muted-foreground truncate font-mono text-[11px]">
              {settings.options.audioOnly
                ? `audio → ${settings.options.audioFormat}`
                : selectedFormat}
            </span>
            {selectedSubs.length > 0 && (
              <span className="text-muted-foreground text-[11px]">
                · {selectedSubs.length} subs
              </span>
            )}
            {!info.isPlaylist && (section.start != null || section.end != null) && (
              <span className="text-muted-foreground font-mono text-[11px]">
                · {formatDuration(section.start ?? 0)} –{' '}
                {section.end != null ? formatDuration(section.end) : 'end'}
              </span>
            )}
          </div>
        </>
      )}

      <Separator />

      <div>
        <p className="text-muted-foreground mb-2 text-[11px] font-semibold tracking-wide uppercase">
          Options
        </p>
        <OptionsPanel />
      </div>
    </div>
  )
}
