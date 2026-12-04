import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/hooks/use-i18n'
import type { UpdateStatus } from '../../../../shared/types/storage'

/**
 * 未签名构建不自动安装更新，因此检测到新版本时只提示并跳转到 Release 页面。
 */
export function UpdateBanner(): React.JSX.Element | null {
  const { tr } = useI18n()
  const [status, setStatus] = useState<UpdateStatus | null>(null)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void window.api
      .getUpdateStatus()
      .then((current) => {
        if (active) setStatus(current)
      })
      .catch(() => undefined)
    const unsubscribe = window.api.onUpdateStatus((next) => setStatus(next))
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  if (status?.state !== 'available' || dismissedVersion === status.version) {
    return null
  }

  return (
    <div
      data-testid="update-banner"
      role="status"
      className="flex shrink-0 items-center justify-between gap-3 border-b bg-muted/50 px-4 py-2"
    >
      <p className="text-sm">{tr('updateAvailable', { version: status.version })}</p>
      <div className="flex items-center gap-1">
        <Button
          size="sm"
          data-testid="update-download"
          onClick={() => {
            void window.api.openReleasePage(status.version).catch(() => undefined)
          }}
        >
          <Download className="size-4" />
          {tr('downloadUpdate')}
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="size-8"
          aria-label={tr('dismiss')}
          data-testid="update-dismiss"
          onClick={() => setDismissedVersion(status.version)}
        >
          <X className="size-4" />
        </Button>
      </div>
    </div>
  )
}
