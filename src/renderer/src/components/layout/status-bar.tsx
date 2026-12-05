import { Activity } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { useI18n } from '@/hooks/use-i18n'
import { cn } from '@/lib/utils'
import type { OverallProgress } from '@/lib/transfer-summary'

interface StatusBarProps {
  activeTaskCount: number
  overallProgress?: OverallProgress | null
  connectionStatus?: string
  transferCenterOpen?: boolean
  onToggleTransferCenter: () => void
}

export function StatusBar({
  activeTaskCount,
  overallProgress = null,
  connectionStatus,
  transferCenterOpen = false,
  onToggleTransferCenter
}: StatusBarProps): React.JSX.Element {
  const { tr } = useI18n()

  return (
    <footer className="flex h-8 shrink-0 items-center justify-between border-t border-border bg-sidebar px-4 text-xs text-muted-foreground">
      <button
        type="button"
        data-testid="open-transfer-center"
        aria-pressed={transferCenterOpen}
        onClick={onToggleTransferCenter}
        className={cn(
          'flex items-center gap-1.5 transition-colors hover:text-foreground cursor-pointer',
          (activeTaskCount > 0 || transferCenterOpen) && 'text-primary'
        )}
      >
        <Activity className="size-3.5" />
        <span>
          {activeTaskCount > 0
            ? tr('tasksActive', { count: activeTaskCount })
            : tr('noActiveTasks')}
        </span>
        {overallProgress && (
          <span
            className="ml-1 flex items-center gap-1.5"
            title={tr('overallProgress')}
            data-testid="overall-progress"
          >
            <Progress value={overallProgress.percent} className="h-1 w-16" />
            <span className="tabular-nums">{overallProgress.percent}%</span>
          </span>
        )}
      </button>
      <span>{connectionStatus ?? tr('notConnected')}</span>
    </footer>
  )
}
