import COS from 'cos-nodejs-sdk-v5'
import { createReadStream, createWriteStream } from 'fs'
import type { Stats } from 'fs'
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
import { parseCosBucketAcl } from './bucket-access'
import {
  MULTIPART_PART_SIZE_BYTES,
  MULTIPART_THRESHOLD_BYTES,
  bytesBeforePart,
  countParts,
  isCheckpointStale,
  partByteRange,
  rejectOnAbort,
  resolvePartSize,
  throwIfAborted
} from './multipart'
import { mapError } from './provider-errors'

interface CosErrorLike {
  code?: string
  message?: string
  statusCode?: number
  error?: string
}

function describeCosError(error: unknown): Error {
  if (error instanceof Error) return error
  const cosError = error as CosErrorLike | undefined
  const message = [cosError?.code, cosError?.message, cosError?.error, cosError?.statusCode]
    .filter(Boolean)
    .join(' ')
  return new Error(message || 'COS 请求失败')
}

/** uploadId 被服务端回收或分片列表损坏时，允许重新发起一次分片上传。 */
function isRestartableCosError(error: unknown): boolean {
  const code = (error as CosErrorLike | undefined)?.code
  return code === 'NoSuchUpload' || code === 'InvalidPart' || code === 'InvalidPartOrder'
}

const COS_CLIENT_OPTIONS = {
  ConfCwd: join(tmpdir(), 'oss-assistant-cos'),
  Protocol: 'https:' as const,
  ChunkRetryTimes: 1
}

export class TencentCosProvider implements StorageProvider {
  private readonly bucketRegionCache = new Map<string, string>()

  private createClient(credentials: ProviderCredentials): COS {
    return new COS({
      ...COS_CLIENT_OPTIONS,
      SecretId: credentials.accessKeyId,
      SecretKey: credentials.secretKey
    })
  }

  private cacheKey(credentials: ProviderCredentials, bucket: string): string {
    return `${credentials.accessKeyId}:${credentials.region ?? ''}:${bucket}`
  }

  private rememberRegion(credentials: ProviderCredentials, bucket: string, region: string): string {
    this.bucketRegionCache.set(this.cacheKey(credentials, bucket), region)
    return region
  }

  private regionFor(credentials: ProviderCredentials, bucket: string): string {
    return (
      this.bucketRegionCache.get(this.cacheKey(credentials, bucket)) ||
      credentials.region ||
      'ap-guangzhou'
    )
  }

  private objectParams(
    credentials: ProviderCredentials,
    bucket: string
  ): { Bucket: string; Region: string } {
    return { Bucket: bucket, Region: this.regionFor(credentials, bucket) }
  }

  async testConnection(credentials: ProviderCredentials): Promise<void> {
    try {
      const client = this.createClient(credentials)
      await client.getService({})
    } catch (error) {
      throw mapError(describeCosError(error))
    }
  }

  async listBuckets(credentials: ProviderCredentials): Promise<BucketInfo[]> {
    try {
      const client = this.createClient(credentials)
      const result = await client.getService({})
      return Promise.all(
        (result.Buckets || []).map(async (bucket) => {
          const region = this.rememberRegion(credentials, bucket.Name, bucket.Location)
          let permission: BucketInfo['permission'] = 'unknown'
          try {
            const acl = await client.getBucketAcl({ Bucket: bucket.Name, Region: region })
            permission = parseCosBucketAcl(acl.ACL)
          } catch {
            // ACL 不可读时仍允许浏览，权限保持 unknown。
          }

          return {
            name: bucket.Name,
            region,
            createdAt: bucket.CreationDate,
            permission
          }
        })
      )
    } catch (error) {
      throw mapError(describeCosError(error))
    }
  }

  async listObjects(
    credentials: ProviderCredentials,
    bucket: string,
    prefix = '',
    marker?: string
  ): Promise<ListObjectsResult> {
    try {
      const client = this.createClient(credentials)
      const result = await client.getBucket({
        ...this.objectParams(credentials, bucket),
        Prefix: prefix,
        Delimiter: '/',
        MaxKeys: 1000,
        Marker: marker
      })

      const dirObjects: StorageObject[] = (result.CommonPrefixes || []).map((item) => ({
        key: item.Prefix,
        name: item.Prefix.replace(prefix, '').replace(/\/$/, ''),
        prefix,
        size: 0,
        isDirectory: true
      }))

      const fileObjects: StorageObject[] = (result.Contents || [])
        .filter((item) => item.Key !== prefix)
        .map((item) => ({
          key: item.Key,
          name: item.Key.replace(prefix, ''),
          prefix,
          size: Number(item.Size) || 0,
          lastModified: item.LastModified,
          etag: item.ETag,
          storageClass: item.StorageClass,
          isDirectory: false
        }))

      return {
        objects: [...dirObjects, ...fileObjects],
        prefix,
        hasMore: result.IsTruncated === 'true',
        nextMarker: result.NextMarker
      }
    } catch (error) {
      throw mapError(describeCosError(error))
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

      if (total > MULTIPART_THRESHOLD_BYTES) {
        await this.uploadMultipart(credentials, bucket, key, localPath, {
          ...options,
          total,
          startTime,
          fileSize: fileStat.size,
          fileMtimeMs: fileStat.mtimeMs
        })
      } else {
        await this.uploadSingle(credentials, bucket, key, localPath, {
          ...options,
          total,
          startTime
        })
      }
    } catch (error) {
      throw mapError(describeCosError(error))
    }
  }

  private async uploadSingle(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    localPath: string,
    options: UploadOptions & { total: number; startTime: number }
  ): Promise<void> {
    const client = this.createClient(credentials)
    const stream = createReadStream(localPath)
    let transferred = 0

    const onData = (chunk: string | Buffer): void => {
      transferred += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk)
      options.onProgress?.(calcProgress(transferred, options.total, options.startTime))
    }
    const abortStream = (): void => {
      stream.destroy()
    }

    stream.on('data', onData)
    options.signal?.addEventListener('abort', abortStream, { once: true })

    try {
      await rejectOnAbort(
        client.putObject({
          ...this.objectParams(credentials, bucket),
          Key: key,
          Body: stream,
          ContentLength: options.total
        }),
        options.signal,
        '上传已取消'
      )
      options.onProgress?.(calcProgress(options.total, options.total, options.startTime))
    } finally {
      options.signal?.removeEventListener('abort', abortStream)
      stream.destroy()
    }
  }

  /**
   * 大文件分片上传。
   *
   * 每片独立请求，成功后把 uploadId + ETag 通过 onCheckpoint 交给任务层；重试
   * 时跳过已完成分片。取消时销毁当前分片流并 AbortMultipartUpload 清理。
   */
  private async uploadMultipart(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    localPath: string,
    options: UploadOptions & {
      total: number
      startTime: number
      fileSize: number
      fileMtimeMs: number
      allowRestart?: boolean
    }
  ): Promise<void> {
    const previous =
      options.checkpoint &&
      !isCheckpointStale(options.checkpoint, {
        size: options.fileSize,
        mtimeMs: options.fileMtimeMs
      } as Stats)
        ? options.checkpoint
        : undefined

    if (options.checkpoint && !previous?.uploadId) {
      await this.abortUploadQuietly(credentials, bucket, key, options.checkpoint.uploadId)
    }

    const partSize = previous?.partSize ?? resolvePartSize(options.total, MULTIPART_PART_SIZE_BYTES)
    const totalParts = countParts(options.total, partSize)
    let uploadId = previous?.uploadId
    const completed = new Map<number, string>()
    if (uploadId) {
      for (const part of previous?.parts ?? []) {
        if (part.partNumber <= totalParts) completed.set(part.partNumber, part.etag)
      }
    }

    const emitCheckpoint = (): void => {
      if (!uploadId) return
      options.onCheckpoint?.({
        partSize,
        uploadId,
        parts: [...completed.entries()]
          .map(([partNumber, etag]) => ({ partNumber, etag }))
          .sort((a, b) => a.partNumber - b.partNumber),
        fileSize: options.fileSize,
        fileMtimeMs: options.fileMtimeMs
      })
    }

    const uploadedBytes = (): number => {
      let bytes = 0
      for (const partNumber of completed.keys()) {
        bytes += partByteRange(options.total, partSize, partNumber).size
      }
      return bytes
    }

    const client = this.createClient(credentials)
    const params = this.objectParams(credentials, bucket)

    try {
      if (!uploadId) {
        const initialized = await rejectOnAbort(
          client.multipartInit({ ...params, Key: key }),
          options.signal,
          '上传已取消'
        )
        uploadId = initialized.UploadId
        if (!uploadId) throw new Error('创建分片上传失败')
        emitCheckpoint()
      }

      if (completed.size > 0) {
        options.onProgress?.(calcProgress(uploadedBytes(), options.total, options.startTime))
      }

      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        throwIfAborted(options.signal, '上传已取消')
        if (completed.has(partNumber)) continue

        const range = partByteRange(options.total, partSize, partNumber)
        const base = bytesBeforePart(options.total, partSize, partNumber)
        const stream = createReadStream(localPath, { start: range.start, end: range.end - 1 })
        let transferred = base

        const onData = (chunk: string | Buffer): void => {
          transferred += Buffer.isBuffer(chunk) ? chunk.length : Buffer.byteLength(chunk)
          options.onProgress?.(
            calcProgress(Math.min(transferred, options.total), options.total, options.startTime)
          )
        }
        const abortStream = (): void => {
          stream.destroy()
        }

        stream.on('data', onData)
        options.signal?.addEventListener('abort', abortStream, { once: true })

        try {
          const uploaded = await rejectOnAbort(
            client.multipartUpload({
              ...params,
              Key: key,
              UploadId: uploadId,
              PartNumber: partNumber,
              Body: stream,
              ContentLength: range.size
            }),
            options.signal,
            '上传已取消'
          )
          if (!uploaded.ETag) throw new Error(`分片 ${partNumber} 缺少 ETag`)
          completed.set(partNumber, uploaded.ETag)
          emitCheckpoint()
          options.onProgress?.(calcProgress(base + range.size, options.total, options.startTime))
        } finally {
          options.signal?.removeEventListener('abort', abortStream)
          stream.destroy()
        }
      }

      const parts = [...completed.entries()]
        .map(([PartNumber, ETag]) => ({ PartNumber, ETag }))
        .sort((a, b) => a.PartNumber - b.PartNumber)

      await rejectOnAbort(
        client.multipartComplete({ ...params, Key: key, UploadId: uploadId, Parts: parts }),
        options.signal,
        '上传已取消'
      )
      options.onProgress?.(calcProgress(options.total, options.total, options.startTime))
    } catch (error) {
      if (uploadId && options.signal?.aborted) {
        await this.abortUploadQuietly(credentials, bucket, key, uploadId)
      } else if (uploadId && options.allowRestart !== false && isRestartableCosError(error)) {
        await this.abortUploadQuietly(credentials, bucket, key, uploadId)
        await this.uploadMultipart(credentials, bucket, key, localPath, {
          ...options,
          checkpoint: undefined,
          allowRestart: false
        })
        return
      }
      throw error
    }
  }

  private async abortUploadQuietly(
    credentials: ProviderCredentials,
    bucket: string,
    key: string,
    uploadId: string | undefined
  ): Promise<void> {
    if (!uploadId) return
    try {
      const client = this.createClient(credentials)
      await client.multipartAbort({
        ...this.objectParams(credentials, bucket),
        Key: key,
        UploadId: uploadId
      })
    } catch {
      // 清理失败不影响任务结果，未完成分片会由服务端过期回收。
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
      const client = this.createClient(credentials)
      const url = client.getObjectUrl({
        ...this.objectParams(credentials, bucket),
        Key: key,
        Sign: true,
        Expires: 3600
      })

      const response = await fetch(url, { signal: options.signal })
      if (!response.ok) throw new Error(`下载失败: ${response.statusText}`)

      const total = Number(response.headers.get('content-length') || 0)
      const startTime = Date.now()
      let transferred = 0

      const writer = createWriteStream(localPath)
      const reader = response.body?.getReader()
      if (!reader) throw new Error('无法读取响应流')

      try {
        while (true) {
          if (options.signal?.aborted) throw new Error('下载已取消')
          const { done, value } = await reader.read()
          if (done) break
          transferred += value.length
          writer.write(Buffer.from(value))
          options.onProgress?.(calcProgress(transferred, total || transferred, startTime))
        }
      } finally {
        await new Promise<void>((resolve, reject) => {
          writer.once('error', reject)
          writer.end(resolve)
        })
      }
    } catch (error) {
      throw mapError(describeCosError(error))
    }
  }

  async deleteObjects(
    credentials: ProviderCredentials,
    bucket: string,
    keys: string[]
  ): Promise<{ succeeded: string[]; failed: { key: string; error: string }[] }> {
    const succeeded: string[] = []
    const failed: { key: string; error: string }[] = []
    const client = this.createClient(credentials)

    for (let offset = 0; offset < keys.length; offset += 1000) {
      const batch = keys.slice(offset, offset + 1000)
      try {
        const result = await client.deleteMultipleObject({
          ...this.objectParams(credentials, bucket),
          Objects: batch.map((Key) => ({ Key }))
        })
        const deleted = new Set((result.Deleted || []).map((item) => item.Key))
        const errors = new Map(
          (result.Error || []).map((item) => [item.Key, item.Message || item.Code || '删除失败'])
        )
        for (const key of batch) {
          if (deleted.has(key)) {
            succeeded.push(key)
          } else {
            failed.push({ key, error: errors.get(key) ?? '删除失败' })
          }
        }
      } catch (error) {
        const message = describeCosError(error).message
        for (const key of batch) failed.push({ key, error: message })
      }
    }

    return { succeeded, failed }
  }
}
