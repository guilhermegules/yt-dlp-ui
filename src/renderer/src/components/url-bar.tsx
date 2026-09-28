import { Loader2, Search, X } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useFetch } from '@/store/fetch-store'

export function UrlBar(): React.ReactElement {
  const { url, setUrl, analyze, loading, info, error, reset } = useFetch()
  const inputRef = useRef<HTMLInputElement>(null)

  const submit = (): void => {
    void analyze()
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            ref={inputRef}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit()
            }}
            placeholder="Paste a video, playlist, or channel URL…"
            className="h-10 pl-9"
            spellCheck={false}
            autoComplete="off"
          />
          {url && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute top-1/2 right-1 size-7 -translate-y-1/2"
              onClick={() => {
                reset()
                inputRef.current?.focus()
              }}
              aria-label="Clear"
            >
              <X />
            </Button>
          )}
        </div>
        <Button size="lg" className="h-10" onClick={submit} disabled={loading || !url.trim()}>
          {loading ? <Loader2 className="animate-spin" /> : <Search />}
          Analyze
        </Button>
      </div>
      {error && <p className="text-destructive text-xs">{error}</p>}
      {!error && info && (
        <p className="text-muted-foreground truncate text-xs">
          {info.extractor}
          {info.isPlaylist ? ` · playlist with ${info.entries?.length ?? 0} items` : ''}
        </p>
      )}
    </div>
  )
}
