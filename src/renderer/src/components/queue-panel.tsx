import { useEffect, useRef, useState } from 'react'
import { Ban, ListChecks, Terminal, Trash2, X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { JobCard } from '@/components/job-card'
import { HistoryList } from '@/components/history-list'
import { useQueue, activeCount, queuedCount } from '@/store/queue-store'
import { useSettings } from '@/store/settings-store'

function LogViewer({ jobId, onClose }: { jobId: string; onClose: () => void }): React.ReactElement {
  const lines = useQueue((state) => state.logs[jobId] ?? [])
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [lines.length])

  return (
    <div className="bg-card rounded-lg border">
      <div className="flex items-center gap-2 border-b p-2">
        <Terminal className="text-muted-foreground size-3.5" />
        <span className="text-xs font-medium">yt-dlp log</span>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto size-6"
          onClick={onClose}
          aria-label="Close log"
        >
          <X className="size-3.5" />
        </Button>
      </div>
      <ScrollArea className="h-56">
        <pre className="p-2 font-mono text-[10px] leading-relaxed break-all whitespace-pre-wrap">
          {lines.length === 0 ? 'No output yet…' : lines.join('\n')}
        </pre>
        <div ref={bottomRef} />
      </ScrollArea>
    </div>
  )
}

export function QueuePanel(): React.ReactElement {
  const { jobs, selectedId, select, pause, resume, retry, cancel, remove, clearFinished, logs } =
    useQueue()
  const history = useSettings((state) => state.history)
  const [tab, setTab] = useState('queue')
  const [logJobId, setLogJobId] = useState<string | null>(null)

  const active = activeCount(jobs)
  const queued = queuedCount(jobs)
  const done = jobs.filter((job) => job.status === 'done').length

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 gap-2">
        <div className="flex items-center gap-2">
          <TabsList>
            <TabsTrigger value="queue">
              Queue
              {jobs.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                  {jobs.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="history">
              History
              {history.length > 0 && (
                <Badge variant="secondary" className="ml-1 h-4 px-1 text-[10px]">
                  {history.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
          {tab === 'queue' && jobs.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto h-7 text-xs"
              onClick={() => void clearFinished()}
            >
              <Trash2 /> Clear finished
            </Button>
          )}
        </div>

        <TabsContent value="queue" className="min-h-0">
          <div className="text-muted-foreground flex items-center gap-2 pb-2 text-[11px]">
            <span>{active} active</span>
            <span>·</span>
            <span>{queued} queued</span>
            <span>·</span>
            <span>{done} done</span>
          </div>
          <ScrollArea className="h-[calc(100vh-16rem)]">
            <div className="flex flex-col gap-2 pr-3">
              {jobs.length === 0 && (
                <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-xs">
                  <ListChecks className="size-8 opacity-40" />
                  Nothing in the queue yet.
                  <br />
                  Paste a link and hit Analyze.
                </div>
              )}
              {jobs.map((job) => (
                <JobCard
                  key={job.id}
                  job={job}
                  selected={selectedId === job.id}
                  onSelect={() => select(job.id)}
                  onPause={() => void pause(job.id)}
                  onResume={() => void resume(job.id)}
                  onRetry={() => void retry(job.id)}
                  onCancel={() => void cancel(job.id)}
                  onRemove={() => {
                    void remove(job.id)
                    if (selectedId === job.id) select(null)
                  }}
                  onShowLog={() => setLogJobId(job.id)}
                />
              ))}
            </div>
          </ScrollArea>
        </TabsContent>

        <TabsContent value="history">
          <ScrollArea className="h-[calc(100vh-16rem)]">
            <HistoryList />
          </ScrollArea>
        </TabsContent>
      </Tabs>

      {logJobId && (logs[logJobId]?.length ?? 0) >= 0 && (
        <LogViewer jobId={logJobId} onClose={() => setLogJobId(null)} />
      )}
    </div>
  )
}

export function CancelAllButton(): React.ReactElement {
  const { jobs, cancel } = useQueue()
  const hasActive = jobs.some(
    (j) => j.status === 'downloading' || j.status === 'queued' || j.status === 'merging'
  )
  if (!hasActive) return <></>
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 text-xs"
      onClick={() => {
        for (const job of jobs) {
          if (job.status === 'downloading' || job.status === 'queued' || job.status === 'merging') {
            void cancel(job.id)
          }
        }
      }}
    >
      <Ban /> Cancel all
    </Button>
  )
}
