import { describe, expect, it, vi, beforeEach } from 'vitest'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UpdateBanner } from '@/components/layout/update-banner'
import { renderWithProviders } from '../test-utils'
import type { UpdateStatus } from '../../../src/shared/types/storage'

describe('UpdateBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.api.getUpdateStatus = vi.fn().mockResolvedValue({
      state: 'available',
      currentVersion: '1.0.0',
      version: '1.2.3'
    })
    window.api.onUpdateStatus = vi.fn().mockReturnValue(() => {})
    window.api.openReleasePage = vi.fn().mockResolvedValue(undefined)
  })

  it('shows the new version and opens the release page', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UpdateBanner />)

    expect(await screen.findByTestId('update-banner')).toHaveTextContent('发现新版本 v1.2.3')

    await user.click(screen.getByTestId('update-download'))

    expect(window.api.openReleasePage).toHaveBeenCalledWith('1.2.3')
  })

  it('can be dismissed until another version is announced', async () => {
    const user = userEvent.setup()
    renderWithProviders(<UpdateBanner />)

    await screen.findByTestId('update-banner')
    await user.click(screen.getByTestId('update-dismiss'))

    await waitFor(() => {
      expect(screen.queryByTestId('update-banner')).not.toBeInTheDocument()
    })
  })

  it('renders when a later update event arrives', async () => {
    let listener: ((status: UpdateStatus) => void) | undefined
    window.api.getUpdateStatus = vi.fn().mockResolvedValue({
      state: 'idle',
      currentVersion: '1.0.0'
    })
    window.api.onUpdateStatus = vi.fn((callback) => {
      listener = callback
      return () => {}
    })

    renderWithProviders(<UpdateBanner />)
    act(() => {
      listener?.({ state: 'available', currentVersion: '1.0.0', version: '1.3.0' })
    })

    expect(await screen.findByTestId('update-banner')).toHaveTextContent('发现新版本 v1.3.0')
  })
})
