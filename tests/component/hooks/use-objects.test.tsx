import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useObjects } from '@/hooks/use-objects'
import type { ListObjectsResult, StorageObject } from '../../../../src/shared/types/storage'

function object(key: string): StorageObject {
  return {
    key,
    name: key.split('/').pop() ?? key,
    prefix: '',
    size: key.length,
    isDirectory: false
  }
}

function page(keys: string[], nextMarker?: string): ListObjectsResult {
  return { objects: keys.map(object), prefix: '', hasMore: !!nextMarker, nextMarker }
}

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

describe('useObjects', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(window.api.listObjects).mockResolvedValue(page(['a.txt']))
  })

  it('does not request objects without an account and bucket', () => {
    const { result } = renderHook(() => useObjects(null, 'assets', ''), {
      wrapper: createWrapper(createClient())
    })

    expect(result.current.objects).toEqual([])
    expect(result.current.hasMore).toBe(false)
    expect(window.api.listObjects).not.toHaveBeenCalled()
  })

  it('loads pages and appends them when loading more', async () => {
    vi.mocked(window.api.listObjects)
      .mockResolvedValueOnce(page(['a.txt'], 'next'))
      .mockResolvedValueOnce(page(['b.txt']))
    const { result } = renderHook(() => useObjects('acc-1', 'assets', ''), {
      wrapper: createWrapper(createClient())
    })

    await waitFor(() => expect(result.current.objects.map((item) => item.key)).toEqual(['a.txt']))
    expect(result.current.hasMore).toBe(true)

    act(() => result.current.loadMore())

    await waitFor(() =>
      expect(result.current.objects.map((item) => item.key)).toEqual(['a.txt', 'b.txt'])
    )
    expect(window.api.listObjects).toHaveBeenNthCalledWith(1, 'acc-1', 'assets', '', undefined)
    expect(window.api.listObjects).toHaveBeenNthCalledWith(2, 'acc-1', 'assets', '', 'next')
  })

  it('starts a new query when the prefix changes', async () => {
    const { result, rerender } = renderHook(
      ({ prefix }: { prefix: string }) => useObjects('acc-1', 'assets', prefix),
      { wrapper: createWrapper(createClient()), initialProps: { prefix: '' } }
    )
    await waitFor(() =>
      expect(window.api.listObjects).toHaveBeenCalledWith('acc-1', 'assets', '', undefined)
    )

    rerender({ prefix: 'docs/' })

    await waitFor(() =>
      expect(window.api.listObjects).toHaveBeenCalledWith('acc-1', 'assets', 'docs/', undefined)
    )
    expect(result.current.objects).toHaveLength(1)
  })

  it('refetches the current listing', async () => {
    const { result } = renderHook(() => useObjects('acc-1', 'assets', ''), {
      wrapper: createWrapper(createClient())
    })
    await waitFor(() => expect(result.current.objects).toHaveLength(1))

    act(() => result.current.refetch())

    await waitFor(() => expect(window.api.listObjects).toHaveBeenCalledTimes(2))
  })

  it('exposes listing errors', async () => {
    vi.mocked(window.api.listObjects).mockRejectedValue(new Error('list failed'))
    const { result } = renderHook(() => useObjects('acc-1', 'assets', ''), {
      wrapper: createWrapper(createClient())
    })

    await waitFor(() => expect(result.current.error?.message).toBe('list failed'))
    expect(result.current.objects).toEqual([])
  })
})
