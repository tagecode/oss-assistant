import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTransfers } from '@/hooks/use-transfers'
import type { TransferTask } from '../../../../src/shared/types/storage'

function task(id: string, status: TransferTask['status']): TransferTask {
  return {
    id,
    type: 'upload',
    status,
    accountId: 'acc-1',
    bucket: 'assets',
    objectKey: `${id}.txt`,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z'
  }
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

describe('useTransfers', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(window.api.listTransfers).mockResolvedValue([
      task('running', 'running'),
      task('queued', 'queued'),
      task('done', 'success'),
      task('failed', 'failed')
    ])
  })

  it('loads tasks and counts running/queued work', async () => {
    const { result } = renderHook(() => useTransfers(), {
      wrapper: createWrapper(createClient())
    })

    await waitFor(() => expect(result.current.tasks).toHaveLength(4))
    expect(result.current.activeCount).toBe(2)
  })

  it('applies pushed task updates and unsubscribes on unmount', async () => {
    const unsubscribe = vi.fn()
    let listener: ((tasks: TransferTask[]) => void) | undefined
    vi.mocked(window.api.onTransferUpdate).mockImplementation((callback) => {
      listener = callback
      return unsubscribe
    })
    const { result, unmount } = renderHook(() => useTransfers(), {
      wrapper: createWrapper(createClient())
    })
    await waitFor(() => expect(result.current.tasks).toHaveLength(4))

    act(() => listener?.([task('running', 'running'), task('done', 'success')]))

    expect(result.current.tasks).toHaveLength(2)
    expect(result.current.activeCount).toBe(1)
    unmount()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })

  it('refetches the task list on demand', async () => {
    const { result } = renderHook(() => useTransfers(), {
      wrapper: createWrapper(createClient())
    })
    await waitFor(() => expect(result.current.tasks).toHaveLength(4))
    const callsBeforeRefetch = vi.mocked(window.api.listTransfers).mock.calls.length

    act(() => result.current.refetch())

    await waitFor(() =>
      expect(window.api.listTransfers).toHaveBeenCalledTimes(callsBeforeRefetch + 1)
    )
  })

  it('delegates cancel, retry and clear actions', async () => {
    const { result } = renderHook(() => useTransfers(), {
      wrapper: createWrapper(createClient())
    })
    await waitFor(() => expect(result.current.tasks).toHaveLength(4))

    await result.current.cancel('running')
    await result.current.retry('failed')
    await result.current.clearCompleted()

    expect(window.api.cancelTransfer).toHaveBeenCalledWith('running')
    expect(window.api.retryTransfer).toHaveBeenCalledWith('failed')
    expect(window.api.clearCompletedTransfers).toHaveBeenCalledTimes(1)
  })
})
