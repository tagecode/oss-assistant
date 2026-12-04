import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const mocks = vi.hoisted(() => {
  const getService = vi.fn()
  const getBucketAcl = vi.fn()
  const getBucket = vi.fn()
  const putObject = vi.fn()
  const multipartInit = vi.fn()
  const multipartUpload = vi.fn()
  const multipartComplete = vi.fn()
  const multipartAbort = vi.fn()
  const getObjectUrl = vi.fn()
  const deleteMultipleObject = vi.fn()
  class MockCOS {
    getService = getService
    getBucketAcl = getBucketAcl
    getBucket = getBucket
    putObject = putObject
    multipartInit = multipartInit
    multipartUpload = multipartUpload
    multipartComplete = multipartComplete
    multipartAbort = multipartAbort
    getObjectUrl = getObjectUrl
    deleteMultipleObject = deleteMultipleObject
    constructor() {
      /* mock client */
    }
  }
  return {
    getService,
    getBucketAcl,
    getBucket,
    putObject,
    multipartInit,
    multipartUpload,
    multipartComplete,
    multipartAbort,
    getObjectUrl,
    deleteMultipleObject,
    MockCOS
  }
})

vi.mock('cos-nodejs-sdk-v5', () => ({ default: mocks.MockCOS }))

import { TencentCosProvider } from '../../../src/main/providers/tencent-cos-provider'

const credentials = {
  accessKeyId: 'SecretId',
  secretKey: 'SecretKey',
  region: 'ap-guangzhou'
}

function writeFile(name: string, size: number): string {
  const dir = mkdtempSync(join(tmpdir(), 'oss-assistant-cos-'))
  const filePath = join(dir, name)
  writeFileSync(filePath, Buffer.alloc(size, 8))
  return filePath
}

function resetMocks(): void {
  for (const value of Object.values(mocks)) {
    if (typeof value === 'function' && 'mockReset' in value) {
      ;(value as ReturnType<typeof vi.fn>).mockReset()
    }
  }
}

describe('TencentCosProvider', () => {
  beforeEach(() => {
    resetMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('lists buckets, caches bucket regions and reads ACLs', async () => {
    mocks.getService.mockResolvedValue({
      Buckets: [
        {
          Name: 'assets-1250000000',
          Location: 'ap-shanghai',
          CreationDate: '2026-01-15T08:00:00.000Z'
        }
      ]
    })
    mocks.getBucketAcl.mockResolvedValue({ ACL: 'public-read' })
    mocks.getBucket.mockResolvedValue({
      Contents: [],
      CommonPrefixes: [],
      IsTruncated: 'false'
    })

    const provider = new TencentCosProvider()
    const buckets = await provider.listBuckets(credentials)
    expect(buckets).toEqual([
      {
        name: 'assets-1250000000',
        region: 'ap-shanghai',
        createdAt: '2026-01-15T08:00:00.000Z',
        permission: 'public'
      }
    ])

    await provider.listObjects(credentials, 'assets-1250000000')
    expect(mocks.getBucket).toHaveBeenCalledWith(
      expect.objectContaining({ Bucket: 'assets-1250000000', Region: 'ap-shanghai' })
    )
  })

  it('lists folders and objects with pagination', async () => {
    mocks.getBucket.mockResolvedValue({
      Contents: [
        {
          Key: 'images/logo.png',
          Size: '2048',
          LastModified: '2026-06-01T00:00:00.000Z',
          ETag: '"abc"',
          StorageClass: 'STANDARD'
        }
      ],
      CommonPrefixes: [{ Prefix: 'images/' }],
      IsTruncated: 'true',
      NextMarker: 'next-page'
    })

    const provider = new TencentCosProvider()
    const result = await provider.listObjects(credentials, 'assets-1250000000', '', 'page-1')

    expect(result.objects).toHaveLength(2)
    expect(result.objects[0]).toMatchObject({ key: 'images/', isDirectory: true })
    expect(result.objects[1]).toMatchObject({
      key: 'images/logo.png',
      size: 2048,
      storageClass: 'STANDARD',
      isDirectory: false
    })
    expect(result.hasMore).toBe(true)
    expect(result.nextMarker).toBe('next-page')
    expect(mocks.getBucket).toHaveBeenCalledWith(
      expect.objectContaining({ Marker: 'page-1', Delimiter: '/', Prefix: '' })
    )
  })

  it('uploads small files with putObject', async () => {
    const filePath = writeFile('small.txt', 1024)
    mocks.putObject.mockResolvedValue({})
    const onProgress = vi.fn()

    const provider = new TencentCosProvider()
    await provider.uploadObject(credentials, 'assets-1250000000', 'small.txt', filePath, {
      onProgress
    })

    expect(mocks.putObject).toHaveBeenCalledTimes(1)
    expect(mocks.putObject).toHaveBeenCalledWith(
      expect.objectContaining({
        Bucket: 'assets-1250000000',
        Key: 'small.txt',
        ContentLength: 1024
      })
    )
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ progressPercent: 100 }))
  })

  it('uploads large files in parts and reports checkpoints', async () => {
    const filePath = writeFile('large.bin', 9 * 1024 * 1024)
    mocks.multipartInit.mockResolvedValue({ UploadId: 'upload-1' })
    mocks.multipartUpload
      .mockResolvedValueOnce({ ETag: 'etag-1' })
      .mockResolvedValueOnce({ ETag: 'etag-2' })
    mocks.multipartComplete.mockResolvedValue({})

    const checkpoints: Array<{ uploadId?: string; parts?: { partNumber: number }[] }> = []
    const onCheckpoint = vi.fn((checkpoint) => checkpoints.push(checkpoint))

    const provider = new TencentCosProvider()
    await provider.uploadObject(credentials, 'assets-1250000000', 'large.bin', filePath, {
      onCheckpoint
    })

    expect(mocks.multipartInit).toHaveBeenCalledTimes(1)
    expect(mocks.multipartUpload).toHaveBeenCalledTimes(2)
    expect(checkpoints[0]).toMatchObject({ uploadId: 'upload-1', parts: [] })
    expect(checkpoints.at(-1)?.parts?.map((part) => part.partNumber)).toEqual([1, 2])
    expect(mocks.multipartComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        UploadId: 'upload-1',
        Parts: [
          { PartNumber: 1, ETag: 'etag-1' },
          { PartNumber: 2, ETag: 'etag-2' }
        ]
      })
    )
  })

  it('resumes from a checkpoint without re-uploading completed parts', async () => {
    const filePath = writeFile('resume.bin', 9 * 1024 * 1024)
    mocks.multipartUpload.mockResolvedValue({ ETag: 'etag-2' })
    mocks.multipartComplete.mockResolvedValue({})

    const provider = new TencentCosProvider()
    await provider.uploadObject(credentials, 'assets-1250000000', 'resume.bin', filePath, {
      checkpoint: {
        partSize: 8 * 1024 * 1024,
        uploadId: 'upload-1',
        parts: [{ partNumber: 1, etag: 'etag-1' }],
        fileSize: 9 * 1024 * 1024,
        fileMtimeMs: statSync(filePath).mtimeMs
      }
    })

    expect(mocks.multipartInit).not.toHaveBeenCalled()
    expect(mocks.multipartUpload).toHaveBeenCalledTimes(1)
    expect(mocks.multipartComplete).toHaveBeenCalledWith(
      expect.objectContaining({
        Parts: [
          { PartNumber: 1, ETag: 'etag-1' },
          { PartNumber: 2, ETag: 'etag-2' }
        ]
      })
    )
  })

  it('aborts the multipart upload when cancelled', async () => {
    const filePath = writeFile('cancel.bin', 9 * 1024 * 1024)
    mocks.multipartInit.mockResolvedValue({ UploadId: 'upload-1' })
    mocks.multipartUpload.mockReturnValue(new Promise(() => undefined))
    mocks.multipartAbort.mockResolvedValue({})

    const controller = new AbortController()
    const provider = new TencentCosProvider()
    const upload = provider.uploadObject(credentials, 'assets-1250000000', 'cancel.bin', filePath, {
      signal: controller.signal
    })

    await vi.waitFor(() => expect(mocks.multipartUpload).toHaveBeenCalled())
    controller.abort()
    await expect(upload).rejects.toThrow('上传已取消')
    expect(mocks.multipartAbort).toHaveBeenCalledWith(
      expect.objectContaining({ UploadId: 'upload-1' })
    )
  })

  it('downloads a signed object URL', async () => {
    mocks.getObjectUrl.mockReturnValue('https://cos.example.com/object')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(Buffer.from('hello'), {
          status: 200,
          headers: { 'content-length': '5' }
        })
      )
    )
    const filePath = join(mkdtempSync(join(tmpdir(), 'oss-assistant-cos-')), 'download.txt')
    const onProgress = vi.fn()

    const provider = new TencentCosProvider()
    await provider.downloadObject(credentials, 'assets-1250000000', 'object', filePath, {
      onProgress
    })

    expect(readFileSync(filePath, 'utf8')).toBe('hello')
    expect(onProgress).toHaveBeenLastCalledWith(expect.objectContaining({ progressPercent: 100 }))
  })

  it('deletes objects in batches and reports failures', async () => {
    mocks.deleteMultipleObject.mockResolvedValue({
      Deleted: [{ Key: 'ok.txt' }],
      Error: [{ Key: 'missing.txt', Code: 'NoSuchKey', Message: 'not found' }]
    })

    const provider = new TencentCosProvider()
    const result = await provider.deleteObjects(credentials, 'assets-1250000000', [
      'ok.txt',
      'missing.txt'
    ])

    expect(result.succeeded).toEqual(['ok.txt'])
    expect(result.failed).toEqual([{ key: 'missing.txt', error: 'not found' }])
  })

  it('maps COS access errors to provider errors', async () => {
    mocks.getService.mockRejectedValue({
      code: 'AccessDenied',
      message: 'Access Denied',
      statusCode: 403
    })

    const provider = new TencentCosProvider()
    await expect(provider.listBuckets(credentials)).rejects.toMatchObject({
      code: 'AUTH_ERROR'
    })
  })
})
