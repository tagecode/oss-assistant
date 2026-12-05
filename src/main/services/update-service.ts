import { app } from 'electron'
import type { UpdateStatus } from '../../shared/types/storage'
import type { SettingsService } from './settings-service'
import type { DiagnosticService } from './diagnostic-service'

export { buildReleasePageUrl } from '../../shared/release-links'

type AutoUpdater = (typeof import('electron-updater'))['autoUpdater']

/**
 * electron-updater 在冷启动时要占几百毫秒，而只有「检查更新」才用得到它。
 * 这里按需加载：开发模式下 `checkForUpdates` 直接返回，根本不会加载这个模块。
 */
let updaterPromise: Promise<AutoUpdater> | null = null

function loadAutoUpdater(): Promise<AutoUpdater> {
  updaterPromise ??= import('electron-updater').then((module) => module.autoUpdater)
  return updaterPromise
}

export class UpdateService {
  private status: UpdateStatus
  private listeners = new Set<(status: UpdateStatus) => void>()
  private updater: AutoUpdater | null = null
  private loading: Promise<AutoUpdater> | null = null

  constructor(
    private settingsService: SettingsService,
    private diagnosticService: DiagnosticService
  ) {
    this.status = { state: 'idle', currentVersion: app.getVersion() }
  }

  getStatus(): UpdateStatus {
    return this.status
  }

  /**
   * 主进程把状态广播给渲染进程；返回取消订阅函数，便于测试和多窗口清理。
   */
  subscribe(listener: (status: UpdateStatus) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  checkOnStartup(): void {
    if (!app.isPackaged) return
    if (this.settingsService.get().autoCheckUpdate) {
      void this.checkForUpdates()
    }
  }

  onSettingsChanged(): void {
    if (!app.isPackaged) return
    if (this.settingsService.get().autoCheckUpdate) {
      void this.checkForUpdates()
    }
  }

  async checkForUpdates(): Promise<UpdateStatus> {
    if (!app.isPackaged) {
      this.publish({
        state: 'unsupported',
        currentVersion: app.getVersion(),
        message: '开发模式下不检查更新'
      })
      return this.status
    }

    this.publish({ state: 'checking', currentVersion: app.getVersion() })
    try {
      const updater = await this.ensureUpdater()
      const result = await updater.checkForUpdates()
      // 某些平台/版本不会派发 update-not-available；仅在确认没有可用更新时兜底，
      // 避免 update-available 事件异步到达前把横幅误关掉。
      if (!result && this.status.state === 'checking') {
        this.publish({ state: 'not-available', currentVersion: app.getVersion() })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.diagnosticService.appendLog(`update check failed: ${message}`)
      this.publish({
        state: 'error',
        currentVersion: app.getVersion(),
        message
      })
    }
    return this.status
  }

  private ensureUpdater(): Promise<AutoUpdater> {
    if (this.updater) return Promise.resolve(this.updater)
    this.loading ??= loadAutoUpdater().then((updater) => {
      // 未签名构建不做静默更新：只检查版本，由渲染进程提示用户手动下载。
      updater.autoDownload = false
      updater.autoInstallOnAppQuit = false

      updater.on('error', (error) => {
        this.diagnosticService.appendLog(`update error: ${error.message}`)
        this.publish({
          state: 'error',
          currentVersion: app.getVersion(),
          message: error.message
        })
      })
      updater.on('update-available', (info) => {
        this.diagnosticService.appendLog(`update available: ${info.version}`)
        this.publish({
          state: 'available',
          currentVersion: app.getVersion(),
          version: info.version
        })
      })
      updater.on('update-not-available', () => {
        this.diagnosticService.appendLog('update not available')
        this.publish({ state: 'not-available', currentVersion: app.getVersion() })
      })

      this.updater = updater
      return updater
    })
    return this.loading
  }

  private publish(status: UpdateStatus): void {
    this.status = status
    for (const listener of this.listeners) {
      listener(status)
    }
  }
}
