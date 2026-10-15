import { useEffect } from 'react'
import { DownloadPanel } from '@/components/download-panel'
import { QueuePanel } from '@/components/queue-panel'
import { TitleBar } from '@/components/title-bar'
import { UrlBar } from '@/components/url-bar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useQueue } from '@/store/queue-store'
import { useSettings } from '@/store/settings-store'

function App(): React.ReactElement {
  const initSettings = useSettings((state) => state.init)
  const refreshHistory = useSettings((state) => state.refreshHistory)
  const initQueue = useQueue((state) => state.init)
  const applyProgress = useQueue((state) => state.applyProgress)
  const applyStatus = useQueue((state) => state.applyStatus)
  const applyDone = useQueue((state) => state.applyDone)
  const appendLog = useQueue((state) => state.appendLog)

  useEffect(() => {
    if (!window.ytdlp) return
    void initSettings()
    void initQueue()
  }, [initSettings, initQueue])

  useEffect(() => {
    if (!window.ytdlp) return
    const offProgress = window.ytdlp.onProgress(applyProgress)
    const offStatus = window.ytdlp.onStatus(applyStatus)
    const offDone = window.ytdlp.onDone((job) => {
      applyDone(job)
      void refreshHistory()
    })
    const offLog = window.ytdlp.onLog(appendLog)
    return () => {
      offProgress?.()
      offStatus?.()
      offDone?.()
      offLog?.()
    }
  }, [applyProgress, applyStatus, applyDone, appendLog, refreshHistory])

  return (
    <TooltipProvider>
      <div className="bg-background flex h-screen flex-col">
        <TitleBar />

        <div className="shrink-0 px-4 py-3">
          <UrlBar />
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-[1fr_26rem] gap-0 px-4 pb-4">
          <ScrollArea className="h-full min-h-0 pr-4">
            <DownloadPanel />
          </ScrollArea>

          <div className="flex min-h-0 flex-col">
            <Separator className="mb-3" />
            <QueuePanel />
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

export default App
