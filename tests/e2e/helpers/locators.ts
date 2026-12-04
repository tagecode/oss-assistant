import { expect, type Page } from '@playwright/test'

/** Language-agnostic selectors for E2E — use data-testid and stable form ids. */
export const testId = {
  emptyAccounts: 'empty-accounts',
  addAccount: 'add-account',
  accountForm: 'account-form-dialog',
  accountRow: 'account-row',
  accountMenu: 'account-menu',
  editAccount: 'edit-account',
  deleteAccount: 'delete-account',
  confirmDeleteAccount: 'confirm-delete-account',
  connectionTestSuccess: 'connection-test-success',
  testConnection: 'test-connection',
  saveAccount: 'save-account',
  openTransferCenter: 'open-transfer-center',
  transferCenter: 'transfer-center',
  transferTask: 'transfer-task',
  taskStatus: 'task-status',
  taskProgress: 'task-progress',
  cancelTransfer: 'cancel-transfer',
  retryTransfer: 'retry-transfer',
  transferStatusFilter: 'transfer-status-filter',
  toolbarRefresh: 'toolbar-refresh',
  toolbarDownload: 'toolbar-download',
  downloadConflictDialog: 'download-conflict-dialog',
  downloadConflictApplyOverwrite: 'download-conflict-apply-overwrite',
  downloadConflictConfirm: 'download-conflict-confirm',
  toolbarDelete: 'toolbar-delete',
  confirmDeleteObjects: 'confirm-delete-objects',
  objectPropertiesDialog: 'object-properties-dialog',
  viewProperties: 'view-properties',
  settingsDialog: 'settings-dialog',
  helpDialog: 'help-dialog',
  dialogClose: 'dialog-close',
  headerSettings: 'header-settings',
  headerHelp: 'header-help',
  windowTitlebar: 'window-titlebar',
  windowControls: 'window-controls',
  windowMinimize: 'window-minimize',
  windowMaximize: 'window-maximize',
  windowClose: 'window-close',
  settingsLogRetention: 'settings-log-retention',
  settingsAutoUpdate: 'settings-auto-update',
  settingsCheckUpdate: 'settings-check-update',
  settingsAllowInsecureCredentials: 'settings-allow-insecure-credentials',
  credentialWarning: 'credential-warning',
  updateBanner: 'update-banner',
  updateDownload: 'update-download',
  updateDismiss: 'update-dismiss',
  exportDiagnostics: 'export-diagnostics',
  providerPicker: 'provider-picker',
  providerOptionsPanel: 'provider-options-panel',
  providerSearch: 'provider-search'
} as const

export async function openTransferCenter(window: Page): Promise<void> {
  await window.keyboard.press('Escape')
  await window.getByTestId(testId.openTransferCenter).click({ force: true })
  await expect(window.getByTestId(testId.transferCenter)).toBeVisible()
}

export async function waitForTransferSuccess(window: Page, objectKey: string): Promise<void> {
  await openTransferCenter(window)
  const task = window
    .getByTestId(testId.transferTask)
    .filter({ has: window.getByText(objectKey, { exact: false }) })
    .first()
  await expect(task).toBeVisible({ timeout: 120_000 })
  await expect(task.getByTestId(testId.taskStatus)).toHaveAttribute('data-status', 'success', {
    timeout: 120_000
  })
  await window.keyboard.press('Escape')
}
