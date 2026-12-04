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
      required: false
    })
    expect(getProviderDescriptor('tencent-cos').bucketDomain.visible).toBe(false)
    expect(getProviderDescriptor('tencent-cos').defaultRegion).toBe('ap-guangzhou')
    expect(getProviderDescriptor('aws-s3').endpoint.visible).toBe(false)
    expect(getProviderDescriptor('huawei-obs').s3EndpointPattern).toBe(
      'https://obs.{region}.myhuaweicloud.com'
    )
    expect(getProviderDescriptor('baidu-bos').defaultRegion).toBe('bj')
    expect(getProviderDescriptor('volcengine-tos').defaultRegion).toBe('cn-beijing')
    expect(getProviderDescriptor('kingsoft-ks3').s3EndpointPattern).toBe(
      'https://ks3-{region}.ksyuncs.com'
    )
    expect(getProviderDescriptor('netease-nos').defaultRegion).toBe('eastchina1')
    expect(getProviderDescriptor('upyun-uss').s3Endpoint).toBe('https://s3.api.upyun.com')
    expect(getProviderDescriptor('upyun-uss').s3ForcePathStyle).toBe(true)
    expect(getProviderDescriptor('ecloud-eos').s3EndpointPattern).toBe(
      'https://eos-{region}.cmecloud.cn'
    )
    expect(getProviderDescriptor('kingsoft-ks3').endpoint.visible).toBe(false)
    expect(getProviderDescriptor('netease-nos').bucketDomain.visible).toBe(false)
    expect(getProviderDescriptor('upyun-uss').pathStyleAccess.visible).toBe(false)
    expect(getProviderDescriptor('ecloud-eos').pathStyleAccess.visible).toBe(false)
    expect(getProviderDescriptor('jdcloud-oss').s3EndpointPattern).toBe(
      'https://s3.{region}.jdcloud-oss.com'
    )
    expect(getProviderDescriptor('jdcloud-oss').s3ForcePathStyle).toBe(true)
    expect(getProviderDescriptor('ucloud-us3').defaultRegion).toBe('cn-bj')
    expect(getProviderDescriptor('ucloud-us3').s3EndpointPattern).toBe(
      'https://s3-{region}.ufileos.com'
    )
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
