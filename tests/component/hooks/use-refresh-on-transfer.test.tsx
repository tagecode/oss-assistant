import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useRefreshOnTransferComplete } from '@/hooks/use-refresh-on-transfer'
import type { TransferTask } from '../../../../src/shared/types/storage'

const context = { accountId: 'acc-1', bucket: 'assets', prefix: 'docs/' }

function task(overrides: Partial<TransferTask> = {}): TransferTask {
  return {
    id: 'task-1',
    type: 'upload',
    status: 'success',
    accountId: 'acc-1',
    bucket: 'assets',
    objectKey: 'docs/guide.pdf',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides
  }
}

describe('useRefreshOnTransferComplete', () => {
  it('refreshes once for a matching successful upload', () => {
    const refetch = vi.fn()
    const { rerender } = renderHook(
      ({ tasks }: { tasks: TransferTask[] }) =>
        useRefreshOnTransferComplete(tasks, refetch, context),
      { initialProps: { tasks: [task()] } }
    )

    expect(refetch).toHaveBeenCalledTimes(1)

    rerender({ tasks: [task()] })
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('ignores pending, failed and download tasks', () => {
    const refetch = vi.fn()
    renderHook(() =>
      useRefreshOnTransferComplete(
        [
          task({ id: 'running', status: 'running' }),
          task({ id: 'failed', status: 'failed' }),
          task({ id: 'download', type: 'download' })
        ],
        refetch,
        context
      )
    )

    expect(refetch).not.toHaveBeenCalled()
  })

  it('ignores successful tasks outside the current account, bucket or prefix', () => {
    const refetch = vi.fn()
    renderHook(() =>
      useRefreshOnTransferComplete(
        [
          task({ id: 'other-account', accountId: 'acc-2' }),
          task({ id: 'other-bucket', bucket: 'other' }),
          task({ id: 'other-prefix', objectKey: 'images/photo.png' })
        ],
        refetch,
        context
      )
    )

    expect(refetch).not.toHaveBeenCalled()
  })

  it('does not refresh when no folder is selected', () => {
    const refetch = vi.fn()
    renderHook(() =>
      useRefreshOnTransferComplete([task({ objectKey: 'docs/guide.pdf' })], refetch, {
        accountId: null,
        bucket: null,
        prefix: ''
      })
    )

    expect(refetch).not.toHaveBeenCalled()
  })
})
