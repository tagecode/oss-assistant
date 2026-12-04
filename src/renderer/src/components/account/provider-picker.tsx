import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/hooks/use-i18n'
import type { MessageKey } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import {
  getProviderDescriptor,
  PROVIDER_LIST,
  resolveS3Endpoint,
  type ProviderCategory
} from '../../../../shared/providers'
import type { StorageProvider } from '../../../../shared/types/storage'
import { ProviderMark } from './provider-mark'

const GROUP_ORDER: ProviderCategory[] = ['china', 'global', 'generic']

const GROUP_LABEL_KEYS: Record<ProviderCategory, MessageKey> = {
  china: 'providerGroupChina',
  global: 'providerGroupGlobal',
  generic: 'providerGroupGeneric'
}

interface ProviderPickerProps {
  value: StorageProvider
  disabled?: boolean
  onChange: (provider: StorageProvider) => void
}

export function ProviderPicker({
  value,
  disabled,
  onChange
}: ProviderPickerProps): React.JSX.Element {
  const { tr } = useI18n()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const selected = getProviderDescriptor(value)

  useEffect(() => {
    if (open) searchRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent): void => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const groups = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    return GROUP_ORDER.map((category) => ({
      category,
      items: PROVIDER_LIST.filter((provider) => {
        if (provider.category !== category) return false
        if (!term) return true
        return (
          tr(provider.labelKey as MessageKey)
            .toLocaleLowerCase()
            .includes(term) || provider.id.includes(term)
        )
      })
    })).filter((group) => group.items.length > 0)
  }, [query, tr])

  const close = (): void => {
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  const handleSelect = (provider: StorageProvider): void => {
    onChange(provider)
    setOpen(false)
    setQuery('')
    triggerRef.current?.focus()
  }

  const focusOption = (direction: 1 | -1): void => {
    const options = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []
    )
    const target = direction === 1 ? options[0] : options[options.length - 1]
    target?.focus()
  }

  const handleOptionKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    const options = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? []
    )
    const index = options.indexOf(event.currentTarget)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      options[index + 1]?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      options[index - 1]?.focus()
    } else if (event.key === 'Home') {
      event.preventDefault()
      options[0]?.focus()
    } else if (event.key === 'End') {
      event.preventDefault()
      options[options.length - 1]?.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      close()
    } else if (event.key === 'Tab' && index === options.length - 1) {
      setOpen(false)
      setQuery('')
    }
  }

  return (
    <div ref={rootRef} className="flex flex-col">
      <button
        ref={triggerRef}
        id="provider"
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls="provider-options"
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => {
          if (open) {
            setOpen(false)
            setQuery('')
          } else {
            setOpen(true)
          }
        }}
        className={cn(
          'flex h-10 w-full items-center gap-2 rounded-md border border-input bg-transparent px-3 text-left text-sm shadow-sm',
          'cursor-pointer transition-colors hover:bg-accent/40',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:cursor-not-allowed disabled:opacity-70'
        )}
        data-testid="provider-picker"
      >
        <ProviderMark provider={value} className="size-6 text-[9px]" />
        <span className="min-w-0 flex-1 truncate">{tr(selected.labelKey as MessageKey)}</span>
        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
          {selected.s3Compatible ? tr('providerProtocolS3') : tr('providerProtocolNative')}
        </span>
        <ChevronDown
          className={cn('size-4 shrink-0 opacity-50 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div
          className="mt-1 overflow-hidden rounded-md border bg-popover shadow-sm"
          data-testid="provider-options-panel"
        >
          <div className="flex items-center gap-2 border-b px-2.5 py-2">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') {
                  event.preventDefault()
                  focusOption(1)
                } else if (event.key === 'ArrowUp') {
                  event.preventDefault()
                  focusOption(-1)
                } else if (event.key === 'Escape') {
                  event.preventDefault()
                  close()
                }
              }}
              placeholder={tr('providerSearchPlaceholder')}
              aria-label={tr('providerSearchPlaceholder')}
              className="h-7 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
              data-testid="provider-search"
            />
          </div>
          <div
            ref={listRef}
            id="provider-options"
            role="listbox"
            aria-label={tr('provider')}
            className="max-h-64 overflow-y-auto overscroll-contain p-1"
          >
            {groups.length === 0 && (
              <p className="px-2 py-6 text-center text-xs text-muted-foreground">
                {tr('providerNoResults')}
              </p>
            )}
            {groups.map((group) => (
              <div key={group.category} className="mb-1">
                <p className="px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {tr(GROUP_LABEL_KEYS[group.category])}
                </p>
                {group.items.map((provider) => {
                  const active = provider.id === value
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => handleSelect(provider.id)}
                      onKeyDown={handleOptionKeyDown}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm outline-none',
                        'cursor-pointer hover:bg-accent focus:bg-accent',
                        active && 'bg-accent/70'
                      )}
                      data-testid={`provider-option-${provider.id}`}
                    >
                      <ProviderMark provider={provider.id} className="size-6 text-[9px]" />
                      <span className="min-w-0 flex-1 truncate">
                        {tr(provider.labelKey as MessageKey)}
                      </span>
                      {provider.s3Compatible && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {tr('providerProtocolS3')}
                        </span>
                      )}
                      {active && <Check className="size-4 shrink-0 text-primary" />}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function ProviderSummary({
  provider,
  region
}: {
  provider: StorageProvider
  region?: string
}): React.JSX.Element {
  const { tr } = useI18n()
  const descriptor = getProviderDescriptor(provider)
  const endpoint = descriptor.endpoint.visible ? undefined : resolveS3Endpoint(descriptor, region)

  return (
    <div className="rounded-md border bg-muted/30 p-3 text-xs" data-testid="provider-summary">
      <div className="flex items-center gap-2">
        <ProviderMark provider={provider} className="size-6 text-[9px]" />
        <span className="font-medium">{tr(descriptor.labelKey as MessageKey)}</span>
        <span className="rounded bg-background px-1.5 py-0.5 text-[10px] text-muted-foreground">
          {descriptor.s3Compatible ? tr('providerProtocolS3') : tr('providerProtocolNative')}
        </span>
        <span className="ms-auto text-muted-foreground">
          {tr('providerRegionCount', { count: descriptor.regions.length })}
        </span>
      </div>
      <p className="mt-2 text-muted-foreground">
        {descriptor.s3Compatible ? tr('providerS3Hint') : tr('providerNativeHint')}
      </p>
      {endpoint && (
        <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-muted-foreground">
          <span className="shrink-0">{tr('providerEndpointPreview')}</span>
          <code className="truncate rounded bg-background px-1.5 py-0.5 text-[11px] text-foreground">
            {endpoint}
          </code>
        </p>
      )}
    </div>
  )
}
