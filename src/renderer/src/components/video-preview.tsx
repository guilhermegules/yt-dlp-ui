import { ExternalLink, Radio, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDuration } from '@/lib/utils'
import type { VideoInfo } from '@shared/types'

interface VideoPreviewProps {
  info: VideoInfo
}

export function VideoPreview({ info }: VideoPreviewProps): React.ReactElement {
  return (
    <div className="bg-card flex gap-4 rounded-lg border p-3">
      <div className="bg-muted relative aspect-video w-40 shrink-0 overflow-hidden rounded-md">
        {info.thumbnail ? (
          <img src={info.thumbnail} alt="" className="size-full object-cover" />
        ) : (
          <div className="text-muted-foreground flex size-full items-center justify-center text-xs">
            No preview
          </div>
        )}
        {info.duration != null && (
          <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[11px] text-white">
            {formatDuration(info.duration)}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <h2 className="line-clamp-2 text-sm leading-snug font-semibold">{info.title}</h2>
        <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-2 text-xs">
          {info.uploader && (
            <span className="flex items-center gap-1">
              <Users className="size-3" />
              {info.uploader}
            </span>
          )}
          <Badge variant="secondary" className="font-mono text-[10px]">
            {info.extractor}
          </Badge>
          {info.isLive && (
            <Badge variant="destructive" className="text-[10px]">
              <Radio /> LIVE
            </Badge>
          )}
          {info.isPlaylist && (
            <Badge variant="warning" className="text-[10px]">
              Playlist · {info.entries?.length ?? 0}
            </Badge>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <span className="text-muted-foreground font-mono text-[11px] break-all">{info.id}</span>
        </div>
        {info.webpageUrl && (
          <Button
            variant="link"
            size="sm"
            className="mt-1 h-auto p-0 text-xs"
            onClick={() => void window.ytdlp.openExternal(info.webpageUrl)}
          >
            Open in browser <ExternalLink className="size-3" />
          </Button>
        )}
      </div>
    </div>
  )
}
