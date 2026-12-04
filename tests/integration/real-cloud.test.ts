import { randomUUID } from 'crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { createProvider } from '../../src/main/providers/registry'
import type { ProviderCredentials } from '../../src/main/providers/base-provider'
import type { StorageProvider } from '../../src/shared/types/storage'

interface RealAccount {
  label: string
  provider: StorageProvider
  credentials: ProviderCredentials
  bucket: string
}

function env(name: string): string | undefined {
  return process.env[name]?.trim() || undefined
}

function buildAccounts(): RealAccount[] {
  return [
    {
      label: '七牛云',
      provider: 'qiniu',
      bucket: env('REAL_QINIU_BUCKET') ?? '',
      credentials: {
        provider: 'qiniu',
        accessKeyId: env('REAL_QINIU_ACCESS_KEY') ?? '',
        secretKey: env('REAL_QINIU_SECRET_KEY') ?? '',
        region: env('REAL_QINIU_REGION') ?? 'z2',
        bucketDomain: env('REAL_QINIU_BUCKET_DOMAIN')
      }
    },
    {
      label: '阿里云 OSS',
      provider: 'aliyun-oss',
      bucket: env('REAL_ALIYUN_BUCKET') ?? '',
      credentials: {
        provider: 'aliyun-oss',
        accessKeyId: env('REAL_ALIYUN_ACCESS_KEY') ?? '',
        secretKey: env('REAL_ALIYUN_SECRET_KEY') ?? '',
        region: env('REAL_ALIYUN_REGION') ?? 'oss-cn-hangzhou'
      }
    },
    {
      label: 'AWS S3',
      provider: 'aws-s3',
      bucket: env('REAL_AWS_BUCKET') ?? '',
      credentials: {
        provider: 'aws-s3',
        accessKeyId: env('REAL_AWS_ACCESS_KEY') ?? '',
        secretKey: env('REAL_AWS_SECRET_KEY') ?? '',
        region: env('REAL_AWS_REGION') ?? 'ap-northeast-1'
      }
    }
  ]
}

function isConfigured(account: RealAccount): boolean {
  return Boolean(
    account.bucket &&
    account.credentials.accessKeyId &&
    account.credentials.secretKey &&
    account.credentials.region
  )
}

async function listKeys(
  provider: StorageProvider,
  account: RealAccount,
  prefix: string
): Promise<string[]> {
  const result = await provider.listObjects(account.credentials, account.bucket, prefix)
  return result.objects.filter((object) => !object.isDirectory).map((object) => object.key)
}

async function waitFor(check: () => Promise<boolean>, timeoutMs = 15_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await check()) return true
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  return check()
}

const accounts = buildAccounts()
const configured = accounts.filter(isConfigured)

describe.skipIf(configured.length === 0)('真实云集成', () => {
  for (const account of configured) {
    it(`${account.label}：连接、列桶、列对象、上传、下载、删除`, async () => {
      const provider = createProvider(account.provider)
      const fileBase = `oss-assistant-real-${Date.now()}-${randomUUID()}`
      const key = `${fileBase}.txt`
      const content = `oss-assistant real cloud probe ${Date.now()}`
      const dir = mkdtempSync(join(tmpdir(), 'oss-assistant-real-'))
      const localPath = join(dir, 'probe.txt')
      const downloadPath = join(dir, 'downloaded.txt')
      let uploaded = false
      writeFileSync(localPath, content)

      try {
        await provider.testConnection(account.credentials)

        const buckets = await provider.listBuckets(account.credentials)
        expect(buckets.map((bucket) => bucket.name)).toContain(account.bucket)

        expect(await listKeys(provider, account, fileBase)).toEqual([])

        let uploadProgress = 0
        await provider.uploadObject(account.credentials, account.bucket, key, localPath, {
          onProgress: (progress) => {
            uploadProgress = Math.max(uploadProgress, progress.transferredBytes)
          }
        })
        uploaded = true
        expect(uploadProgress).toBeGreaterThan(0)

        expect(
          await waitFor(async () => (await listKeys(provider, account, fileBase)).includes(key))
        ).toBe(true)

        let downloadProgress = 0
        await provider.downloadObject(account.credentials, account.bucket, key, downloadPath, {
          onProgress: (progress) => {
            downloadProgress = Math.max(downloadProgress, progress.transferredBytes)
          }
        })
        expect(downloadProgress).toBeGreaterThan(0)
        expect(readFileSync(downloadPath, 'utf8')).toBe(content)

        const deleted = await provider.deleteObjects(account.credentials, account.bucket, [key])
        expect(deleted.failed).toEqual([])
        expect(deleted.succeeded).toContain(key)
        uploaded = false

        expect(
          await waitFor(async () => !(await listKeys(provider, account, fileBase)).includes(key))
        ).toBe(true)
      } finally {
        if (uploaded) {
          await provider
            .deleteObjects(account.credentials, account.bucket, [key])
            .catch(() => undefined)
        }
        rmSync(dir, { recursive: true, force: true })
      }
    }, 120_000)
  }
})
