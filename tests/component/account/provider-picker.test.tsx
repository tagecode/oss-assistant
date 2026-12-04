import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ProviderPicker } from '@/components/account/provider-picker'
import { renderWithProviders } from '../test-utils'

describe('ProviderPicker', () => {
  it('groups providers by category and selects a provider', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    renderWithProviders(<ProviderPicker value="qiniu" onChange={onChange} />)

    await user.click(screen.getByTestId('provider-picker'))

    expect(screen.getByText('国内云服务')).toBeInTheDocument()
    expect(screen.getByText('国际云服务')).toBeInTheDocument()
    expect(screen.getByText('通用 S3 兼容')).toBeInTheDocument()

    await user.click(screen.getByTestId('provider-option-tencent-cos'))
    expect(onChange).toHaveBeenCalledWith('tencent-cos')
  })

  it('filters providers by search term', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProviderPicker value="qiniu" onChange={vi.fn()} />)

    await user.click(screen.getByTestId('provider-picker'))
    await user.type(screen.getByTestId('provider-search'), '腾讯')

    expect(screen.getByTestId('provider-option-tencent-cos')).toBeInTheDocument()
    expect(screen.queryByTestId('provider-option-aws-s3')).not.toBeInTheDocument()
    expect(screen.queryByTestId('provider-option-qiniu')).not.toBeInTheDocument()
  })

  it('shows an empty state when nothing matches', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProviderPicker value="qiniu" onChange={vi.fn()} />)

    await user.click(screen.getByTestId('provider-picker'))
    await user.type(screen.getByTestId('provider-search'), '不存在的服务商')

    expect(screen.getByText('没有匹配的服务商')).toBeInTheDocument()
  })
})
