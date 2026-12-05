import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../shared/types/storage'
import type { StorageProvider as ProviderImplementation } from './base-provider'

/** 每个服务商 id 对应的实现类型；同类实现（如全部 S3 兼容服务商）共用一份。 */
export type ProviderKind = 'qiniu' | 'aliyun-oss' | 'tencent-cos' | 's3'

export const PROVIDER_IMPLEMENTATIONS: Record<StorageProvider, ProviderKind> = {
  qiniu: 'qiniu',
  'aliyun-oss': 'aliyun-oss',
  'tencent-cos': 'tencent-cos',
  'huawei-obs': 's3',
  'baidu-bos': 's3',
  'volcengine-tos': 's3',
  'kingsoft-ks3': 's3',
  'netease-nos': 's3',
  'upyun-uss': 's3',
  'ecloud-eos': 's3',
  'jdcloud-oss': 's3',
  'ucloud-us3': 's3',
  'aws-s3': 's3',
  's3-compatible': 's3'
}

/**
 * 服务商 SDK 很重（七牛 / ali-oss / AWS SDK 加起来在冷启动时要 1 秒以上），
 * 所以 provider 模块只在第一次真正用到时才加载，主窗口不必等它们。
 */
const LOADERS: Record<ProviderKind, () => Promise<ProviderImplementation>> = {
  qiniu: async () => new (await import('./qiniu-provider')).QiniuProvider(),
  'aliyun-oss': async () => new (await import('./aliyun-oss-provider')).AliyunOssProvider(),
  'tencent-cos': async () => new (await import('./tencent-cos-provider')).TencentCosProvider(),
  s3: async () => new (await import('./s3-provider')).S3Provider()
}

export async function loadProvider(id: StorageProvider): Promise<ProviderImplementation> {
  const kind = PROVIDER_IMPLEMENTATIONS[id]
  if (!kind) {
    throw new Error(`不支持的服务商: ${id}`)
  }
  return LOADERS[kind]()
}

/**
 * 把「第一次调用时才创建实现」包成普通的 StorageProvider：调用方拿到的仍然是
 * 同一个接口，只是每个方法都会先等待实现加载完成。
 */
function lazyProvider(id: StorageProvider): ProviderImplementation {
  let pending: Promise<ProviderImplementation> | null = null
  const resolve = (): Promise<ProviderImplementation> => (pending ??= loadProvider(id))

  return {
    testConnection: (credentials) =>
      resolve().then((provider) => provider.testConnection(credentials)),
    listBuckets: (credentials) => resolve().then((provider) => provider.listBuckets(credentials)),
    listObjects: (credentials, bucket, prefix, marker) =>
      resolve().then((provider) => provider.listObjects(credentials, bucket, prefix, marker)),
    uploadObject: (credentials, bucket, key, localPath, options) =>
      resolve().then((provider) =>
        provider.uploadObject(credentials, bucket, key, localPath, options)
      ),
    downloadObject: (credentials, bucket, key, localPath, options) =>
      resolve().then((provider) =>
        provider.downloadObject(credentials, bucket, key, localPath, options)
      ),
    deleteObjects: (credentials, bucket, keys) =>
      resolve().then((provider) => provider.deleteObjects(credentials, bucket, keys))
  }
}

/**
 * 主进程内唯一的服务商注册表。返回的是懒加载外壳：构造注册表本身不加载任何
 * SDK，只有某个服务商第一次被调用时才会 import 对应的实现模块。
 */
export function createProviderRegistry(): Record<StorageProvider, ProviderImplementation> {
  return Object.fromEntries(STORAGE_PROVIDER_IDS.map((id) => [id, lazyProvider(id)])) as Record<
    StorageProvider,
    ProviderImplementation
  >
}
