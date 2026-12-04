import { useMemo, useState } from 'react'
import { Download, Loader2, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { useI18n } from '@/hooks/use-i18n'
import { providerLabel, type MessageKey } from '@/lib/i18n'
import { PROVIDER_LIST } from '../../../../shared/providers'
import { toast } from 'sonner'

interface HelpDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function HelpDialog({ open, onOpenChange }: HelpDialogProps): React.JSX.Element {
  const { tr, locale } = useI18n()
  const [exporting, setExporting] = useState(false)
  const [guideQuery, setGuideQuery] = useState('')

  const errorGuides = useMemo(
    () =>
      [
        {
          code: 'NETWORK_ERROR',
          titleKey: 'errorNetworkTitle' as MessageKey,
          descKey: 'errorNetworkDesc' as MessageKey
        },
        {
          code: 'AUTH_ERROR',
          titleKey: 'errorAuthTitle' as MessageKey,
          descKey: 'errorAuthDesc' as MessageKey
        },
        {
          code: 'NOT_FOUND',
          titleKey: 'errorNotFoundTitle' as MessageKey,
          descKey: 'errorNotFoundDesc' as MessageKey
        },
        {
          code: 'RATE_LIMIT',
          titleKey: 'errorRateLimitTitle' as MessageKey,
          descKey: 'errorRateLimitDesc' as MessageKey
        }
      ] as const,
    []
  )

  const providerGuides = useMemo(
    () =>
      PROVIDER_LIST.map((item) => ({
        provider: item.id,
        fieldsKey: item.guideFieldsKey as MessageKey
      })),
    []
  )

  const filteredProviderGuides = useMemo(() => {
    const term = guideQuery.trim().toLocaleLowerCase()
    if (!term) return providerGuides
    return providerGuides.filter((guide) => {
      const label = providerLabel(locale, guide.provider)
      const fields = tr(guide.fieldsKey)
      return `${label} ${fields} ${guide.provider}`.toLocaleLowerCase().includes(term)
    })
  }, [guideQuery, locale, providerGuides, tr])

  const handleExport = async (): Promise<void> => {
    setExporting(true)
    try {
      const path = await window.api.exportDiagnostics()
      toast.success(tr('diagnosticsExported', { path }))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : tr('exportFailed'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg"
        data-testid="help-dialog"
        header={
          <DialogHeader>
            <DialogTitle>{tr('helpAndDiagnostics')}</DialogTitle>
          </DialogHeader>
        }
      >
        <div className="flex flex-col gap-4">
          <section>
            <h3 className="mb-2 text-sm font-semibold">{tr('commonErrors')}</h3>
            <div className="flex flex-col gap-2">
              {errorGuides.map((guide) => (
                <Alert key={guide.code}>
                  <AlertDescription>
                    <strong>{tr(guide.titleKey)}</strong> — {tr(guide.descKey)}
                  </AlertDescription>
                </Alert>
              ))}
            </div>
          </section>

          <section>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">{tr('providerGuides')}</h3>
              <span className="text-[11px] text-muted-foreground">
                {filteredProviderGuides.length}/{providerGuides.length}
              </span>
            </div>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={guideQuery}
                onChange={(event) => setGuideQuery(event.target.value)}
                placeholder={tr('searchProviderGuides')}
                aria-label={tr('searchProviderGuides')}
                className="h-8 ps-7 text-xs"
                data-testid="provider-guide-search"
              />
            </div>
            <div className="flex flex-col gap-2 text-sm">
              {filteredProviderGuides.length === 0 && (
                <p className="py-3 text-center text-xs text-muted-foreground">
                  {tr('noProviderGuides')}
                </p>
              )}
              {filteredProviderGuides.map((guide) => (
                <div key={guide.provider} className="rounded border p-2">
                  <p className="font-medium">{providerLabel(locale, guide.provider)}</p>
                  <p className="text-xs text-muted-foreground">
                    {tr('requiredFields', { fields: tr(guide.fieldsKey) })}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <Button onClick={handleExport} disabled={exporting} data-testid="export-diagnostics">
            {exporting ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Download className="size-4" />
            )}
            {tr('exportDiagnostics')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
