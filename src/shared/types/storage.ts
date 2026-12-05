export const STORAGE_PROVIDER_IDS = [
  'qiniu',
  'aliyun-oss',
  'tencent-cos',
  'huawei-obs',
  'baidu-bos',
  'volcengine-tos',
  'kingsoft-ks3',
  'netease-nos',
  'upyun-uss',
  'ecloud-eos',
  'jdcloud-oss',
  'ucloud-us3',
  'aws-s3',
  's3-compatible'
] as const

export type StorageProvider = (typeof STORAGE_PROVIDER_IDS)[number]

export type TransferType = 'upload' | 'download' | 'delete'
export type TransferStatus = 'queued' | 'running' | 'success' | 'failed' | 'cancelled'

export type ThemeMode = 'system' | 'light' | 'dark'
export type LanguageSetting = 'system' | 'zh' | 'en'
export type Language = 'zh' | 'en'

export interface AccountConfig {
  id: string
  name: string
  provider: StorageProvider
  encryptedAccessKeyRef: string
  encryptedSecretRef: string
  region?: string
  endpoint?: string
  bucketDomain?: string
  pathStyleAccess?: boolean
  createdAt: string
  updatedAt: string
  lastConnectedAt?: string
  lastConnectionStatus?: 'connected' | 'failed' | 'unknown'
}

export interface AccountInput {
  name: string
  provider: StorageProvider
  accessKeyId?: string
  secretKey?: string
  region?: string
  endpoint?: string
  bucketDomain?: string
  pathStyleAccess?: boolean
}

export interface AccountPublic extends Omit<
  AccountConfig,
  'encryptedSecretRef' | 'encryptedAccessKeyRef'
> {
  hasAccessKey: boolean
  hasSecret: boolean
}

export interface BucketInfo {
  name: string
  region?: string
  createdAt?: string
  permission?: 'public' | 'private' | 'unknown'
}

export interface StorageObject {
  key: string
  name: string
  prefix: string
  size: number
  lastModified?: string
  etag?: string
  storageClass?: string
  contentType?: string
  isDirectory: boolean
}

export interface ListObjectsResult {
  objects: StorageObject[]
  prefix: string
  hasMore: boolean
  nextMarker?: string
}

export interface TransferProgress {
  transferredBytes: number
  totalBytes: number
  speedBytesPerSecond: number
  estimatedRemainingSeconds: number
  progressPercent: number
}

export interface TransferTask {
  id: string
  /** Files created by one upload/download/delete action share a batch id. */
  batchId?: string
  type: TransferType
  status: TransferStatus
  accountId: string
  bucket: string
  objectKey: string
  localPath?: string
  totalBytes?: number
  transferredBytes?: number
  progressPercent?: number
  speedBytesPerSecond?: number
  estimatedRemainingSeconds?: number
  errorMessage?: string
  createdAt: string
  updatedAt: string
}

export interface DownloadItem {
  key: string
  localPath: string
}

export interface AppSettings {
  theme: ThemeMode
  language: LanguageSetting
  defaultDownloadPath: string
  lastDownloadPath?: string
  transferConcurrency: number
  logRetentionDays: number
  autoCheckUpdate: boolean
  /**
   * 缺少系统密钥环时，是否允许改用内存密钥保存凭证（仅 Linux 有意义）。
   *
   * 默认关闭：宁可让用户看到「系统加密能力不可用」的明确报错，也不静默把凭证
   * 降级成只剩混淆强度的保护。只有在设置页知情勾选后才会打开。
   */
  allowInsecureCredentialStorage: boolean
}

/** 凭据加密能力现状，供设置页决定是否展示降级开关。 */
export interface CredentialStorageStatus {
  /** 系统是否提供了可用的加密能力。Linux 上取决于是否存在 keyring。 */
  encryptionAvailable: boolean
  /** 用户是否已允许在缺少 keyring 时降级为内存密钥。 */
  fallbackEnabled: boolean
}

/**
 * 更新检查结果。未签名构建不下载也不安装更新，只把新版本号交给渲染进程，
 * 由用户手动前往 GitHub Release 下载。
 */
export type UpdateStatus =
  | { state: 'idle' | 'checking' | 'not-available'; currentVersion: string }
  | { state: 'available'; currentVersion: string; version: string }
  | { state: 'error' | 'unsupported'; currentVersion: string; message: string }

export interface DiagnosticInfo {
  appVersion: string
  electronVersion: string
  platform: string
  arch: string
  logs: string[]
}

export interface ProviderError {
  code: string
  message: string
  retryable: boolean
}
