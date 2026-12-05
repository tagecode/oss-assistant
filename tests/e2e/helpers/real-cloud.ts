import { expect, type Page } from '@playwright/test'
import { testId } from './locators'

/**
 * 真实云用例的账号定义与登录动作。
 *
 * `real-cloud.spec.ts`（功能全流程）与 `real-cloud-performance.spec.ts`（性能实测）
 * 共用同一套凭证环境变量，避免两个文件各写一份导致字段漂移。
 */

export type RealProvider = 'qiniu' | 'aliyun-oss' | 'aws-s3'

export interface RealAccount {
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

export function realBucket(): string {
  return process.env.E2E_REAL_BUCKET ?? ''
}

export function buildRealAccounts(): RealAccount[] {
  const bucket = realBucket()
  const stamp = Date.now()
  return [
    {
      provider: 'qiniu',
      label: '七牛云',
      name: `real-qiniu-${stamp}`,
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
      name: `real-aliyun-${stamp}`,
      accessKey: process.env.E2E_ALIYUN_ACCESS_KEY ?? '',
      secretKey: process.env.E2E_ALIYUN_SECRET_KEY ?? '',
      bucket,
      region: process.env.E2E_ALIYUN_REGION ?? 'oss-cn-hangzhou',
      regionLabel: /华东1-杭州|China East 1 - Hangzhou/
    },
    {
      provider: 'aws-s3',
      label: 'AWS S3',
      name: `real-aws-${stamp}`,
      accessKey: process.env.E2E_AWS_ACCESS_KEY ?? '',
      secretKey: process.env.E2E_AWS_SECRET_KEY ?? '',
      bucket,
      region: process.env.E2E_AWS_REGION ?? 'ap-northeast-1',
      regionLabel: /亚太-东京|Asia Pacific \(Tokyo\)/
    }
  ]
}

export function canRunRealCloud(accounts: RealAccount[]): boolean {
  return (
    process.env.E2E_REAL_CLOUD === '1' &&
    Boolean(realBucket()) &&
    accounts.every((account) => account.accessKey && account.secretKey)
  )
}

export function defaultRegion(provider: RealProvider): string {
  if (provider === 'qiniu') return 'z0'
  if (provider === 'aliyun-oss') return 'oss-cn-hangzhou'
  return 'us-east-1'
}

export async function addRealAccount(window: Page, account: RealAccount): Promise<void> {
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
