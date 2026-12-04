import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '../../shared/types/storage'
import type { SettingsService } from './settings-service'
import type { DiagnosticService } from './diagnostic-service'

const RELEASE_TAG_BASE_URL = 'https://github.com/tagecode/oss-assistant/releases/tag/v'

export function buildReleasePageUrl(version: string): string {
  return `${RELEASE_TAG_BASE_URL}${version}`
}

export class UpdateService {
  private status: UpdateStatus
  private listeners = new Set<(status: UpdateStatus) => void>()

  constructor(
    private settingsService: SettingsService,
    private diagnosticService: DiagnosticService
  ) {
    this.status = { state: 'idle', currentVersion: app.getVersion() }

    // 未签名构建不做静默更新：只检查版本，由渲染进程提示用户手动下载。
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false

    autoUpdater.on('error', (error) => {
      this.diagnosticService.appendLog(`update error: ${error.message}`)
      this.publish({
        state: 'error',
        currentVersion: app.getVersion(),
        message: error.message
      })
    })
    autoUpdater.on('update-available', (info) => {
      this.diagnosticService.appendLog(`update available: ${info.version}`)
      this.publish({
        state: 'available',
        currentVersion: app.getVersion(),
        version: info.version
      })
    })
    autoUpdater.on('update-not-available', () => {
      this.diagnosticService.appendLog('update not available')
      this.publish({ state: 'not-available', currentVersion: app.getVersion() })
    })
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
      const result = await autoUpdater.checkForUpdates()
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

  private publish(status: UpdateStatus): void {
    this.status = status
    for (const listener of this.listeners) {
      listener(status)
    }
  }
}
