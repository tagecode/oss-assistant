import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBuckets } from '@/hooks/use-buckets'
import type { BucketInfo } from '../../../../src/shared/types/storage'

const bucket: BucketInfo = { name: 'assets', region: 'z0', permission: 'private' }

function createClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function createWrapper(
  client: QueryClient
): ({ children }: { children: ReactNode }) => ReactElement {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

describe('useBuckets', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(window.api.listBuckets).mockResolvedValue([bucket])
  })

  it('does not request buckets without an account', () => {
    const { result } = renderHook(() => useBuckets(null), {
      wrapper: createWrapper(createClient())
    })

    expect(result.current.buckets).toEqual([])
    expect(result.current.isLoading).toBe(false)
    expect(window.api.listBuckets).not.toHaveBeenCalled()
  })

  it('loads buckets and refreshes the account connection state', async () => {
    const client = createClient()
    const invalidateSpy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useBuckets('acc-1'), {
      wrapper: createWrapper(client)
    })

    await waitFor(() => expect(result.current.buckets).toEqual([bucket]))
    expect(window.api.listBuckets).toHaveBeenCalledWith('acc-1')
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: ['accounts'] })
  })

  it('loads the new account when the selection changes', async () => {
    const { result, rerender } = renderHook(
      ({ accountId }: { accountId: string | null }) => useBuckets(accountId),
      { wrapper: createWrapper(createClient()), initialProps: { accountId: 'acc-1' } }
    )
    await waitFor(() => expect(result.current.buckets).toHaveLength(1))

    rerender({ accountId: 'acc-2' })

    await waitFor(() => expect(window.api.listBuckets).toHaveBeenCalledWith('acc-2'))
    await waitFor(() => expect(result.current.buckets).toHaveLength(1))
  })

  it('refetches buckets on demand', async () => {
    const { result } = renderHook(() => useBuckets('acc-1'), {
      wrapper: createWrapper(createClient())
    })
    await waitFor(() => expect(result.current.buckets).toHaveLength(1))

    act(() => result.current.refetch())

    await waitFor(() => expect(window.api.listBuckets).toHaveBeenCalledTimes(2))
  })

  it('exposes bucket errors', async () => {
    vi.mocked(window.api.listBuckets).mockRejectedValue(new Error('denied'))
    const { result } = renderHook(() => useBuckets('acc-1'), {
      wrapper: createWrapper(createClient())
    })

    await waitFor(() => expect(result.current.error?.message).toBe('denied'))
    expect(result.current.buckets).toEqual([])
  })
})
