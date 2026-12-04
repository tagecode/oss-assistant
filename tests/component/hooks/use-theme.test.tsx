import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTheme } from '@/hooks/use-theme'
import type { AppSettings } from '../../../../src/shared/types/storage'

const settings: AppSettings = {
  theme: 'system',
  language: 'zh',
  defaultDownloadPath: '/tmp/downloads',
  transferConcurrency: 3,
  logRetentionDays: 30,
  autoCheckUpdate: true,
  allowInsecureCredentialStorage: false
}

function createClient(): QueryClient {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } })
}

function createWrapper(
  client: QueryClient
): ({ children }: { children: ReactNode }) => ReactElement {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>
  }
}

interface MatchMediaMock {
  matches: boolean
  media: string
  onchange: null
  addEventListener: ReturnType<typeof vi.fn>
  removeEventListener: ReturnType<typeof vi.fn>
  addListener: ReturnType<typeof vi.fn>
  removeListener: ReturnType<typeof vi.fn>
  dispatchEvent: ReturnType<typeof vi.fn>
}

function mockMatchMedia(matches: boolean): MatchMediaMock {
  const mock: MatchMediaMock = {
    matches,
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn()
  }
  vi.spyOn(window, 'matchMedia').mockReturnValue(mock as unknown as MediaQueryList)
  return mock
}

describe('useTheme', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    document.documentElement.classList.remove('dark')
    vi.mocked(window.api.getSettings).mockResolvedValue(settings)
    vi.mocked(window.api.updateSettings).mockResolvedValue({ ...settings, theme: 'dark' })
    mockMatchMedia(false)
  })

  it('loads the stored theme and applies system preference', async () => {
    const { result } = renderHook(() => useTheme(), { wrapper: createWrapper(createClient()) })

    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.theme).toBe('system')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('applies a dark theme from settings', async () => {
    vi.mocked(window.api.getSettings).mockResolvedValue({ ...settings, theme: 'dark' })
    const { result } = renderHook(() => useTheme(), { wrapper: createWrapper(createClient()) })

    await waitFor(() => expect(result.current.theme).toBe('dark'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('removes the dark class for a light theme', async () => {
    document.documentElement.classList.add('dark')
    vi.mocked(window.api.getSettings).mockResolvedValue({ ...settings, theme: 'light' })
    const { result } = renderHook(() => useTheme(), { wrapper: createWrapper(createClient()) })

    await waitFor(() => expect(result.current.theme).toBe('light'))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('persists a theme change and applies it immediately', async () => {
    const { result } = renderHook(() => useTheme(), { wrapper: createWrapper(createClient()) })
    await waitFor(() => expect(result.current.theme).toBe('system'))

    act(() => result.current.setTheme('dark'))

    await waitFor(() => expect(window.api.updateSettings).toHaveBeenCalledWith({ theme: 'dark' }))
    await waitFor(() => expect(result.current.theme).toBe('dark'))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('follows system changes and removes the listener on unmount', async () => {
    const media = mockMatchMedia(false)
    const { unmount } = renderHook(() => useTheme(), { wrapper: createWrapper(createClient()) })
    await waitFor(() => expect(media.addEventListener).toHaveBeenCalledTimes(1))

    const listener = media.addEventListener.mock.calls[0]?.[1] as () => void
    media.matches = true
    act(() => listener())
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    unmount()
    expect(media.removeEventListener).toHaveBeenCalledWith('change', listener)
  })
})
