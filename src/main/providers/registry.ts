import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../shared/types/storage'
import type { StorageProvider as ProviderImplementation } from './base-provider'
import { AliyunOssProvider } from './aliyun-oss-provider'
import { TencentCosProvider } from './tencent-cos-provider'
import { QiniuProvider } from './qiniu-provider'
import { S3Provider } from './s3-provider'

type ProviderFactory = () => ProviderImplementation

/**
 * 主进程内唯一的内置服务商注册表。UI 的元数据在 src/shared/providers.ts，
 * 这里只负责把 provider id 映射到具体实现，避免 StorageService 和
 * TransferService 各自维护一份容易漂移的 map。
 */
const PROVIDER_FACTORIES: Record<StorageProvider, ProviderFactory> = {
  qiniu: () => new QiniuProvider(),
  'aliyun-oss': () => new AliyunOssProvider(),
  'tencent-cos': () => new TencentCosProvider(),
  'huawei-obs': () => new S3Provider(),
  'baidu-bos': () => new S3Provider(),
  'volcengine-tos': () => new S3Provider(),
  'kingsoft-ks3': () => new S3Provider(),
  'netease-nos': () => new S3Provider(),
  'upyun-uss': () => new S3Provider(),
  'ecloud-eos': () => new S3Provider(),
  'jdcloud-oss': () => new S3Provider(),
  'ucloud-us3': () => new S3Provider(),
  'aws-s3': () => new S3Provider(),
  's3-compatible': () => new S3Provider()
}

export function createProvider(id: StorageProvider): ProviderImplementation {
  const factory = PROVIDER_FACTORIES[id]
  if (!factory) {
    throw new Error(`不支持的服务商: ${id}`)
  }
  return factory()
}

export function createProviderRegistry(): Record<StorageProvider, ProviderImplementation> {
  return Object.fromEntries(STORAGE_PROVIDER_IDS.map((id) => [id, createProvider(id)])) as Record<
    StorageProvider,
    ProviderImplementation
  >
}
