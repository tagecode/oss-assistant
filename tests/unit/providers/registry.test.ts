import { describe, expect, it } from 'vitest'
import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../../src/shared/types/storage'
import { createProvider, createProviderRegistry } from '../../../src/main/providers/registry'
import { AliyunOssProvider } from '../../../src/main/providers/aliyun-oss-provider'
import { QiniuProvider } from '../../../src/main/providers/qiniu-provider'
import { S3Provider } from '../../../src/main/providers/s3-provider'

describe('provider registry', () => {
  it('creates one implementation for every declared provider id', () => {
    const registry = createProviderRegistry()

    expect(Object.keys(registry).sort()).toEqual([...STORAGE_PROVIDER_IDS].sort())
    expect(registry.qiniu).toBeInstanceOf(QiniuProvider)
    expect(registry['aliyun-oss']).toBeInstanceOf(AliyunOssProvider)
    expect(registry['aws-s3']).toBeInstanceOf(S3Provider)
    expect(registry['s3-compatible']).toBeInstanceOf(S3Provider)
  })

  it('creates a provider by id', () => {
    expect(createProvider('qiniu')).toBeInstanceOf(QiniuProvider)
    expect(createProvider('s3-compatible')).toBeInstanceOf(S3Provider)
  })

  it('rejects an unknown provider id', () => {
    expect(() => createProvider('unknown' as StorageProvider)).toThrow('不支持的服务商: unknown')
  })
})
