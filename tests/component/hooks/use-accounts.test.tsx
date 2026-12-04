import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAccounts } from '@/hooks/use-accounts'
import type { AccountPublic } from '../../../../src/shared/types/storage'

const account: AccountPublic = {
  id: 'acc-1',
  name: 'Mock',
  provider: 'qiniu',
  hasAccessKey: true,
  hasSecret: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
}

function createClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function renderAccounts(
  client: QueryClient
): ReturnType<typeof renderHook<ReturnType<typeof useAccounts>, unknown>> {
  function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
  return renderHook(() => useAccounts(), { wrapper: Wrapper })
}

describe('useAccounts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(window.api.listAccounts).mockResolvedValue([account])
  })

  it('loads the account list', async () => {
    const { result } = renderAccounts(createClient())

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.accounts).toEqual([account])
    expect(result.current.error).toBeNull()
  })

  it('refetches after creating an account', async () => {
    vi.mocked(window.api.createAccount).mockResolvedValue(account)
    const { result } = renderAccounts(createClient())

    await waitFor(() => expect(result.current.accounts).toHaveLength(1))
    await result.current.createAccount({ name: 'New', provider: 'aws-s3' })

    expect(window.api.createAccount).toHaveBeenCalledWith({ name: 'New', provider: 'aws-s3' })
    await waitFor(() => expect(window.api.listAccounts).toHaveBeenCalledTimes(2))
  })

  it('refetches after updating or deleting an account', async () => {
    vi.mocked(window.api.updateAccount).mockResolvedValue(account)
    vi.mocked(window.api.deleteAccount).mockResolvedValue(undefined)
    const { result } = renderAccounts(createClient())

    await waitFor(() => expect(result.current.accounts).toHaveLength(1))
    await result.current.updateAccount('acc-1', { name: 'Renamed' })
    await result.current.deleteAccount('acc-1')

    expect(window.api.updateAccount).toHaveBeenCalledWith('acc-1', { name: 'Renamed' })
    expect(window.api.deleteAccount).toHaveBeenCalledWith('acc-1')
    await waitFor(() => expect(window.api.listAccounts).toHaveBeenCalledTimes(3))
  })

  it('only refetches the list after testing a saved account', async () => {
    const { result } = renderAccounts(createClient())

    await waitFor(() => expect(result.current.accounts).toHaveLength(1))
    await result.current.testConnection({ name: 'draft' })
    expect(window.api.listAccounts).toHaveBeenCalledTimes(1)

    await result.current.testConnection({ name: 'draft' }, 'acc-1')
    await waitFor(() => expect(window.api.listAccounts).toHaveBeenCalledTimes(2))
  })

  it('refetches the account list on demand', async () => {
    const { result } = renderAccounts(createClient())
    await waitFor(() => expect(result.current.accounts).toHaveLength(1))

    act(() => result.current.refetch())

    await waitFor(() => expect(window.api.listAccounts).toHaveBeenCalledTimes(2))
  })

  it('exposes list errors', async () => {
    vi.mocked(window.api.listAccounts).mockRejectedValue(new Error('offline'))
    const { result } = renderAccounts(createClient())

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error))
    expect(result.current.accounts).toEqual([])
    expect(result.current.error?.message).toBe('offline')
  })
})
