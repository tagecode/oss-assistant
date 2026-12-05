import { _electron as electron } from '@playwright/test'
import type { ElectronApplication, Page } from '@playwright/test'
import fs from 'fs'
import os from 'os'
import path from 'path'

/**
 * 测试临时目录的根。默认用系统临时目录；少数 Windows 机器上系统 Temp 不可写
 * （主进程创建凭证目录会报 EPERM），此时用 E2E_TMP_DIR 指到仓库内的目录。
 */
export function e2eTempRoot(): string {
  const root = process.env.E2E_TMP_DIR ? path.resolve(process.env.E2E_TMP_DIR) : os.tmpdir()
  fs.mkdirSync(root, { recursive: true })
  return root
}

export async function launchApp(options?: {
  mockCloud?: boolean
  userDataDir?: string
  /** 新建 userDataDir 时是否预置凭证降级开关。凭证存储用例需要关掉它来走设置页路径。 */
  seedCredentialFallback?: boolean
  /** 追加给 Electron 主进程的环境变量，用于调整 Mock Provider 的时序。 */
  env?: Record<string, string>
}): Promise<{ app: ElectronApplication; window: Page; userDataDir: string }> {
  const userDataDir =
    options?.userDataDir ??
    path.join(e2eTempRoot(), `oss-e2e-${Date.now()}-${Math.random().toString(36).slice(2)}`)
  if (!options?.userDataDir) {
    fs.mkdirSync(userDataDir, { recursive: true })
    // 无头 Linux runner 没有系统 keyring，safeStorage 不可用，保存账户时凭证加密
    // 直接抛错，账户表单永远提交不了。这里走真实路径：把设置预置进 userData，
    // 主进程启动时读到它就会降级为内存密钥，与用户在设置页勾选完全同一条代码路径。
    // 有 keyring 的环境下这个开关是空操作，不会掩盖真实的加密行为。
    // 复用同一 userDataDir 重启的用例不预置，以免覆盖上一次运行持久化的设置。
    if (options?.seedCredentialFallback !== false) {
      fs.writeFileSync(
        path.join(userDataDir, 'settings.json'),
        JSON.stringify({ allowInsecureCredentialStorage: true }),
        'utf-8'
      )
    }
  }

  const mainArgs = [
    path.join(__dirname, '../../../out/main/index.js'),
    `--user-data-dir=${userDataDir}`
  ]
  if (options?.mockCloud) mainArgs.push('--e2e-mock-cloud')
  // 少数 Windows 机器无法初始化 Chromium 沙箱（0x80000003），本地跑真实云用例时
  // 需要用 E2E_ELECTRON_ARGS="--no-sandbox" 启动；CI 的 Linux runner 不需要。
  mainArgs.push(
    ...(process.env.E2E_ELECTRON_ARGS ?? '')
      .split(' ')
      .map((arg) => arg.trim())
      .filter(Boolean)
  )
  // 注意：不要试图用 `--password-store=basic` 解决凭证加密问题。Playwright 自己就会
  // appendSwitch 这个开关（见 playwright-core 的 electron loader），而 basic 后端恰恰是
  // isEncryptionAvailable() 返回 false 的原因。降级只能通过上面的设置项触发。

  const env: Record<string, string | undefined> = {
    ...process.env,
    NODE_ENV: 'production',
    ...(options?.mockCloud ? { E2E_MOCK_CLOUD: '1' } : {}),
    ...(options?.env ?? {})
  }
  // 某些终端/CI 包装器会预设 ELECTRON_RUN_AS_NODE=1。Electron 会以纯 Node 进程启动，
  // 主进程拿不到 app/BrowserWindow，表现为 Playwright "Process failed to launch"。
  // 这是启动器环境问题，不是应用问题，所以只在测试入口清掉。
  delete env.ELECTRON_RUN_AS_NODE
  // 真实云用例显式关掉 Mock：否则外层 shell 里残留的 E2E_MOCK_CLOUD=1 会悄悄把
  // 真实云流程切到内存 Mock Provider 上，测出来的绿是假的。
  if (!options?.mockCloud) delete env.E2E_MOCK_CLOUD

  const app = await electron.launch({
    args: mainArgs,
    env: env as Record<string, string>
  })

  const window = await app.firstWindow()
  await window.waitForLoadState('domcontentloaded')

  return { app, window, userDataDir }
}

export async function closeApp(app: ElectronApplication, userDataDir: string): Promise<void> {
  await app.close()
  fs.rmSync(userDataDir, { recursive: true, force: true })
}
