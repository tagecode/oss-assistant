import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HelpDialog } from '@/components/diagnostics/help-dialog'
import { renderWithProviders } from '../test-utils'

describe('HelpDialog provider guide search', () => {
  it('filters provider guides by name', async () => {
    const user = userEvent.setup()
    renderWithProviders(<HelpDialog open onOpenChange={vi.fn()} />)

    await user.type(screen.getByTestId('provider-guide-search'), '腾讯')

    expect(screen.getByText('腾讯云 COS')).toBeInTheDocument()
    expect(screen.queryByText('AWS S3')).not.toBeInTheDocument()
  })
})
