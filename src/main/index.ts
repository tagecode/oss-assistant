import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createMainWindow } from './window'
import { CredentialService } from './services/credential-service'
import { AccountService } from './services/account-service'
import { SettingsService } from './services/settings-service'
import { StorageService } from './services/storage-service'
import { TransferService } from './services/transfer-service'
import { DiagnosticService } from './services/diagnostic-service'
import { UpdateService } from './services/update-service'
import { E2eMockProvider, isE2eMockMode } from './providers/e2e-mock-provider'
import { createProviderRegistry } from './providers/registry'
import { STORAGE_PROVIDER_IDS } from '../shared/types/storage'
import { registerIpcHandlers } from './ipc/register-ipc'
import { setQiniuResumeDirectory } from './providers/qiniu-resume-directory'
import { join } from 'path'

let servicesInitialized = false
let updateService: UpdateService | null = null

function initServices(): void {
  if (servicesInitialized) return
  // 顺序有讲究：加密降级开关存在设置里，必须在 CredentialService 真正用到
  // safeStorage 之前应用，否则启动后第一次保存账户仍会失败。
  const settingsService = new SettingsService()
  const credentialService = new CredentialService()
  credentialService.setFallbackEnabled(settingsService.get().allowInsecureCredentialStorage)
  const accountService = new AccountService(credentialService)
  const diagnosticService = new DiagnosticService()
  const mockProvider = isE2eMockMode() ? new E2eMockProvider() : null
  const providers = mockProvider
    ? Object.fromEntries(STORAGE_PROVIDER_IDS.map((id) => [id, mockProvider]))
    : createProviderRegistry()
  const storageService = new StorageService(accountService, providers)
  const transferService = new TransferService(accountService, settingsService, providers)
  updateService = new UpdateService(settingsService, diagnosticService)

  diagnosticService.pruneLogs(settingsService.get().logRetentionDays)

  registerIpcHandlers(
    accountService,
    credentialService,
    settingsService,
    storageService,
    transferService,
    diagnosticService,
    updateService
  )
  servicesInitialized = true
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.oss-assistant.app')
  initServices()

  // 断点记录放在用户数据目录，系统临时目录在部分 Windows 机器上不可写。
  setQiniuResumeDirectory(join(app.getPath('userData'), 'qiniu-resume'))

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  createMainWindow()

  if (updateService) {
    updateService.subscribe((status) => {
      for (const window of BrowserWindow.getAllWindows()) {
        if (!window.isDestroyed()) {
          window.webContents.send('update:status', status)
        }
      }
    })
    updateService.checkOnStartup()
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
