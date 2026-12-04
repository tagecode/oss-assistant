import { describe, expect, it } from 'vitest'
import { PROVIDERS, PROVIDER_LIST, getProviderDescriptor } from '../../../src/shared/providers'
import { STORAGE_PROVIDER_IDS } from '../../../src/shared/types/storage'

describe('provider catalog', () => {
  it('describes every declared provider exactly once', () => {
    expect(PROVIDER_LIST).toHaveLength(STORAGE_PROVIDER_IDS.length)
    expect(PROVIDER_LIST.map((item) => item.id)).toEqual([...STORAGE_PROVIDER_IDS])
    for (const id of STORAGE_PROVIDER_IDS) {
      expect(getProviderDescriptor(id)).toBe(PROVIDERS[id])
    }
  })

  it('keeps each default region inside its provider region list', () => {
    for (const descriptor of PROVIDER_LIST) {
      expect(descriptor.regions.length).toBeGreaterThan(0)
      expect(descriptor.regions.some((r) => r.value === descriptor.defaultRegion)).toBe(true)
    }
  })

  it('exposes provider-specific fields through the descriptor', () => {
    expect(getProviderDescriptor('qiniu').bucketDomain).toEqual({
      visible: true,
      required: true
    })
    expect(getProviderDescriptor('tencent-cos').bucketDomain.visible).toBe(false)
    expect(getProviderDescriptor('tencent-cos').defaultRegion).toBe('ap-guangzhou')
    expect(getProviderDescriptor('aws-s3').endpoint.visible).toBe(false)
    expect(getProviderDescriptor('huawei-obs').s3EndpointPattern).toBe(
      'https://obs.{region}.myhuaweicloud.com'
    )
    expect(getProviderDescriptor('baidu-bos').defaultRegion).toBe('bj')
    expect(getProviderDescriptor('volcengine-tos').defaultRegion).toBe('cn-beijing')
    expect(getProviderDescriptor('huawei-obs').endpoint.visible).toBe(false)
    expect(getProviderDescriptor('baidu-bos').bucketDomain.visible).toBe(false)
    expect(getProviderDescriptor('volcengine-tos').pathStyleAccess.visible).toBe(false)
    expect(getProviderDescriptor('s3-compatible').endpoint).toEqual({
      visible: true,
      required: true
    })
    expect(getProviderDescriptor('s3-compatible').pathStyleAccess.visible).toBe(true)
  })
})
