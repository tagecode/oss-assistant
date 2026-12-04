import { test, expect, type Page } from '@playwright/test'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { testId, waitForTransferSuccess } from './helpers/locators'
import { closeApp, launchApp } from './helpers/launch'

type RealProvider = 'qiniu' | 'aliyun-oss' | 'aws-s3'

interface RealAccount {
  provider: RealProvider
  label: string
  name: string
  accessKey: string
  secretKey: string
  bucket: string
  region: string
  regionLabel: RegExp
  bucketDomain?: string
}

const bucket = process.env.E2E_REAL_BUCKET ?? ''
const accounts: RealAccount[] = [
  {
    provider: 'qiniu',
    label: '七牛云',
    name: `real-qiniu-${Date.now()}`,
    accessKey: process.env.E2E_QINIU_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_QINIU_SECRET_KEY ?? '',
    bucket,
    region: process.env.E2E_QINIU_REGION ?? 'z2',
    regionLabel: /华南-广东|South China - Guangdong/,
    bucketDomain: process.env.E2E_QINIU_BUCKET_DOMAIN
  },
  {
    provider: 'aliyun-oss',
    label: '阿里云 OSS',
    name: `real-aliyun-${Date.now()}`,
    accessKey: process.env.E2E_ALIYUN_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_ALIYUN_SECRET_KEY ?? '',
    bucket,
    region: process.env.E2E_ALIYUN_REGION ?? 'oss-cn-hangzhou',
    regionLabel: /华东1-杭州|China East 1 - Hangzhou/
  },
  {
    provider: 'aws-s3',
    label: 'AWS S3',
    name: `real-aws-${Date.now()}`,
    accessKey: process.env.E2E_AWS_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_AWS_SECRET_KEY ?? '',
    bucket,
    region: process.env.E2E_AWS_REGION ?? 'ap-northeast-1',
    regionLabel: /亚太-东京|Asia Pacific \(Tokyo\)/
  }
]

const canRun =
  process.env.E2E_REAL_CLOUD === '1' &&
  Boolean(bucket) &&
  accounts.every((account) => account.accessKey && account.secretKey)

async function addAccount(window: Page, account: RealAccount): Promise<void> {
  await window.getByTestId(testId.addAccount).click()
  await expect(window.getByTestId(testId.accountForm)).toBeVisible()
  await window.locator('#name').fill(account.name)

  await window.getByTestId('provider-picker').click()
  await window.getByTestId(`provider-option-${account.provider}`).click()

  await window.locator('#accessKeyId').fill(account.accessKey)
  await window.locator('#secretKey').fill(account.secretKey)
  if (account.bucketDomain) {
    await window.locator('#bucketDomain').fill(account.bucketDomain)
  }
  if (account.region !== defaultRegion(account.provider)) {
    await window.locator('#region').click()
    await window.getByRole('option', { name: account.regionLabel }).click()
  }

  await window.getByTestId(testId.testConnection).click()
  await expect(window.getByTestId(testId.connectionTestSuccess)).toBeVisible({ timeout: 60_000 })
  await window.getByTestId(testId.saveAccount).click()
  await expect(window.getByTestId(testId.accountForm)).not.toBeVisible({ timeout: 30_000 })
}

function defaultRegion(provider: RealProvider): string {
  if (provider === 'qiniu') return 'z0'
  if (provider === 'aliyun-oss') return 'oss-cn-hangzhou'
  return 'us-east-1'
}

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
    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oss-assistant-real-e2e-'))
    const downloadDir = path.join(workDir, 'downloads')
    fs.mkdirSync(downloadDir, { recursive: true })

    try {
      for (const account of accounts) {
        await addAccount(window, account)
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
