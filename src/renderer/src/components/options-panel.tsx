import { Folder, FolderOpen, Settings2, Sparkles, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useSettings } from '@/store/settings-store'

const AUDIO_FORMATS = ['mp3', 'm4a', 'opus', 'flac', 'wav', 'vorbis', 'aac']
const AUDIO_QUALITY = [
  { value: '0', label: 'Best' },
  { value: '2', label: 'High' },
  { value: '5', label: 'Medium' },
  { value: '9', label: 'Low' }
]
const BROWSERS = [
  'brave',
  'chrome',
  'chromium',
  'edge',
  'firefox',
  'opera',
  'safari',
  'vivaldi',
  'whale'
]
const RATE_LIMITS = [
  { value: 'none', label: 'Unlimited' },
  { value: '2M', label: '2 MB/s' },
  { value: '5M', label: '5 MB/s' },
  { value: '10M', label: '10 MB/s' },
  { value: '20M', label: '20 MB/s' }
]
const SPONSOR_CATEGORIES = [
  'sponsor',
  'intro',
  'outro',
  'selfpromo',
  'interaction',
  'music_offtopic',
  'preview',
  'filler',
  'poi_highlight'
]

function ToggleRow({
  id,
  label,
  description,
  checked,
  onChange,
  disabled
}: {
  id: string
  label: string
  description?: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}): React.ReactElement {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer text-sm font-normal">
          {label}
        </Label>
        {description && (
          <p className="text-muted-foreground text-[11px] leading-snug">{description}</p>
        )}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  )
}

export function OptionsPanel(): React.ReactElement {
  const { settings, patchOptions, setOutputDir, patchSettings } = useSettings()
  const [picking, setPicking] = useState(false)
  const options = settings.options

  const pickFolder = async (): Promise<void> => {
    setPicking(true)
    try {
      const dir = await window.ytdlp.pickDirectory()
      if (dir) await setOutputDir(dir)
    } finally {
      setPicking(false)
    }
  }

  return (
    <Tabs defaultValue="output" className="gap-3">
      <TabsList className="w-full">
        <TabsTrigger value="output">Output</TabsTrigger>
        <TabsTrigger value="subtitles">Subtitles</TabsTrigger>
        <TabsTrigger value="network">Network</TabsTrigger>
        <TabsTrigger value="advanced">Advanced</TabsTrigger>
      </TabsList>

      <TabsContent value="output" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="outputDir">Download folder</Label>
          <div className="flex items-center gap-1.5">
            <Input
              id="outputDir"
              value={settings.outputDir}
              onChange={(e) => void setOutputDir(e.target.value)}
              className="font-mono text-xs"
              spellCheck={false}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={() => void pickFolder()}
              disabled={picking}
              aria-label="Choose folder"
            >
              <FolderOpen />
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={() => void window.ytdlp.openPath(settings.outputDir)}
              aria-label="Open folder"
            >
              <Folder />
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filenameTemplate">Filename template</Label>
          <Input
            id="filenameTemplate"
            value={options.filenameTemplate}
            onChange={(e) => void patchOptions({ filenameTemplate: e.target.value })}
            className="font-mono text-xs"
            spellCheck={false}
          />
          <p className="text-muted-foreground text-[11px]">
            yt-dlp output template, e.g. <code>%(title)s.%(ext)s</code> or{' '}
            <code>%(uploader)s/%(title)s.%(ext)s</code>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="maxConcurrent">Parallel downloads</Label>
            <Select
              value={String(settings.maxConcurrent)}
              onValueChange={(value) => void patchSettings({ maxConcurrent: Number(value) })}
            >
              <SelectTrigger id="maxConcurrent" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fragments">Fragments in parallel</Label>
            <Select
              value={String(options.concurrentFragments)}
              onValueChange={(value) => void patchOptions({ concurrentFragments: Number(value) })}
            >
              <SelectTrigger id="fragments" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 4, 8, 16].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator />

        <ToggleRow
          id="audioOnly"
          label="Audio only"
          description="Extract audio with ffmpeg instead of downloading video"
          checked={options.audioOnly}
          onChange={(value) => void patchOptions({ audioOnly: value })}
        />
        {options.audioOnly && (
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="audioFormat">Format</Label>
              <Select
                value={options.audioFormat}
                onValueChange={(value) => void patchOptions({ audioFormat: value })}
              >
                <SelectTrigger id="audioFormat" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIO_FORMATS.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f.toUpperCase()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="audioQuality">Quality</Label>
              <Select
                value={options.audioQuality}
                onValueChange={(value) => void patchOptions({ audioQuality: value })}
              >
                <SelectTrigger id="audioQuality" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AUDIO_QUALITY.map((q) => (
                    <SelectItem key={q.value} value={q.value}>
                      {q.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}

        <ToggleRow
          id="embedMetadata"
          label="Embed metadata"
          description="Title, artist, cover art written into the file"
          checked={options.embedMetadata}
          onChange={(value) => void patchOptions({ embedMetadata: value })}
        />
        <ToggleRow
          id="embedChapters"
          label="Embed chapters"
          checked={options.embedChapters}
          onChange={(value) => void patchOptions({ embedChapters: value })}
        />
        <ToggleRow
          id="thumbnail"
          label="Download thumbnail"
          checked={options.thumbnail}
          onChange={(value) => void patchOptions({ thumbnail: value })}
        />
        <ToggleRow
          id="embedThumbnail"
          label="Embed thumbnail"
          description="Set as cover art (disabled for audio-only)"
          checked={options.embedThumbnail}
          onChange={(value) => void patchOptions({ embedThumbnail: value })}
          disabled={options.audioOnly}
        />
        <ToggleRow
          id="writeInfoJson"
          label="Save metadata as .info.json"
          checked={options.writeInfoJson}
          onChange={(value) => void patchOptions({ writeInfoJson: value })}
        />
      </TabsContent>

      <TabsContent value="subtitles" className="flex flex-col gap-2">
        <ToggleRow
          id="embedSubtitles"
          label="Embed into file"
          description="Requires ffmpeg; keeps tracks in the container"
          checked={options.embedSubtitles}
          onChange={(value) => void patchOptions({ embedSubtitles: value })}
        />
        <ToggleRow
          id="writeSubs"
          label="Write separate .srt files"
          checked={options.writeSubs}
          onChange={(value) => void patchOptions({ writeSubs: value })}
        />
        <ToggleRow
          id="autoSubs"
          label="Include auto-generated captions"
          description="Adds * to the language list so every track is fetched"
          checked={options.autoSubs}
          onChange={(value) => void patchOptions({ autoSubs: value })}
        />
        <p className="text-muted-foreground text-[11px]">
          Pick which languages to download from the Subtitles button next to the format picker.
        </p>
      </TabsContent>

      <TabsContent value="network" className="flex flex-col gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cookies">Cookies from browser</Label>
          <Select
            value={options.cookiesFromBrowser ?? 'none'}
            onValueChange={(value) =>
              void patchOptions({ cookiesFromBrowser: value === 'none' ? null : value })
            }
          >
            <SelectTrigger id="cookies" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No cookies</SelectItem>
              {BROWSERS.map((browser) => (
                <SelectItem key={browser} value={browser}>
                  {browser}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-muted-foreground text-[11px]">
            Needed for age-restricted or members-only videos.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rateLimit">Speed limit</Label>
          <Select
            value={options.rateLimit ?? 'none'}
            onValueChange={(value) =>
              void patchOptions({ rateLimit: value === 'none' ? null : value })
            }
          >
            <SelectTrigger id="rateLimit" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RATE_LIMITS.map((limit) => (
                <SelectItem key={limit.value} value={limit.value}>
                  {limit.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <ToggleRow
          id="archive"
          label="Skip already downloaded"
          description="Keeps an archive.txt so finished videos are never re-downloaded"
          checked={options.archive}
          onChange={(value) => void patchOptions({ archive: value })}
        />
        <ToggleRow
          id="sponsorBlock"
          label="SponsorBlock"
          description="Cut out sponsor segments when the creator supports it"
          checked={options.sponsorBlock}
          onChange={(value) => void patchOptions({ sponsorBlock: value })}
        />
        {options.sponsorBlock && (
          <div className="flex flex-wrap gap-1.5 py-1">
            {SPONSOR_CATEGORIES.map((category) => {
              const on = options.sponsorBlockCategories.includes(category)
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() =>
                    void patchOptions({
                      sponsorBlockCategories: on
                        ? options.sponsorBlockCategories.filter((c) => c !== category)
                        : [...options.sponsorBlockCategories, category]
                    })
                  }
                  className="cursor-pointer"
                >
                  <Badge variant={on ? 'default' : 'outline'} className="text-[10px] capitalize">
                    {category.replace('_', ' ')}
                  </Badge>
                </button>
              )
            })}
          </div>
        )}
      </TabsContent>

      <TabsContent value="advanced" className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-xs font-medium">
          <Settings2 className="size-3.5" />
          Extra yt-dlp arguments
        </div>
        <Input
          value={options.extraArgs}
          onChange={(e) => void patchOptions({ extraArgs: e.target.value })}
          placeholder="--no-part --sleep-requests 1"
          className="font-mono text-xs"
          spellCheck={false}
        />
        <p className="text-muted-foreground text-[11px]">
          Appended to every command. Split multiple flags with spaces and quote values with
          &quot;quotes&quot;.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {['--no-part', '--embed-subs --sub-format srt', '--concurrent-fragments 8'].map(
            (preset) => (
              <Button
                key={preset}
                variant="outline"
                size="sm"
                className="h-7 font-mono text-[10px]"
                onClick={() =>
                  void patchOptions({
                    extraArgs: options.extraArgs ? `${options.extraArgs} ${preset}` : preset
                  })
                }
              >
                <Sparkles className="size-3" />
                {preset}
              </Button>
            )
          )}
          {options.extraArgs && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 text-[10px]"
              onClick={() => void patchOptions({ extraArgs: '' })}
            >
              <Trash2 className="size-3" />
              Clear
            </Button>
          )}
        </div>
      </TabsContent>
    </Tabs>
  )
}
