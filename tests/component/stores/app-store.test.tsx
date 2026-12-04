import { beforeEach, describe, expect, it } from 'vitest'
import { useAppStore } from '@/stores/app-store'

describe('app store', () => {
  beforeEach(() => {
    useAppStore.setState({
      selectedAccountId: null,
      selectedBucket: null,
      currentPrefix: '',
      selectedKeys: new Set<string>(),
      transferCenterOpen: false,
      settingsOpen: false,
      helpOpen: false,
      accountDialogOpen: false,
      editingAccountId: null
    })
  })

  it('starts with no selection or open dialogs', () => {
    const state = useAppStore.getState()

    expect(state.selectedAccountId).toBeNull()
    expect(state.selectedBucket).toBeNull()
    expect(state.currentPrefix).toBe('')
    expect(state.selectedKeys.size).toBe(0)
    expect(state.transferCenterOpen).toBe(false)
    expect(state.settingsOpen).toBe(false)
    expect(state.helpOpen).toBe(false)
    expect(state.accountDialogOpen).toBe(false)
    expect(state.editingAccountId).toBeNull()
  })

  it('resets bucket, prefix and selection when the account changes', () => {
    useAppStore.setState({
      selectedAccountId: 'old',
      selectedBucket: 'assets',
      currentPrefix: 'docs/',
      selectedKeys: new Set(['a.txt'])
    })

    useAppStore.getState().setSelectedAccountId('acc-1')

    expect(useAppStore.getState()).toMatchObject({
      selectedAccountId: 'acc-1',
      selectedBucket: null,
      currentPrefix: '',
      selectedKeys: expect.any(Set)
    })
    expect(useAppStore.getState().selectedKeys.size).toBe(0)
  })

  it('resets prefix and selection when the bucket changes', () => {
    useAppStore.setState({
      selectedBucket: 'old',
      currentPrefix: 'docs/',
      selectedKeys: new Set(['a.txt'])
    })

    useAppStore.getState().setSelectedBucket('assets')

    const state = useAppStore.getState()
    expect(state.selectedBucket).toBe('assets')
    expect(state.currentPrefix).toBe('')
    expect(state.selectedKeys.size).toBe(0)
  })

  it('resets selection when navigating to another prefix', () => {
    useAppStore.setState({ currentPrefix: '', selectedKeys: new Set(['a.txt']) })

    useAppStore.getState().setCurrentPrefix('docs/')

    expect(useAppStore.getState().currentPrefix).toBe('docs/')
    expect(useAppStore.getState().selectedKeys.size).toBe(0)
  })

  it('toggles and clears selected keys without mutating the previous set', () => {
    const initial = new Set(['a.txt'])
    useAppStore.getState().setSelectedKeys(initial)

    useAppStore.getState().toggleKey('b.txt')
    expect(useAppStore.getState().selectedKeys).toEqual(new Set(['a.txt', 'b.txt']))
    expect(initial).toEqual(new Set(['a.txt']))

    useAppStore.getState().toggleKey('a.txt')
    expect(useAppStore.getState().selectedKeys).toEqual(new Set(['b.txt']))

    useAppStore.getState().clearSelection()
    expect(useAppStore.getState().selectedKeys.size).toBe(0)
  })

  it('toggles the transfer center and opens settings/help', () => {
    useAppStore.getState().toggleTransferCenter()
    expect(useAppStore.getState().transferCenterOpen).toBe(true)

    useAppStore.getState().setTransferCenterOpen(false)
    expect(useAppStore.getState().transferCenterOpen).toBe(false)

    useAppStore.getState().setSettingsOpen(true)
    useAppStore.getState().setHelpOpen(true)
    expect(useAppStore.getState().settingsOpen).toBe(true)
    expect(useAppStore.getState().helpOpen).toBe(true)
  })

  it('tracks the editing account when opening the account dialog', () => {
    useAppStore.getState().setAccountDialogOpen(true, 'acc-1')
    expect(useAppStore.getState().accountDialogOpen).toBe(true)
    expect(useAppStore.getState().editingAccountId).toBe('acc-1')

    useAppStore.getState().setAccountDialogOpen(false)
    expect(useAppStore.getState().accountDialogOpen).toBe(false)
    expect(useAppStore.getState().editingAccountId).toBeNull()
  })
})
