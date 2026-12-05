import { describe, expect, it } from 'vitest'
import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../../src/shared/types/storage'
import {
  createProviderRegistry,
  loadProvider,
  PROVIDER_IMPLEMENTATIONS
} from '../../../src/main/providers/registry'
import { AliyunOssProvider } from '../../../src/main/providers/aliyun-oss-provider'
import { QiniuProvider } from '../../../src/main/providers/qiniu-provider'
import { S3Provider } from '../../../src/main/providers/s3-provider'
import { TencentCosProvider } from '../../../src/main/providers/tencent-cos-provider'

describe('provider registry', () => {
  it('exposes a lazy wrapper for every declared provider id', () => {
    const registry = createProviderRegistry()

    expect(Object.keys(registry).sort()).toEqual([...STORAGE_PROVIDER_IDS].sort())
    // 只是外壳：构造注册表时还不能加载服务商 SDK。
    expect(registry.qiniu).not.toBeInstanceOf(QiniuProvider)
    expect(typeof registry.qiniu.listObjects).toBe('function')
    expect(Object.keys(PROVIDER_IMPLEMENTATIONS).sort()).toEqual([...STORAGE_PROVIDER_IDS].sort())
  })

  it('loads the matching implementation on demand', async () => {
    expect(await loadProvider('qiniu')).toBeInstanceOf(QiniuProvider)
    expect(await loadProvider('aliyun-oss')).toBeInstanceOf(AliyunOssProvider)
    expect(await loadProvider('tencent-cos')).toBeInstanceOf(TencentCosProvider)
    expect(await loadProvider('huawei-obs')).toBeInstanceOf(S3Provider)
    expect(await loadProvider('kingsoft-ks3')).toBeInstanceOf(S3Provider)
    expect(await loadProvider('upyun-uss')).toBeInstanceOf(S3Provider)
    expect(await loadProvider('aws-s3')).toBeInstanceOf(S3Provider)
    expect(await loadProvider('s3-compatible')).toBeInstanceOf(S3Provider)
  })

  it('rejects an unknown provider id', async () => {
    await expect(loadProvider('unknown' as StorageProvider)).rejects.toThrow(
      '不支持的服务商: unknown'
    )
  })
})
