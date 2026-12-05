import { test, expect, type Page } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { testId, waitForTransferSuccess } from './helpers/locators'
import { closeApp, e2eTempRoot, launchApp } from './helpers/launch'
import {
  addRealAccount,
  buildRealAccounts,
  canRunRealCloud,
  type RealAccount
} from './helpers/real-cloud'

const accounts: RealAccount[] = buildRealAccounts()

const canRun = canRunRealCloud(accounts)

async function selectAccountAndBucket(window: Page, account: RealAccount): Promise<void> {
  await window.locator(`[data-testid="account-row"][data-account-name="${account.name}"]`).click()
  await expect(window.getByText(account.bucket, { exact: true })).toBeVisible({ timeout: 60_000 })
  await window.getByText(account.bucket, { exact: true }).click()
  await window.getByTestId(testId.toolbarRefresh).click()
}

async function runAccountFlow(
  window: Page,
  account: RealAccount,
  accountId: string,
  localFile: string,
  objectKey: string,
  downloadDir: string
): Promise<void> {
  await selectAccountAndBucket(window, account)

  await window.evaluate(
    async ({ filePath, bucketName, id }) => {
      await window.api.createUpload({
        accountId: id,
        bucket: bucketName,
        prefix: '',
        localPaths: [filePath]
      })
    },
    { filePath: localFile, bucketName: account.bucket, id: accountId }
  )
  await waitForTransferSuccess(window, objectKey)
  await window.getByTestId(testId.toolbarRefresh).click()

  const row = window.locator(`[data-testid="file-row"][data-object-key="${objectKey}"]`)
  await expect(row).toBeVisible({ timeout: 60_000 })

  await window.evaluate(async (dir) => {
    await window.api.updateSettings({ lastDownloadPath: dir })
  }, downloadDir)

  await row.getByRole('checkbox').check()
  await window.getByTestId(testId.toolbarDownload).click()
  await waitForTransferSuccess(window, objectKey)
  expect(fs.readFileSync(path.join(downloadDir, objectKey), 'utf8')).toBe(
    fs.readFileSync(localFile, 'utf8')
  )

  await row.getByRole('checkbox').check()
  await window.getByTestId(testId.toolbarDelete).click()
  await window.getByTestId(testId.confirmDeleteObjects).click()
  await waitForTransferSuccess(window, objectKey)
  await window.getByTestId(testId.toolbarRefresh).click()
  await expect(row).not.toBeVisible({ timeout: 60_000 })
}

test.describe('真实云账户全流程', () => {
  test.skip(!canRun, '需要 E2E_REAL_CLOUD=1 与 E2E_* 真实凭证')

  test('三个真实账号：连接 → 上传 → 下载 → 删除', async () => {
    test.setTimeout(600_000)

    const { app, window, userDataDir } = await launchApp({ mockCloud: false })
    const workDir = fs.mkdtempSync(path.join(e2eTempRoot(), 'oss-assistant-real-e2e-'))
    const downloadDir = path.join(workDir, 'downloads')
    fs.mkdirSync(downloadDir, { recursive: true })

    try {
      for (const account of accounts) {
        await addRealAccount(window, account)
      }

      const accountIds = await window.evaluate(async () => {
        const list = await window.api.listAccounts()
        return Object.fromEntries(list.map((item) => [item.name, item.id]))
      })

      for (const account of accounts) {
        const objectKey = `real-e2e-${account.provider}-${Date.now()}.txt`
        const localFile = path.join(workDir, objectKey)
        fs.writeFileSync(localFile, `oss-assistant real e2e ${account.provider} ${Date.now()}`)
        const accountId = accountIds[account.name]
        expect(accountId, `account ${account.name}`).toBeTruthy()
        await runAccountFlow(window, account, accountId, localFile, objectKey, downloadDir)
      }
    } finally {
      await closeApp(app, userDataDir)
      fs.rmSync(workDir, { recursive: true, force: true })
    }
  })
})
