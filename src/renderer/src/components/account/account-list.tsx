import { useMemo, useState } from 'react'
import { MoreHorizontal, Pencil, Plus, Search, Server, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { useI18n } from '@/hooks/use-i18n'
import { providerLabel } from '@/lib/i18n'
import { cn, formatCompactDateTime } from '@/lib/utils'
import { ProviderMark } from './provider-mark'
import type { AccountPublic } from '../../../../shared/types/storage'

interface AccountListProps {
  accounts: AccountPublic[]
  selectedId: string | null
  onSelect: (id: string) => void
  onAdd: () => void
  onEdit: (id: string) => void
  onDelete: (id: string) => void
}

function StatusDot({ status }: { status?: string }): React.JSX.Element {
  const color =
    status === 'connected'
      ? 'bg-primary'
      : status === 'failed'
        ? 'bg-destructive'
        : 'bg-muted-foreground'
  return <span className={cn('size-2 shrink-0 rounded-full', color)} />
}

export function AccountList({
  accounts,
  selectedId,
  onSelect,
  onAdd,
  onEdit,
  onDelete
}: AccountListProps): React.JSX.Element {
  const { tr, locale } = useI18n()
  const [query, setQuery] = useState('')

  const filteredAccounts = useMemo(() => {
    const term = query.trim().toLocaleLowerCase()
    if (!term) return accounts
    return accounts.filter((account) =>
      [account.name, providerLabel(locale, account.provider), account.region ?? '']
        .join(' ')
        .toLocaleLowerCase()
        .includes(term)
    )
  }, [accounts, locale, query])

  const statusLabel = (status?: string): string => {
    if (status === 'connected') return tr('connected')
    if (status === 'failed') return tr('connectionFailed')
    return tr('notTested')
  }

  return (
    <div className="flex h-full w-[240px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          {tr('accounts')}
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px]" data-testid="account-count">
            {filteredAccounts.length}/{accounts.length}
          </span>
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="size-7"
          onClick={onAdd}
          aria-label={tr('addAccount')}
          data-testid="add-account"
        >
          <Plus className="size-4" />
        </Button>
      </div>
      {accounts.length > 3 && (
        <div className="px-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={tr('searchAccounts')}
              aria-label={tr('searchAccounts')}
              className="h-7 ps-7 text-xs"
              data-testid="account-search"
            />
          </div>
        </div>
      )}
      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-0.5 px-2 pb-2">
          {filteredAccounts.length === 0 && (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">
              {tr('noMatchingAccounts')}
            </p>
          )}
          {filteredAccounts.map((account) => (
            <div
              key={account.id}
              data-testid="account-row"
              data-account-name={account.name}
              className={cn(
                'group relative flex w-full items-center border-l-[3px] border-transparent transition-colors',
                selectedId === account.id
                  ? 'border-primary bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'hover:bg-sidebar-accent/50'
              )}
            >
              <button
                type="button"
                onClick={() => onSelect(account.id)}
                title={account.name}
                className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-2 pr-12 text-left text-sm cursor-pointer"
              >
                <span className="relative shrink-0">
                  <ProviderMark provider={account.provider} />
                  <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-sidebar p-0.5">
                    <StatusDot status={account.lastConnectionStatus} />
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{account.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    {providerLabel(locale, account.provider)}
                  </div>
                  <div className="truncate text-xs text-muted-foreground/80">
                    {statusLabel(account.lastConnectionStatus)}
                    {account.updatedAt
                      ? ` · ${formatCompactDateTime(account.updatedAt, locale)}`
                      : ''}
                  </div>
                </div>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      'absolute right-4 top-1/2 z-10 size-9 shrink-0 -translate-y-1/2',
                      'text-muted-foreground opacity-0 transition-opacity',
                      'hover:bg-sidebar-accent hover:text-foreground',
                      'group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100',
                      'data-[state=open]:bg-sidebar-accent data-[state=open]:text-foreground'
                    )}
                    aria-label={tr('accountActions', { name: account.name })}
                    data-testid="account-menu"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem data-testid="edit-account" onClick={() => onEdit(account.id)}>
                    <Pencil className="size-4" />
                    {tr('edit')}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    data-testid="delete-account"
                    onClick={() => onDelete(account.id)}
                  >
                    <Trash2 className="size-4" />
                    {tr('delete')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}

export function AccountEmptyState({ onAdd }: { onAdd: () => void }): React.JSX.Element {
  const { tr } = useI18n()

  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-4 p-8"
      data-testid="empty-accounts"
    >
      <Server className="size-16 text-muted-foreground/40" />
      <div className="text-center">
        <h2 className="text-lg font-semibold">{tr('noAccounts')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{tr('noAccountsHint')}</p>
      </div>
      <Button onClick={onAdd} data-testid="add-account">
        {tr('addAccount')}
      </Button>
    </div>
  )
}
