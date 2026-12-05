import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import { testId } from './helpers/locators'
import { closeApp, launchApp } from './helpers/launch'

/**
 * PRD §5.1 的性能验收：冷启动 < 3s、1000 个对象列表 < 3s。
 *
 * 这两个用例默认跳过（`E2E_PERF=1` 才运行），因为共享 CI runner 的耗时波动
 * 不适合作为发布阻断项；发布前在目标机器上跑一次并记入 docs/PERFORMANCE.md。
 */

const enabled = process.env.E2E_PERF === '1'
const MOCK_BUCKET = 'e2e-mock-bucket'
const BUDGET_MS = 3000
const COLD_START_RUNS = 5

async function addMockAccount(window: Page, name: string): Promise<string> {
  await window.getByTestId(testId.addAccount).click()
  await expect(window.getByTestId(testId.accountForm)).toBeVisible()
  await window.locator('#name').fill(name)
  await window.locator('#accessKeyId').fill('mock-ak')
  await window.locator('#secretKey').fill('mock-sk')
  await window.locator('#bucketDomain').fill('https://mock.example.com')
  await window.getByTestId(testId.testConnection).click()
  await expect(window.getByTestId(testId.connectionTestSuccess)).toBeVisible({ timeout: 60_000 })
  await window.getByTestId(testId.saveAccount).click()
  await expect(window.getByTestId(testId.accountForm)).not.toBeVisible()

  const accountId = await window.evaluate(async (accountName) => {
    const accounts = await window.api.listAccounts()
    return accounts.find((account) => account.name === accountName)?.id ?? null
  }, name)
  expect(accountId).toBeTruthy()
  return accountId!
}

test.describe('性能基线', () => {
  test.skip(!enabled, '设置 E2E_PERF=1 才运行性能基线')

  test('cold start reaches the app shell within 3s', async () => {
    test.setTimeout(180_000)

    const samples: number[] = []
    for (let run = 1; run <= COLD_START_RUNS; run++) {
      const { app, window, userDataDir } = await launchApp({ mockCloud: true })
      // 窗口对象已创建（renderer 尚未挂载）与主界面可交互之间的差值，
      // 就是 renderer 解析 + React 挂载 + 首屏查询的成本。
      const windowMs = await app.evaluate(() => Math.round(process.uptime() * 1000))
      // 状态栏是主界面的最后一块拼图；它出现说明 renderer 已经挂载完成。
      await window.waitForSelector('[data-testid="open-transfer-center"]', { state: 'attached' })
      const interactiveMs = await app.evaluate(() => Math.round(process.uptime() * 1000))
      samples.push(interactiveMs)
      console.log(`cold start run ${run}: window ${windowMs} ms, interactive ${interactiveMs} ms`)
      await closeApp(app, userDataDir)
    }

    const sorted = [...samples].sort((a, b) => a - b)
    const median = sorted[Math.floor(sorted.length / 2)]
    console.log(`cold start samples: ${samples.join(', ')} ms; median ${median} ms`)
    expect(median).toBeLessThan(BUDGET_MS)
  })

  test('lists 1000 objects within 3s', async () => {
    test.setTimeout(180_000)

    const { app, window, userDataDir } = await launchApp({
      mockCloud: true,
      env: { E2E_MOCK_SEED_OBJECTS: '1000' }
    })

    try {
      const accountId = await addMockAccount(window, `PERF-${Date.now()}`)

      // 先预热一次，把 Mock 灌 1000 条记录的开销排除在计时之外。
      const seeded = await window.evaluate(
        async ({ account, bucket }) => {
          const page = await window.api.listObjects(account, bucket)
          return page.objects.length
        },
        { account: accountId, bucket: MOCK_BUCKET }
      )
      expect(seeded).toBe(1000)

      const clickStart = Date.now()
      await window.getByText(MOCK_BUCKET).click()
      await window.locator('[data-testid="file-row"]').first().waitFor({ timeout: 30_000 })
      const firstPaintMs = Date.now() - clickStart

      const ipc = await window.evaluate(
        async ({ account, bucket }) => {
          const started = performance.now()
          const page = await window.api.listObjects(account, bucket)
          return { ms: Math.round(performance.now() - started), count: page.objects.length }
        },
        { account: accountId, bucket: MOCK_BUCKET }
      )

      console.log(`1000 objects: listObjects ${ipc.ms} ms, click -> first row ${firstPaintMs} ms`)
      expect(ipc.count).toBe(1000)
      expect(ipc.ms).toBeLessThan(BUDGET_MS)
      expect(firstPaintMs).toBeLessThan(BUDGET_MS)
    } finally {
      await closeApp(app, userDataDir)
    }
  })
})
