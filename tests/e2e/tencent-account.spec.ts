import { test, expect } from '@playwright/test'
import { testId } from './helpers/locators'
import { closeApp, launchApp } from './helpers/launch'

test.describe('腾讯云 COS 账户', () => {
  test.skip(process.env.E2E_MOCK_CLOUD !== '1', '账户表单需要 E2E_MOCK_CLOUD=1 才能通过连接测试')

  test('可选择腾讯云 COS 并保存账户', async () => {
    const { app, window, userDataDir } = await launchApp({ mockCloud: true })
    const accountName = `Tencent-${Date.now()}`

    try {
      await window.getByTestId(testId.addAccount).click()
      await expect(window.getByTestId(testId.accountForm)).toBeVisible()

      await window.locator('#name').fill(accountName)
      await window.locator('#provider').click()
      await window.getByRole('option', { name: /COS/ }).click()

      // 腾讯云只需要 SecretId/SecretKey 和区域，不需要 Bucket 域名或 Endpoint。
      await expect(window.locator('#bucketDomain')).toHaveCount(0)
      await expect(window.locator('#endpoint')).toHaveCount(0)
      await expect(window.locator('#region')).toContainText(/Guangzhou|广州/)

      await window.locator('#accessKeyId').fill('mock-ak')
      await window.locator('#secretKey').fill('mock-sk')
      await window.getByTestId(testId.testConnection).click()
      await expect(window.getByTestId(testId.connectionTestSuccess)).toBeVisible({
        timeout: 60_000
      })
      await window.getByTestId(testId.saveAccount).click()
      await expect(window.getByTestId(testId.accountForm)).not.toBeVisible()

      const account = await window.evaluate(async (name) => {
        const accounts = await window.api.listAccounts()
        return accounts.find((item) => item.name === name) ?? null
      }, accountName)

      expect(account).toMatchObject({
        name: accountName,
        provider: 'tencent-cos',
        region: 'ap-guangzhou'
      })
    } finally {
      await closeApp(app, userDataDir)
    }
  })
})
