import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

globalThis.ResizeObserver = class ResizeObserver {
  observe(): void {
    /* jsdom polyfill */
  }
  unobserve(): void {
    /* jsdom polyfill */
  }
  disconnect(): void {
    /* jsdom polyfill */
  }
} as typeof ResizeObserver

// Radix UI 的 Select 依赖 Pointer Events 与 scrollIntoView，jsdom 默认没有实现。
if (typeof Element.prototype.hasPointerCapture !== 'function') {
  Element.prototype.hasPointerCapture = (): boolean => false
}
if (typeof Element.prototype.setPointerCapture !== 'function') {
  Element.prototype.setPointerCapture = (): void => {}
}
if (typeof Element.prototype.releasePointerCapture !== 'function') {
  Element.prototype.releasePointerCapture = (): void => {}
}
if (typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = (): void => {}
}

const defaultSettings = {
  theme: 'system' as const,
  language: 'zh' as const,
  defaultDownloadPath: '/tmp/downloads',
  transferConcurrency: 3,
  logRetentionDays: 30,
  autoCheckUpdate: true,
  allowInsecureCredentialStorage: false
}

Object.defineProperty(window, 'api', {
  configurable: true,
  value: {
    getSettings: vi.fn().mockResolvedValue(defaultSettings),
    updateSettings: vi.fn().mockResolvedValue(defaultSettings),
    getVersion: vi.fn().mockResolvedValue('1.0.0'),
    getPlatform: vi.fn().mockResolvedValue('win32'),
    getUpdateStatus: vi.fn().mockResolvedValue({ state: 'idle', currentVersion: '1.0.0' }),
    checkForUpdates: vi.fn().mockResolvedValue({ state: 'not-available', currentVersion: '1.0.0' }),
    onUpdateStatus: vi.fn().mockReturnValue(() => {}),
    openReleasePage: vi.fn().mockResolvedValue(undefined),
    getCredentialStorageStatus: vi
      .fn()
      .mockResolvedValue({ encryptionAvailable: true, fallbackEnabled: false }),
    pathsExist: vi.fn().mockResolvedValue([]),
    resolveDownloadPaths: vi.fn().mockResolvedValue([]),
    uniqueDownloadPath: vi.fn().mockResolvedValue('/tmp/downloads/file (1).txt'),
    createDownload: vi.fn().mockResolvedValue([]),
    createUpload: vi.fn().mockResolvedValue([]),
    selectFiles: vi.fn().mockResolvedValue([]),
    selectDirectory: vi.fn().mockResolvedValue('/tmp/downloads'),
    getPathForFile: vi.fn().mockReturnValue('/tmp/file.txt'),
    listAccounts: vi.fn().mockResolvedValue([]),
    createAccount: vi.fn().mockResolvedValue({}),
    updateAccount: vi.fn().mockResolvedValue({}),
    deleteAccount: vi.fn().mockResolvedValue(undefined),
    testConnection: vi.fn().mockResolvedValue(undefined),
    listBuckets: vi.fn().mockResolvedValue([]),
    listObjects: vi.fn().mockResolvedValue({ objects: [], hasMore: false }),
    listTransfers: vi.fn().mockResolvedValue([]),
    cancelTransfer: vi.fn().mockResolvedValue(undefined),
    retryTransfer: vi.fn().mockResolvedValue(undefined),
    clearCompletedTransfers: vi.fn().mockResolvedValue(undefined),
    onTransferUpdate: vi.fn().mockReturnValue(() => {})
  }
})

if (typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  })
}
