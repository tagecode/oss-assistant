import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { UploadTargetDialog } from '@/components/file-list/upload-target-dialog'
import { renderWithProviders } from '../test-utils'

function setup(overrides: { defaultPrefix?: string } = {}): {
  onConfirm: ReturnType<typeof vi.fn>
  onOpenChange: ReturnType<typeof vi.fn>
} {
  const onConfirm = vi.fn()
  const onOpenChange = vi.fn()

  renderWithProviders(
    <UploadTargetDialog
      open
      fileCount={3}
      defaultPrefix="photos/"
      onOpenChange={onOpenChange}
      onConfirm={onConfirm}
      {...overrides}
    />
  )

  return { onConfirm, onOpenChange }
}

describe('UploadTargetDialog', () => {
  it('prefills the current prefix and confirms it unchanged', async () => {
    const user = userEvent.setup()
    const { onConfirm } = setup()

    expect(screen.getByText('将上传 3 个文件，请确认远端目标路径。')).toBeInTheDocument()
    expect(screen.getByTestId('upload-target-prefix')).toHaveValue('photos/')
    expect(screen.getByTestId('upload-target-preview')).toHaveTextContent('上传到：photos/')

    await user.click(screen.getByTestId('confirm-upload-target'))

    expect(onConfirm).toHaveBeenCalledWith('photos/')
  })

  it('normalizes a custom destination path', async () => {
    const user = userEvent.setup()
    const { onConfirm } = setup()
    const input = screen.getByTestId('upload-target-prefix')

    await user.clear(input)
    await user.type(input, '/archive//2026')
    await user.click(screen.getByTestId('confirm-upload-target'))

    expect(onConfirm).toHaveBeenCalledWith('archive/2026/')
  })

  it('uploads to the bucket root when the path is left empty', async () => {
    const user = userEvent.setup()
    const { onConfirm } = setup({ defaultPrefix: '' })

    await user.click(screen.getByTestId('confirm-upload-target'))

    expect(onConfirm).toHaveBeenCalledWith('')
  })

  it('rejects traversal paths without confirming', async () => {
    const user = userEvent.setup()
    const { onConfirm } = setup()
    const input = screen.getByTestId('upload-target-prefix')

    await user.clear(input)
    await user.type(input, '../secrets')
    await user.click(screen.getByTestId('confirm-upload-target'))

    expect(onConfirm).not.toHaveBeenCalled()
    expect(screen.getByText('路径不能包含 . 或 .. 段，也不能包含控制字符。')).toBeInTheDocument()
  })
})
