import { describe, expect, it } from 'vitest'
import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../../src/shared/types/storage'
import { createProvider, createProviderRegistry } from '../../../src/main/providers/registry'
import { AliyunOssProvider } from '../../../src/main/providers/aliyun-oss-provider'
import { QiniuProvider } from '../../../src/main/providers/qiniu-provider'
import { S3Provider } from '../../../src/main/providers/s3-provider'
import { TencentCosProvider } from '../../../src/main/providers/tencent-cos-provider'

describe('provider registry', () => {
  it('creates one implementation for every declared provider id', () => {
    const registry = createProviderRegistry()

    expect(Object.keys(registry).sort()).toEqual([...STORAGE_PROVIDER_IDS].sort())
    expect(registry.qiniu).toBeInstanceOf(QiniuProvider)
    expect(registry['aliyun-oss']).toBeInstanceOf(AliyunOssProvider)
    expect(registry['tencent-cos']).toBeInstanceOf(TencentCosProvider)
    expect(registry['huawei-obs']).toBeInstanceOf(S3Provider)
    expect(registry['baidu-bos']).toBeInstanceOf(S3Provider)
    expect(registry['volcengine-tos']).toBeInstanceOf(S3Provider)
    expect(registry['kingsoft-ks3']).toBeInstanceOf(S3Provider)
    expect(registry['netease-nos']).toBeInstanceOf(S3Provider)
    expect(registry['upyun-uss']).toBeInstanceOf(S3Provider)
    expect(registry['ecloud-eos']).toBeInstanceOf(S3Provider)
    expect(registry['jdcloud-oss']).toBeInstanceOf(S3Provider)
    expect(registry['ucloud-us3']).toBeInstanceOf(S3Provider)
    expect(registry['aws-s3']).toBeInstanceOf(S3Provider)
    expect(registry['s3-compatible']).toBeInstanceOf(S3Provider)
  })

  it('creates a provider by id', () => {
    expect(createProvider('qiniu')).toBeInstanceOf(QiniuProvider)
    expect(createProvider('tencent-cos')).toBeInstanceOf(TencentCosProvider)
    expect(createProvider('huawei-obs')).toBeInstanceOf(S3Provider)
    expect(createProvider('kingsoft-ks3')).toBeInstanceOf(S3Provider)
    expect(createProvider('upyun-uss')).toBeInstanceOf(S3Provider)
    expect(createProvider('s3-compatible')).toBeInstanceOf(S3Provider)
  })

  it('rejects an unknown provider id', () => {
    expect(() => createProvider('unknown' as StorageProvider)).toThrow('不支持的服务商: unknown')
  })
})
