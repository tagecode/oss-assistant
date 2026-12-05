import { test, expect, type ElectronApplication, type Page } from '@playwright/test'
import fs from 'fs'
import path from 'path'
import { testId } from './helpers/locators'
import { closeApp, launchApp } from './helpers/launch'

/**
 * 真实云 UI 验收：走完整的「加账号 → 选桶 → 目标路径上传（含分片）→ 批量整体进度
 * → 下载校验 → 批量删除」界面流程。
 *
 * 与 real-cloud.spec.ts 的区别：那个用例通过 window.api 直接建任务，绕过了界面；
 * 这个用例点真实按钮、填真实弹窗，所以能覆盖上传目标路径对话框、任务中心批次汇总、
 * 状态栏整体进度这些只在界面里出现的逻辑。
 *
 * 默认跳过；需要 E2E_REAL_CLOUD=1 与对应服务商的 E2E_* 凭证。逐服务商跳过：
 * 只配置七牛凭证时，阿里云/AWS 的用例会各自跳过。
 */

type RealProvider = 'qiniu' | 'aliyun-oss' | 'aws-s3'

interface RealAccount {
  provider: RealProvider
  label: string
  accessKey: string
  secretKey: string
  /** 只在显式配置且与表单默认值不同时才选择；七牛留空时由连接测试自动识别区域。 */
  region?: string
  regionLabel: RegExp
  bucketDomain?: string
}

const bucket = process.env.E2E_REAL_BUCKET ?? ''
const multipartBytes = 9 * 1024 * 1024

const accounts: RealAccount[] = [
  {
    provider: 'qiniu',
    label: '七牛云',
    accessKey: process.env.E2E_QINIU_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_QINIU_SECRET_KEY ?? '',
    region: process.env.E2E_QINIU_REGION,
    regionLabel: /华南-广东|South China - Guangdong/,
    bucketDomain: process.env.E2E_QINIU_BUCKET_DOMAIN
  },
  {
    provider: 'aliyun-oss',
    label: '阿里云 OSS',
    accessKey: process.env.E2E_ALIYUN_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_ALIYUN_SECRET_KEY ?? '',
    region: process.env.E2E_ALIYUN_REGION ?? 'oss-cn-hangzhou',
    regionLabel: /华东1-杭州|China East 1 - Hangzhou/
  },
  {
    provider: 'aws-s3',
    label: 'AWS S3',
    accessKey: process.env.E2E_AWS_ACCESS_KEY ?? '',
    secretKey: process.env.E2E_AWS_SECRET_KEY ?? '',
    region: process.env.E2E_AWS_REGION ?? 'ap-northeast-1',
    regionLabel: /亚太-东京|Asia Pacific \(Tokyo\)/
  }
]

const canRun = process.env.E2E_REAL_CLOUD === '1' && Boolean(bucket)

/** 临时文件统一放项目内 .tmp：部分 Windows 机器的系统 Temp 目录不可写。 */
function makeTmpDir(prefix: string): string {
  const root = path.join(process.cwd(), '.tmp')
  fs.mkdirSync(root, { recursive: true })
  return fs.mkdtempSync(path.join(root, prefix))
}

function defaultRegion(provider: RealProvider): string {
  if (provider === 'qiniu') return 'z0'
  if (provider === 'aliyun-oss') return 'oss-cn-hangzhou'
  return 'us-east-1'
}

async function addAccount(window: Page, account: RealAccount, name: string): Promise<void> {
  await window.getByTestId(testId.addAccount).click()
  await expect(window.getByTestId(testId.accountForm)).toBeVisible()
  await window.locator('#name').fill(name)

  await window.getByTestId('provider-picker').click()
  await window.getByTestId(`provider-option-${account.provider}`).click()

  await window.locator('#accessKeyId').fill(account.accessKey)
  await window.locator('#secretKey').fill(account.secretKey)
  if (account.bucketDomain) {
    await window.locator('#bucketDomain').fill(account.bucketDomain)
  }
  if (account.region && account.region !== defaultRegion(account.provider)) {
    await window.locator('#region').click()
    await window.getByRole('option', { name: account.regionLabel }).click()
  }

  await window.getByTestId(testId.testConnection).click()
  await expect(window.getByTestId(testId.connectionTestSuccess)).toBeVisible({ timeout: 60_000 })
  await window.getByTestId(testId.saveAccount).click()
  await expect(window.getByTestId(testId.accountForm)).not.toBeVisible({ timeout: 30_000 })
}

async function selectAccountAndBucket(window: Page, name: string): Promise<void> {
  await window.locator(`[data-testid="account-row"][data-account-name="${name}"]`).click()
  await expect(window.getByText(bucket, { exact: true })).toBeVisible({ timeout: 60_000 })
  await window.getByText(bucket, { exact: true }).click()
  await window.getByTestId(testId.toolbarRefresh).click()
}

interface TaskShape {
  id: string
  type: 'upload' | 'download' | 'delete'
  status: 'queued' | 'running' | 'success' | 'failed' | 'cancelled'
  objectKey: string
  localPath?: string
  progressPercent: number
  errorMessage?: string
}

/** 按任务类型与对象 key 轮询任务状态，避免同名文件匹配到上一个任务。 */
async function waitForTask(
  window: Page,
  match: { type: TaskShape['type']; objectKey: string },
  timeoutMs = 300_000
): Promise<TaskShape> {
  const deadline = Date.now() + timeoutMs
  let last: TaskShape | undefined
  while (Date.now() < deadline) {
    const tasks = (await window.evaluate(async () => window.api.listTransfers())) as TaskShape[]
    last = tasks.find((task) => task.type === match.type && task.objectKey === match.objectKey)
    if (last?.status === 'success') return last
    if (last?.status === 'failed' || last?.status === 'cancelled') {
      throw new Error(`${match.type} ${match.objectKey} 失败：${last.errorMessage ?? last.status}`)
    }
    await window.waitForTimeout(500)
  }
  throw new Error(
    `等待 ${match.type} ${match.objectKey} 超时，最后状态：${last ? `${last.status} ${last.progressPercent}%` : '任务未创建'}`
  )
}

/** 通过界面删除本次测试写进远端的对象，避免真实桶里留垃圾。 */
async function deleteRemotePrefix(window: Page, accountId: string, prefix: string): Promise<void> {
  const keys = (await window.evaluate(
    async ({ accountId: id, bucketName, prefix: objectPrefix }) => {
      const collected: string[] = []
      let marker: string | undefined
      do {
        const page = await window.api.listObjects(id, bucketName, objectPrefix, marker)
        for (const object of page.objects) {
          if (!object.isDirectory) collected.push(object.key)
        }
        marker = page.nextMarker ?? undefined
      } while (marker)
      return collected
    },
    { accountId, bucketName: bucket, prefix }
  )) as string[]

  if (keys.length === 0) return
  await window.evaluate(
    async ({ accountId: id, bucketName, objectKeys }) => {
      await window.api.createDelete({ accountId: id, bucket: bucketName, keys: objectKeys })
    },
    { accountId, bucketName: bucket, objectKeys: keys }
  )
}

async function runFlow(
  app: ElectronApplication,
  window: Page,
  account: RealAccount,
  accountName: string
): Promise<void> {
  await addAccount(window, account, accountName)
  await selectAccountAndBucket(window, accountName)

  const accountId = (await window.evaluate(async (name) => {
    const list = await window.api.listAccounts()
    return list.find((item) => item.name === name)?.id ?? ''
  }, accountName)) as string
  expect(accountId, `account ${accountName}`).toBeTruthy()

  const stamp = Date.now()
  const prefix = `ui-e2e-${stamp}/`
  const smallKey = `${prefix}small.txt`
  const bigKey = `${prefix}big.bin`
  const smallContent = `oss-assistant ui e2e ${account.provider} ${stamp}`

  const workDir = makeTmpDir('real-ui-')
  const downloadDir = path.join(workDir, 'downloads')
  fs.mkdirSync(downloadDir, { recursive: true })
  const smallLocal = path.join(workDir, 'small.txt')
  const bigLocal = path.join(workDir, 'big.bin')
  fs.writeFileSync(smallLocal, smallContent, 'utf-8')
  fs.writeFileSync(bigLocal, Buffer.alloc(multipartBytes, 7))

  try {
    // 用真实上传按钮触发系统文件选择，再在对话框里指定远端目标路径。
    await app.evaluate(
      ({ dialog }, filePaths) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths })
      },
      [smallLocal, bigLocal]
    )

    await window
      .getByRole('button', { name: /上传|Upload/ })
      .first()
      .click()
    await expect(window.getByTestId('upload-target-prefix')).toBeVisible()
    // 根目录下默认为空，代表直接传到桶根。
    await expect(window.getByTestId('upload-target-prefix')).toHaveValue('')
    await window.getByTestId('upload-target-prefix').fill(prefix)
    await window.getByTestId('confirm-upload-target').click()

    await expect(window.getByTestId('overall-progress')).toBeVisible({ timeout: 60_000 })

    await window.keyboard.press('Escape')
    await expect(window.getByTestId(testId.transferCenter)).toBeHidden()
    await window.getByTestId(testId.openTransferCenter).click({ force: true })
    await expect(window.getByTestId(testId.transferCenter)).toBeVisible()
    const batchSummary = window.locator('[data-testid^="batch-summary-"]').first()
    await expect(batchSummary).toBeVisible({ timeout: 60_000 })
    await expect(batchSummary).toContainText(/\d+\/\d+/)
    await window.keyboard.press('Escape')
    await expect(window.getByTestId(testId.transferCenter)).toBeHidden()

    const smallUpload = await waitForTask(window, { type: 'upload', objectKey: smallKey })
    expect(smallUpload.progressPercent).toBe(100)
    const bigUpload = await waitForTask(window, { type: 'upload', objectKey: bigKey })
    expect(bigUpload.progressPercent).toBe(100)

    // 目标路径确实生效：进入该前缀后能看到两个文件。
    await window.getByTestId(testId.toolbarRefresh).click()
    const folderRow = window.locator(`[data-testid="file-row"][data-object-key="${prefix}"]`)
    await expect(folderRow).toBeVisible({ timeout: 60_000 })
    await folderRow.dblclick()
    const smallRow = window.locator('[data-testid="file-row"][data-object-key$="small.txt"]')
    const bigRow = window.locator('[data-testid="file-row"][data-object-key$="big.bin"]')
    await expect(smallRow).toBeVisible({ timeout: 60_000 })
    await expect(bigRow).toBeVisible()

    // 在子目录里再次打开上传对话框，默认值应沿用当前前缀。
    await window
      .getByRole('button', { name: /上传|Upload/ })
      .first()
      .click()
    await expect(window.getByTestId('upload-target-prefix')).toHaveValue(prefix)
    await window.keyboard.press('Escape')

    await window.evaluate(async (dir) => {
      await window.api.updateSettings({ lastDownloadPath: dir })
    }, downloadDir)

    await smallRow.getByRole('checkbox').check()
    await window.getByTestId(testId.toolbarDownload).click()
    const download = await waitForTask(window, { type: 'download', objectKey: smallKey })
    const downloadedPath = download.localPath ?? path.join(downloadDir, 'small.txt')
    await expect
      .poll(() => (fs.existsSync(downloadedPath) ? fs.readFileSync(downloadedPath, 'utf-8') : ''), {
        timeout: 60_000
      })
      .toBe(smallContent)

    await window.keyboard.press('Escape')
    await expect(window.getByTestId(testId.transferCenter)).toBeHidden()
    await smallRow.getByRole('checkbox').check()
    await bigRow.getByRole('checkbox').check()
    await window.getByTestId(testId.toolbarDelete).click()
    await window.getByTestId(testId.confirmDeleteObjects).click()
    await waitForTask(window, { type: 'delete', objectKey: bigKey })

    await window.keyboard.press('Escape')
    await expect(window.getByTestId(testId.transferCenter)).toBeHidden()
    await window.getByTestId(testId.toolbarRefresh).click()
    await expect(
      window.locator('[data-testid="file-row"][data-object-key$="small.txt"]')
    ).toHaveCount(0, { timeout: 60_000 })
    await expect(
      window.locator('[data-testid="file-row"][data-object-key$="big.bin"]')
    ).toHaveCount(0)
  } finally {
    if (accountId) {
      await deleteRemotePrefix(window, accountId, prefix).catch(() => undefined)
    }
    fs.rmSync(workDir, { recursive: true, force: true })
  }
}

for (const account of accounts) {
  test.describe(`真实云 UI 验收：${account.label}`, () => {
    test.skip(!canRun, '需要 E2E_REAL_CLOUD=1 与 E2E_REAL_BUCKET')
    test.skip(!account.accessKey || !account.secretKey, `缺少 ${account.label} 的 E2E_* 凭证，跳过`)

    test('连接 → 目标路径上传（含分片）→ 批量进度 → 下载 → 删除', async () => {
      test.setTimeout(1_200_000)

      const userDataDir = makeTmpDir('real-ui-data-')
      const { app, window } = await launchApp({ mockCloud: false, userDataDir })
      try {
        await expect(window.getByTestId(testId.addAccount)).toBeVisible({ timeout: 60_000 })
        await runFlow(app, window, account, `ui-e2e-${account.provider}-${Date.now()}`)
      } finally {
        await closeApp(app, userDataDir)
      }
    })
  })
}
