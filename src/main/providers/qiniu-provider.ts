import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3'
import * as qiniu from 'qiniu'
import { randomUUID } from 'crypto'
import { createReadStream, createWriteStream } from 'fs'
import { stat } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import type { BucketInfo, ListObjectsResult, StorageObject } from '../../shared/types/storage'
import {
  type ProviderCredentials,
  type StorageProvider,
  type TransferOptions,
  type UploadOptions,
  calcProgress
} from './base-provider'
import { parseQiniuBucketAccess } from './bucket-access'
import { mapError } from './provider-errors'
import {
  MULTIPART_THRESHOLD_BYTES,
  QINIU_PART_SIZE_BYTES,
  isCheckpointStale,
  rejectOnAbort,
  resolvePartSize,
  throwIfAborted
} from './multipart'

/** 七牛 SDK 暴露的断点记录器内部能力（类型定义里没有声明同步读写方法）。 */
interface QiniuResumeRecorder {
  getSync(key: string): { etags?: { partNumber: number }[]; uploadId?: string } | null
  setSync(key: string, value: unknown): void
  deleteSync(key: string): void
}

/**
 * 断点记录的存放目录。默认系统临时目录，应用启动时会切到用户数据目录：
 * 部分 Windows 机器的 Temp 目录权限异常，写入既可能失败也可能卡住很久，
 * 而断点记录只是加速续传的辅助数据，不能影响上传本身。
 */
let resumeBaseDirectory = join(tmpdir(), 'oss-assistant-qiniu-resume')

export function setQiniuResumeDirectory(directory: string): void {
  resumeBaseDirectory = directory
}

function createResumeRecorder(directory: string): QiniuResumeRecorder | null {
  let recorder: QiniuResumeRecorder
  try {
    recorder = qiniu.resume_up.createResumeRecorderSync(directory) as unknown as QiniuResumeRecorder
  } catch {
    return null
  }

  // 所有读写都包一层：磁盘异常时退化成「没有断点记录」，不能中断上传。
  return {
    getSync: (key) => {
      try {
        return recorder.getSync(key)
      } catch {
        return null
      }
    },
    setSync: (key, value) => {
      try {
        recorder.setSync(key, value)
      } catch {
        // 忽略：本次上传继续，只是失去断点续传能力。
      }
    },
    deleteSync: (key) => {
      try {
        recorder.deleteSync(key)
      } catch {
        // 忽略：残留记录会在下一次同 key 上传时被覆盖。
      }
    }
  }
}

const QINIU_S3_REGION: Record<string, string> = {
  z0: 'cn-east-1',
  z1: 'cn-north-1',
  z2: 'cn-south-1',
  na0: 'us-north-1',
  as0: 'ap-southeast-1'
}

export class QiniuProvider implements StorageProvider {
  private bucketRegions = new Map<string, string>()

  private getMac(credentials: ProviderCredentials): qiniu.auth.digest.Mac {
    return new qiniu.auth.digest.Mac(credentials.accessKeyId, credentials.secretKey)
  }

  private getConfig(credentials: ProviderCredentials, region?: string): qiniu.conf.Config {
    const config = new qiniu.conf.Config()
    const regionMap: Record<string, qiniu.conf.Zone> = {
      z0: qiniu.zone.Zone_z0,
      z1: qiniu.zone.Zone_z1,
      z2: qiniu.zone.Zone_z2,
      na0: qiniu.zone.Zone_na0,
      as0: qiniu.zone.Zone_as0
    }
    const effectiveRegion = region ?? credentials.region
    if (effectiveRegion && regionMap[effectiveRegion]) {
      config.zone = regionMap[effectiveRegion]
    }
    return config
  }

  async testConnection(credentials: ProviderCredentials): Promise<void> {
    try {
      await this.listBuckets(credentials)
    } catch (error) {
      throw mapError(error)
    }
  }

  async listBuckets(credentials: ProviderCredentials): Promise<BucketInfo[]> {
    try {
      const mac = this.getMac(credentials)
      const bucketManager = new qiniu.rs.BucketManager(mac, this.getConfig(credentials))
      const response = await bucketManager.listBucket()
      if (!response.ok()) {
        throw new Error(response.data?.error || '列出存储桶失败')
      }
      const buckets = response.data ?? []

      return Promise.all(
        buckets.map(async (name) => {
          let permission = parseQiniuBucketAccess(undefined)
          try {
            const info = await bucketManager.getBucketInfo(name)
            if (info.ok()) {
              permission = parseQiniuBucketAccess(info.data?.private)
              const bucketRegion = info.data?.region ?? info.data?.zone
              if (bucketRegion) {
                this.bucketRegions.set(this.bucketRegionKey(credentials, name), bucketRegion)
              }
            }
          } catch {
            // Keep unknown when bucket info is unavailable.
          }

          return { name, permission }
        })
      )
    } catch (error) {
      throw mapError(error)
    }
  }

  async listObjects(
    credentials: ProviderCredentials,
    bucket: string,
    prefix = '',
    marker?: string
  ): Promise<ListObjectsResult> {
    try {
      const mac = this.getMac(credentials)
      const bucketManager = new qiniu.rs.BucketManager(
        mac,
        await this.getBucketConfig(credentials, bucket)
      )
      const options = { prefix, limit: 1000, delimiter: '/', marker }
      const response = await bucketManager.listPrefix(bucket, options)

      if (!response.ok()) {
        throw new Error(response.data?.error || '列出对象失败')
      }

      const respBody = response.data
      const items = respBody.items ?? []
      const commonPrefixes = respBody.commonPrefixes ?? []

      const dirObjects: StorageObject[] = commonPrefixes.map((p) => {
        const name = p.replace(prefix, '').replace(/\/$/, '')
        return { key: p, name, prefix, size: 0, isDirectory: true }
      })

      const fileObjects: StorageObject[] = items.map((item) => ({
        key: item.key,
        name: item.key.replace(prefix, ''),
        prefix,
        size: item.fsize ?? 0,
        lastModified: new Date(item.putTime / 10000).toISOString(),
        contentType: item.mimeType,
        isDirectory: false
      }))

      return {
        objects: [...dirObjects, ...fileObjects],
        prefix,
        hasMore: !!respBody.marker,
        nextMarker: respBody.marker
      }
    } catch (error) {
      throw mapError(error)
    }
  }

  async uploadObject(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    localPath: string,
    options: UploadOptions = {}
  ): Promise<void> {
    try {
      throwIfAborted(options.signal)
      const fileStat = await stat(localPath)
      const total = fileStat.size
      const startTime = Date.now()

      const mac = this.getMac(credentials)
      const putPolicy = new qiniu.rs.PutPolicy({ scope: `${bucket}:${key}` })
      const uploadToken = putPolicy.uploadToken(mac)
      const config = await this.getBucketConfig(credentials, bucket)

      if (total > MULTIPART_THRESHOLD_BYTES) {
        await this.putMultipart(config, key, localPath, uploadToken, {
          ...options,
          total,
          startTime,
          fileSize: fileStat.size,
          fileMtimeMs: fileStat.mtimeMs
        })
      } else {
        await this.putSingle(config, key, localPath, uploadToken, {
          ...options,
          total,
          startTime
        })
      }
    } catch (error) {
      throw mapError(error)
    }
  }

  /** 小文件走表单上传：单请求更省往返，取消时销毁数据流让请求立即失败。 */
  private async putSingle(
    config: qiniu.conf.Config,
    key: string,
    localPath: string,
    uploadToken: string,
    options: UploadOptions & { total: number; startTime: number }
  ): Promise<void> {
    const formUploader = new qiniu.form_up.FormUploader(config)
    const putExtra = new qiniu.form_up.PutExtra()
    const readStream = createReadStream(localPath)
    let transferred = 0

    readStream.on('data', (chunk: string | Buffer) => {
      transferred += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk)
      options.onProgress?.(calcProgress(transferred, options.total, options.startTime))
    })

    try {
      const response = await rejectOnAbort(
        formUploader.putStream(uploadToken, key, readStream, putExtra),
        options.signal,
        '上传已取消'
      )
      if (!response.ok()) {
        throw new Error(response.data?.error || '上传失败')
      }
      options.onProgress?.(calcProgress(options.total, options.total, options.startTime))
    } catch (error) {
      readStream.destroy()
      throw error
    }
  }

  /**
   * 大文件走七牛分片上传 v2 + 断点记录器。
   *
   * SDK 会在每个分片成功后把 uploadId / etag 写入本地记录，重试时自动跳过已
   * 完成的分片；取消时销毁数据流并删除记录，避免留下无法续传的残片。
   */
  private async putMultipart(
    config: qiniu.conf.Config,
    key: string,
    localPath: string,
    uploadToken: string,
    options: UploadOptions & {
      total: number
      startTime: number
      fileSize: number
      fileMtimeMs: number
    }
  ): Promise<void> {
    const previous =
      options.checkpoint &&
      !isCheckpointStale(options.checkpoint, {
        size: options.fileSize,
        mtimeMs: options.fileMtimeMs
      } as import('fs').Stats)
        ? options.checkpoint
        : undefined

    const resumeDir = previous?.resumeDir ?? resumeBaseDirectory
    const resumeKey = previous?.resumeKey ?? randomUUID()
    const partSize = previous?.partSize ?? resolvePartSize(options.total, QINIU_PART_SIZE_BYTES)
    const recorder = createResumeRecorder(resumeDir)

    if (recorder && previous?.resumeKey && previous.resumeKey !== resumeKey) {
      recorder.deleteSync(previous.resumeKey)
    }

    const completedParts = recorder?.getSync(resumeKey)?.etags?.length ?? 0
    const resumedBytes = Math.min(completedParts * partSize, options.total)

    options.onCheckpoint?.({
      partSize,
      resumeDir,
      resumeKey,
      fileSize: options.fileSize,
      fileMtimeMs: options.fileMtimeMs
    })

    if (resumedBytes > 0) {
      options.onProgress?.(calcProgress(resumedBytes, options.total, options.startTime))
    }

    const putExtra = qiniu.resume_up.PutExtra.create(
      undefined,
      undefined,
      undefined,
      undefined,
      (uploadedBytes: number) => {
        options.onProgress?.(
          calcProgress(Math.min(uploadedBytes, options.total), options.total, options.startTime)
        )
      },
      partSize,
      'v2',
      undefined,
      recorder as unknown as qiniu.resume_up.ResumeRecorder,
      resumeKey
    )

    const uploader = new qiniu.resume_up.ResumeUploader(config)
    const readStream = createReadStream(localPath)

    try {
      const response = (await rejectOnAbort(
        uploader.putStreamV2(uploadToken, key, readStream, options.total, putExtra),
        options.signal,
        '上传已取消'
      )) as { ok?: () => boolean; data?: { error?: string } }

      if (typeof response.ok === 'function' && !response.ok()) {
        throw new Error(response.data?.error || '上传失败')
      }

      options.onProgress?.(calcProgress(options.total, options.total, options.startTime))
      recorder?.deleteSync(resumeKey)
    } catch (error) {
      readStream.destroy()
      if (options.signal?.aborted) {
        recorder?.deleteSync(resumeKey)
      }
      throw error
    }
  }

  private bucketRegionKey(credentials: ProviderCredentials, bucket: string): string {
    return `${credentials.accessKeyId}:${bucket}`
  }

  private async getBucketConfig(
    credentials: ProviderCredentials,
    bucket: string
  ): Promise<qiniu.conf.Config> {
    return this.getConfig(credentials, await this.resolveBucketRegion(credentials, bucket))
  }

  /**
   * 账户里选择的区域不一定等于 Bucket 的实际区域。七牛的 S3 兼容端点按
   * Bucket 区域路由，用错区域会返回 IncorrectRegion；优先读 Bucket 信息。
   */
  private async resolveBucketRegion(
    credentials: ProviderCredentials,
    bucket: string
  ): Promise<string> {
    const cached = this.bucketRegions.get(this.bucketRegionKey(credentials, bucket))
    if (cached) return cached

    try {
      const bucketManager = new qiniu.rs.BucketManager(
        this.getMac(credentials),
        this.getConfig(credentials)
      )
      const info = await bucketManager.getBucketInfo(bucket)
      const bucketRegion = info.ok() ? (info.data?.region ?? info.data?.zone) : undefined
      if (bucketRegion) {
        this.bucketRegions.set(this.bucketRegionKey(credentials, bucket), bucketRegion)
        return bucketRegion
      }
    } catch {
      // Fall back to the account region; the error will be mapped to a clear message.
    }

    return credentials.region ?? 'z0'
  }

  private getS3Region(credentials: ProviderCredentials, bucketRegion?: string): string {
    return QINIU_S3_REGION[bucketRegion ?? credentials.region ?? ''] ?? 'cn-east-1'
  }

  /**
   * 七牛的下载域名需要单独绑定；没有域名或域名未指向该空间时，原生下载会 404。
   * 七牛同时提供 S3 兼容端点，这里作为兜底，避免账户可用但无法下载。
   */
  private async downloadViaS3(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    localPath: string,
    options: TransferOptions
  ): Promise<void> {
    const region = this.getS3Region(
      credentials,
      await this.resolveBucketRegion(credentials, bucket)
    )
    const client = new S3Client({
      region,
      endpoint: `https://s3.${region}.qiniucs.com`,
      forcePathStyle: true,
      credentials: {
        accessKeyId: credentials.accessKeyId,
        secretAccessKey: credentials.secretKey
      }
    })
    const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    const total = response.ContentLength ?? 0
    const startTime = Date.now()
    let transferred = 0
    const writer = createWriteStream(localPath)

    try {
      const body = response.Body
      if (!body) throw new Error('无法读取响应流')
      for await (const chunk of body as AsyncIterable<Uint8Array>) {
        if (options.signal?.aborted) throw new Error('下载已取消')
        const buffer = Buffer.from(chunk)
        transferred += buffer.length
        await new Promise<void>((resolve, reject) => {
          writer.write(buffer, (error) => (error ? reject(error) : resolve()))
        })
        options.onProgress?.(calcProgress(transferred, total || transferred, startTime))
      }
      await new Promise<void>((resolve, reject) => {
        writer.end(() => resolve())
        writer.on('error', reject)
      })
    } catch (error) {
      writer.destroy()
      throw error
    }
  }

  async downloadObject(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    localPath: string,
    options: TransferOptions = {}
  ): Promise<void> {
    try {
      if (!credentials.bucketDomain) {
        await this.downloadViaS3(credentials, bucket, key, localPath, options)
        return
      }

      try {
        const mac = this.getMac(credentials)
        const bucketManager = new qiniu.rs.BucketManager(
          mac,
          await this.getBucketConfig(credentials, bucket)
        )
        const deadline = Math.floor(Date.now() / 1000) + 3600
        const privateUrl = bucketManager.privateDownloadUrl(credentials.bucketDomain, key, deadline)

        const response = await fetch(privateUrl, { signal: options.signal })
        if (!response.ok) throw new Error(`下载失败: ${response.statusText}`)

        const total = Number(response.headers.get('content-length') || 0)
        const startTime = Date.now()
        let transferred = 0

        const writer = createWriteStream(localPath)
        const reader = response.body?.getReader()
        if (!reader) throw new Error('无法读取响应流')

        while (true) {
          if (options.signal?.aborted) throw new Error('下载已取消')
          const { done, value } = await reader.read()
          if (done) break
          transferred += value.length
          writer.write(Buffer.from(value))
          options.onProgress?.(calcProgress(transferred, total || transferred, startTime))
        }

        await new Promise<void>((resolve, reject) => {
          writer.end(() => resolve())
          writer.on('error', reject)
        })
      } catch (error) {
        const mapped = mapError(error)
        if (mapped.code !== 'NOT_FOUND') throw error
        await this.downloadViaS3(credentials, bucket, key, localPath, options)
      }
    } catch (error) {
      throw mapError(error)
    }
  }

  async deleteObjects(
    credentials: ProviderCredentials,
    bucket: string,
    keys: string[]
  ): Promise<{ succeeded: string[]; failed: { key: string; error: string }[] }> {
    const succeeded: string[] = []
    const failed: { key: string; error: string }[] = []

    try {
      const mac = this.getMac(credentials)
      const bucketManager = new qiniu.rs.BucketManager(
        mac,
        await this.getBucketConfig(credentials, bucket)
      )
      const deleteOps = keys.map((key) => qiniu.rs.deleteOp(bucket, key))
      const response = await bucketManager.batch(deleteOps)

      if (!response.ok()) {
        throw new Error(response.data?.[0]?.data?.error || '批量删除失败')
      }

      const results = response.data ?? []
      results.forEach((result, i) => {
        if (result.code === 200) {
          succeeded.push(keys[i])
        } else {
          failed.push({ key: keys[i], error: result.data?.error || '删除失败' })
        }
      })
    } catch (error) {
      const err = mapError(error)
      keys.forEach((key) => failed.push({ key, error: err.message }))
    }

    return { succeeded, failed }
  }
}
