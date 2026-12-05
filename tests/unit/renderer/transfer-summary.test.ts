import { describe, expect, it } from 'vitest'
import { overallProgress, summarizeBatches } from '@/lib/transfer-summary'
import type { TransferTask } from '../../../src/shared/types/storage'

function task(partial: Partial<TransferTask>): TransferTask {
  const now = '2026-01-01T00:00:00.000Z'
  return {
    id: Math.random().toString(36).slice(2),
    type: 'upload',
    status: 'running',
    accountId: 'account-1',
    bucket: 'bucket',
    objectKey: 'file.bin',
    createdAt: now,
    updatedAt: now,
    ...partial
  }
}

describe('overallProgress', () => {
  it('weights running and queued transfers by their byte sizes', () => {
    const progress = overallProgress([
      task({ totalBytes: 100, transferredBytes: 50 }),
      task({ totalBytes: 300, transferredBytes: 150 })
    ])

    expect(progress).toEqual({ percent: 50, transferredBytes: 200, totalBytes: 400 })
  })

  it('ignores finished transfers and those without a size', () => {
    const progress = overallProgress([
      task({ totalBytes: 100, transferredBytes: 100, status: 'success' }),
      task({ status: 'failed', totalBytes: 100, transferredBytes: 40 }),
      task({ status: 'queued', totalBytes: 0 }),
      task({ status: 'queued', totalBytes: 50, transferredBytes: 25 })
    ])

    expect(progress).toEqual({ percent: 50, transferredBytes: 25, totalBytes: 50 })
  })

  it('returns null when nothing is active', () => {
    expect(overallProgress([task({ status: 'success', totalBytes: 10 })])).toBeNull()
    expect(overallProgress([])).toBeNull()
  })
})

describe('summarizeBatches', () => {
  it('aggregates progress per batch and skips single-file batches', () => {
    const summaries = summarizeBatches([
      task({ batchId: 'a', totalBytes: 100, transferredBytes: 100, status: 'success' }),
      task({ batchId: 'a', totalBytes: 100, transferredBytes: 50 }),
      task({ batchId: 'b', totalBytes: 10 }),
      task({ batchId: 'b', totalBytes: 10 })
    ])

    expect(summaries).toHaveLength(2)
    expect(summaries[0]).toMatchObject({
      batchId: 'a',
      total: 2,
      completed: 1,
      failed: 0,
      percent: 75
    })
    expect(summaries[1].percent).toBe(0)
  })

  it('falls back to file counts for tasks without sizes', () => {
    const summaries = summarizeBatches([
      task({ batchId: 'delete', type: 'delete', status: 'success' }),
      task({ batchId: 'delete', type: 'delete', status: 'success' }),
      task({ batchId: 'delete', type: 'delete', status: 'failed' }),
      task({ batchId: 'delete', type: 'delete', status: 'queued' })
    ])

    expect(summaries).toEqual([
      {
        batchId: 'delete',
        type: 'delete',
        total: 4,
        completed: 2,
        failed: 1,
        percent: 50
      }
    ])
  })

  it('ignores tasks without a batch id', () => {
    expect(summarizeBatches([task({}), task({})])).toEqual([])
  })
})
