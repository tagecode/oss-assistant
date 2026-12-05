import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { closeApp, e2eTempRoot, launchApp } from './helpers/launch'
import {
  addRealAccount,
  buildRealAccounts,
  realBucket,
  type RealAccount
} from './helpers/real-cloud'

/**
 * PRD §5.1 的 1000 个对象列表预算是「真实云端」的指标：Mock Provider 只覆盖
 * IPC + 渲染，真实网络里还多一次列举请求的往返。这个用例用真实账号把 1000 个
 * 对象灌进桶里，量「列举 IPC」与「点击目录 → 首行渲染」两段耗时。
 *
 * 默认跳过；需要 `E2E_REAL_CLOUD_PERF=1` + 对应服务商凭证：
 *
 *   E2E_REAL_CLOUD_PERF=1 E2E_REAL_BUCKET=xxx E2E_PERF_PROVIDER=qiniu \
 *   E2E_QINIU_ACCESS_KEY=... E2E_QINIU_SECRET_KEY=... pnpm test:e2e real-cloud-performance
 *
 * 用例会先在桶里写入 `perf-<runId>/` 目录下的 1000 个小文件，跑完再删掉；
 * 请使用专门的测试桶，避免误删或与其它对象混在一起。
 */

const enabled = process.env.E2E_REAL_CLOUD_PERF === '1'
const provider = (process.env.E2E_PERF_PROVIDER ?? 'qiniu') as RealAccount['provider']
const accounts = buildRealAccounts()
const account = accounts.find(
  (item) => item.provider === provider && item.accessKey && item.secretKey && realBucket()
)
const OBJECT_COUNT = 1000
const BUDGET_MS = 3000
const IPC_RUNS = 3
const SEED_BATCH = 100

test.describe('真实云性能', () => {
  test.skip(
    !enabled || !account,
    '需要 E2E_REAL_CLOUD_PERF=1、E2E_REAL_BUCKET 与 E2E_PERF_PROVIDER 对应的凭证'
  )

  test('lists 1000 real cloud objects within 3s', async () => {
    test.setTimeout(20 * 60_000)

    const prefix = `perf-${Date.now().toString(36)}/`
    const workDir = fs.mkdtempSync(path.join(e2eTempRoot(), 'oss-assistant-real-perf-'))
    const files: string[] = []
    for (let index = 0; index < OBJECT_COUNT; index++) {
      const file = path.join(workDir, `obj-${String(index).padStart(4, '0')}.txt`)
      fs.writeFileSync(file, `perf ${index}`)
      files.push(file)
    }

    const { app, window, userDataDir } = await launchApp({ mockCloud: false })
    let accountId: string | null = null

    try {
      await addRealAccount(window, account!)
      accountId = await window.evaluate(async (name) => {
        const list = await window.api.listAccounts()
        return list.find((item) => item.name === name)?.id ?? null
      }, account!.name)
      expect(accountId, 'account id').toBeTruthy()

      // 灌数据走应用自己的上传通道：测的是真实的上传/列举链路，不引入测试专用接口。
      for (let start = 0; start < files.length; start += SEED_BATCH) {
        const batch = files.slice(start, start + SEED_BATCH)
        await window.evaluate(
          async ({ id, bucket, targetPrefix, localPaths }) => {
            await window.api.createUpload({
              accountId: id,
              bucket,
              prefix: targetPrefix,
              localPaths
            })
          },
          { id: accountId, bucket: realBucket(), targetPrefix: prefix, localPaths: batch }
        )
      }
      await waitForTasks(window, prefix, OBJECT_COUNT, '上传')

      await window
        .locator(`[data-testid="account-row"][data-account-name="${account!.name}"]`)
        .click()
      await expect(window.getByText(realBucket(), { exact: true })).toBeVisible({
        timeout: 120_000
      })
      await window.getByText(realBucket(), { exact: true }).click()

      const folderRow = window.locator(`[data-testid="file-row"][data-object-key="${prefix}"]`)
      await folderRow.waitFor({ timeout: 120_000 })

      const clickStart = Date.now()
      await folderRow.click()
      await window
        .locator(`[data-testid="file-row"][data-object-key="${prefix}obj-0000.txt"]`)
        .waitFor({ timeout: 30_000 })
      const firstPaintMs = Date.now() - clickStart

      const ipcSamples: number[] = []
      let listed = 0
      for (let run = 0; run < IPC_RUNS; run++) {
        const result = await window.evaluate(
          async ({ id, bucket, targetPrefix }) => {
            const started = performance.now()
            const page = await window.api.listObjects(id, bucket, targetPrefix)
            return { ms: Math.round(performance.now() - started), count: page.objects.length }
          },
          { id: accountId, bucket: realBucket(), targetPrefix: prefix }
        )
        ipcSamples.push(result.ms)
        listed = result.count
      }

      const sorted = [...ipcSamples].sort((a, b) => a - b)
      const median = sorted[Math.floor(sorted.length / 2)]
      console.log(
        `real cloud 1000 objects (${provider}): listObjects ${ipcSamples.join(', ')} ms (median ${median}), click -> first row ${firstPaintMs} ms`
      )

      expect(listed).toBe(OBJECT_COUNT)
      expect(median).toBeLessThan(BUDGET_MS)
      expect(firstPaintMs).toBeLessThan(BUDGET_MS)
    } finally {
      if (accountId) {
        const keys = files.map((file) => `${prefix}${path.basename(file)}`)
        await deleteQuietly(window, accountId, keys)
      }
      await closeApp(app, userDataDir)
      fs.rmSync(workDir, { recursive: true, force: true })
    }
  })
})

async function waitForTasks(
  window: Page,
  prefix: string,
  expected: number,
  label: string
): Promise<void> {
  const deadline = Date.now() + 15 * 60_000
  while (Date.now() < deadline) {
    const tasks = await window.evaluate(() => window.api.listTransfers())
    const ours = tasks.filter((task) => task.objectKey.startsWith(prefix))
    const pending = ours.filter((task) => task.status === 'queued' || task.status === 'running')
    const failed = ours.filter((task) => task.status === 'failed')
    if (failed.length > 0) {
      throw new Error(`${label}失败 ${failed.length} 个：${failed[0]?.errorMessage ?? '未知错误'}`)
    }
    if (ours.length >= expected && pending.length === 0) return
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new Error(`等待 ${expected} 个对象${label}超时`)
}

async function deleteQuietly(window: Page, accountId: string, keys: string[]): Promise<void> {
  try {
    await window.evaluate(
      async ({ id, bucket, objectKeys }) => {
        await window.api.createDelete({ accountId: id, bucket, keys: objectKeys })
      },
      { id: accountId, bucket: realBucket(), objectKeys: keys }
    )
    await new Promise((resolve) => setTimeout(resolve, 5000))
  } catch (error) {
    console.warn('清理测试对象失败，请手动删除 perf- 前缀的对象：', error)
  }
}
