import type { TransferTask } from '../../../shared/types/storage'

export interface OverallProgress {
  percent: number
  transferredBytes: number
  totalBytes: number
}

export interface BatchSummary {
  batchId: string
  type: TransferTask['type']
  total: number
  completed: number
  failed: number
  percent: number
}

const ACTIVE_STATUSES = new Set<TransferTask['status']>(['running', 'queued'])

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.min(100, Math.max(0, Math.round(value)))
}

/**
 * Byte-weighted progress across all running or queued transfers that report a
 * size. Returns null when nothing is transferring (or sizes are unknown).
 */
export function overallProgress(tasks: TransferTask[]): OverallProgress | null {
  let totalBytes = 0
  let transferredBytes = 0

  for (const task of tasks) {
    if (!ACTIVE_STATUSES.has(task.status)) continue
    const total = task.totalBytes ?? 0
    if (total <= 0) continue
    totalBytes += total
    transferredBytes += Math.min(task.transferredBytes ?? 0, total)
  }

  if (totalBytes === 0) return null
  return {
    percent: clampPercent((transferredBytes / totalBytes) * 100),
    transferredBytes,
    totalBytes
  }
}

/**
 * Groups tasks created by a single user action (upload/download/delete) and
 * aggregates their progress. Single-file actions are omitted.
 */
export function summarizeBatches(tasks: TransferTask[], minSize = 2): BatchSummary[] {
  const groups = new Map<string, TransferTask[]>()

  for (const task of tasks) {
    if (!task.batchId) continue
    const group = groups.get(task.batchId)
    if (group) {
      group.push(task)
    } else {
      groups.set(task.batchId, [task])
    }
  }

  const summaries: BatchSummary[] = []
  for (const [batchId, group] of groups) {
    if (group.length < minSize) continue

    const total = group.length
    const completed = group.filter((task) => task.status === 'success').length
    const failed = group.filter((task) => task.status === 'failed').length
    const totalBytes = group.reduce((sum, task) => sum + (task.totalBytes ?? 0), 0)

    let percent: number
    if (totalBytes > 0) {
      const transferred = group.reduce((sum, task) => {
        const bytes = task.totalBytes ?? 0
        return (
          sum + (task.status === 'success' ? bytes : Math.min(task.transferredBytes ?? 0, bytes))
        )
      }, 0)
      percent = clampPercent((transferred / totalBytes) * 100)
    } else {
      percent = clampPercent((completed / total) * 100)
    }

    summaries.push({ batchId, type: group[0].type, total, completed, failed, percent })
  }

  return summaries
}
