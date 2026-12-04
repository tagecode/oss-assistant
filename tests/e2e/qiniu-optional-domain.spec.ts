import { test, expect } from '@playwright/test'
import { testId } from './helpers/locators'
import { closeApp, launchApp } from './helpers/launch'

test.describe('七牛账户 Bucket 域名', () => {
  test.skip(process.env.E2E_MOCK_CLOUD !== '1', '账户表单需要 E2E_MOCK_CLOUD=1 才能通过连接测试')

  test('Bucket 域名可留空，填写时仍校验格式', async () => {
    const { app, window, userDataDir } = await launchApp({ mockCloud: true })
    const accountName = `Qiniu-optional-${Date.now()}`

    try {
      await window.getByTestId(testId.addAccount).click()
      await expect(window.getByTestId(testId.accountForm)).toBeVisible()

      await window.locator('#name').fill(accountName)
      await window.locator('#accessKeyId').fill('mock-ak')
      await window.locator('#secretKey').fill('mock-sk')
      await expect(window.locator('#bucketDomain')).toHaveValue('')
      await expect(window.getByText(/可选；未绑定下载域名/)).toBeVisible()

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
      expect(account).toMatchObject({ name: accountName, provider: 'qiniu' })
      expect(account?.bucketDomain).toBeUndefined()

      await window.getByTestId(testId.addAccount).click()
      await expect(window.getByTestId(testId.accountForm)).toBeVisible()
      await window.locator('#name').fill(`${accountName}-invalid`)
      await window.locator('#accessKeyId').fill('mock-ak')
      await window.locator('#secretKey').fill('mock-sk')
      await window.locator('#bucketDomain').fill('not-a-url')
      await window.getByTestId(testId.saveAccount).click()

      await expect(
        window.getByText('请输入有效的 Bucket 域名，例如 https://cdn.example.com')
      ).toBeVisible()
      await expect(window.getByTestId(testId.accountForm)).toBeVisible()
    } finally {
      await closeApp(app, userDataDir)
    }
  })
})
