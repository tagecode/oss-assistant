import { beforeEach, describe, expect, it, vi } from 'vitest'
import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import { buildReleasePageUrl, UpdateService } from '../../../src/main/services/update-service'
import type { SettingsService } from '../../../src/main/services/settings-service'
import type { DiagnosticService } from '../../../src/main/services/diagnostic-service'

vi.mock('electron-updater', () => ({
  autoUpdater: {
    autoDownload: true,
    autoInstallOnAppQuit: false,
    on: vi.fn(),
    checkForUpdates: vi.fn()
  }
}))

const packaged = app as unknown as { isPackaged: boolean }

function createService(autoCheckUpdate = true): {
  service: UpdateService
  diagnostic: { appendLog: ReturnType<typeof vi.fn> }
} {
  const diagnostic = { appendLog: vi.fn() }
  const settingsService = {
    get: vi.fn(() => ({ autoCheckUpdate }))
  }
  const service = new UpdateService(
    settingsService as unknown as SettingsService,
    diagnostic as unknown as DiagnosticService
  )
  return { service, diagnostic }
}

function registeredListeners(): Map<string, (payload?: unknown) => void> {
  return new Map(vi.mocked(autoUpdater.on).mock.calls.map(([event, listener]) => [event, listener]))
}

describe('UpdateService', () => {
  beforeEach(() => {
    packaged.isPackaged = false
    autoUpdater.autoDownload = true
    vi.mocked(autoUpdater.on).mockClear()
    vi.mocked(autoUpdater.checkForUpdates).mockReset()
    vi.mocked(autoUpdater.checkForUpdates).mockResolvedValue(undefined)
  })

  it('configures the updater only when a check actually happens', async () => {
    packaged.isPackaged = true
    const { service } = createService()

    // 构造时不能加载 electron-updater，否则冷启动会被它拖慢。
    expect(autoUpdater.autoDownload).toBe(true)

    await service.checkForUpdates()

    expect(autoUpdater.autoDownload).toBe(false)
    expect(autoUpdater.autoInstallOnAppQuit).toBe(false)
    expect([...registeredListeners().keys()]).toEqual([
      'error',
      'update-available',
      'update-not-available'
    ])
  })

  it('does not check on startup when the app is unpackaged', () => {
    const { service } = createService(true)

    service.checkOnStartup()

    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled()
  })

  it('does not check when automatic updates are disabled', () => {
    packaged.isPackaged = true
    const { service } = createService(false)

    service.checkOnStartup()

    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled()
  })

  it('checks on startup when packaged and enabled', async () => {
    packaged.isPackaged = true
    const { service } = createService(true)

    service.checkOnStartup()

    await vi.waitFor(() => {
      expect(autoUpdater.checkForUpdates).toHaveBeenCalledOnce()
    })
  })

  it('checks again when settings change and the app is packaged', async () => {
    packaged.isPackaged = true
    const { service } = createService(true)

    service.onSettingsChanged()

    await vi.waitFor(() => {
      expect(autoUpdater.checkForUpdates).toHaveBeenCalledOnce()
    })
  })

  it('publishes a checking then available status', async () => {
    packaged.isPackaged = true
    const { service } = createService(true)
    const statuses: string[] = []
    service.subscribe((status) => statuses.push(status.state))
    vi.mocked(autoUpdater.checkForUpdates).mockImplementation(async () => {
      registeredListeners().get('update-available')?.({ version: '1.2.3' })
    })

    await service.checkForUpdates()

    expect(statuses).toEqual(['checking', 'available'])
    expect(service.getStatus()).toMatchObject({ state: 'available', version: '1.2.3' })
  })

  it('falls back to not-available when no lifecycle event arrives', async () => {
    packaged.isPackaged = true
    const { service } = createService(true)

    const status = await service.checkForUpdates()

    expect(status.state).toBe('not-available')
  })

  it('builds the release page URL from the version', () => {
    expect(buildReleasePageUrl('1.2.3')).toBe(
      'https://github.com/tagecode/oss-assistant/releases/tag/v1.2.3'
    )
  })

  it('reports unsupported in development mode', async () => {
    const { service } = createService(true)

    const status = await service.checkForUpdates()

    expect(status.state).toBe('unsupported')
    expect(autoUpdater.checkForUpdates).not.toHaveBeenCalled()
  })

  it('publishes an error status when the check fails', async () => {
    packaged.isPackaged = true
    vi.mocked(autoUpdater.checkForUpdates).mockRejectedValue(new Error('network down'))
    const { service } = createService(true)

    const status = await service.checkForUpdates()

    expect(status).toMatchObject({ state: 'error', message: 'network down' })
  })

  it('logs updater lifecycle events', async () => {
    packaged.isPackaged = true
    const { service, diagnostic } = createService()
    await service.checkForUpdates()

    const listeners = registeredListeners()
    listeners.get('error')?.(new Error('offline'))
    listeners.get('update-available')?.({ version: '1.2.3' })
    listeners.get('update-not-available')?.()

    expect(diagnostic.appendLog).toHaveBeenCalledWith('update error: offline')
    expect(diagnostic.appendLog).toHaveBeenCalledWith('update available: 1.2.3')
    expect(diagnostic.appendLog).toHaveBeenCalledWith('update not available')
  })

  it('logs a failed update check instead of throwing', async () => {
    packaged.isPackaged = true
    vi.mocked(autoUpdater.checkForUpdates).mockRejectedValue(new Error('network down'))
    const { service, diagnostic } = createService(true)

    service.checkOnStartup()

    await vi.waitFor(() => {
      expect(diagnostic.appendLog).toHaveBeenCalledWith('update check failed: network down')
    })
  })
})
