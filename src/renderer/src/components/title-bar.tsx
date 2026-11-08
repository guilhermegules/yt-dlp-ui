import { AlertTriangle, CheckCircle2, Moon, RefreshCw, Sun, Terminal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useSettings } from '@/store/settings-store'

function YoutubeIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <polygon points="10 15 15 12 10 9 10 15" fill="currentColor" />
    </svg>
  )
}

function useTheme(): { dark: boolean; toggle: () => void } {
  const [dark, setDark] = useState(() => {
    const stored = localStorage.getItem('yt-dlp-ui-theme')
    return stored ? stored === 'dark' : true
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('yt-dlp-ui-theme', dark ? 'dark' : 'light')
  }, [dark])

  const toggle = (): void => setDark((prev) => !prev)

  return { dark, toggle }
}

export function TitleBar(): React.ReactElement {
  const { info, refreshInfo } = useSettings()
  const { dark, toggle } = useTheme()

  return (
    <header className="titlebar flex h-10 shrink-0 items-center gap-2 border-b px-3 select-none">
      <div className="flex items-center gap-2">
        <YoutubeIcon className="size-4 text-red-500" />
        <span className="text-xs font-semibold tracking-tight">yt-dlp UI</span>
      </div>

      <div className="titlebar-no-drag ml-auto flex items-center gap-1.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              {info?.error ? (
                <Badge variant="destructive" className="h-5 cursor-default text-[10px]">
                  <AlertTriangle className="size-2.5" /> yt-dlp not found
                </Badge>
              ) : (
                <Badge variant="success" className="h-5 cursor-default text-[10px]">
                  <CheckCircle2 className="size-2.5" /> yt-dlp {info?.version ?? '…'}
                </Badge>
              )}
            </span>
          </TooltipTrigger>
          <TooltipContent>
            {info?.error ?? (
              <div className="space-y-0.5">
                <p className="font-medium">{info?.path}</p>
                <p>
                  {info?.ffmpegPath
                    ? `ffmpeg: ${info.ffmpegPath}`
                    : 'ffmpeg: not found (merging disabled)'}
                </p>
              </div>
            )}
          </TooltipContent>
        </Tooltip>

        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={() => void refreshInfo()}
          aria-label="Re-check binaries"
        >
          <RefreshCw />
        </Button>

        <Dialog>
          <DialogTrigger asChild>
            <Button variant="ghost" size="icon" className="size-7" aria-label="Binary paths">
              <Terminal />
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>yt-dlp binaries</DialogTitle>
              <DialogDescription>
                These are resolved on startup. Override with the YTDLP_PATH and FFMPEG_PATH
                environment variables.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 font-mono text-xs">
              <div>
                <p className="text-muted-foreground mb-1">yt-dlp</p>
                <p className="bg-muted break-all rounded-md p-2">{info?.path || 'not found'}</p>
                <p className="text-muted-foreground mt-1">version {info?.version ?? '—'}</p>
              </div>
              <div>
                <p className="text-muted-foreground mb-1">ffmpeg</p>
                <p className="bg-muted break-all rounded-md p-2">
                  {info?.ffmpegPath ?? 'not found'}
                </p>
              </div>
              {info?.error && (
                <p className="text-destructive text-xs leading-relaxed">{info.error}</p>
              )}
            </div>
          </DialogContent>
        </Dialog>

        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={toggle}
          aria-label="Toggle theme"
        >
          {dark ? <Sun /> : <Moon />}
        </Button>
      </div>
    </header>
  )
}
