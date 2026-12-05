import { describe, expect, it } from 'vitest'
import { normalizePrefix } from '@/lib/object-prefix'

describe('normalizePrefix', () => {
  it('trims whitespace and appends a trailing slash', () => {
    expect(normalizePrefix('  photos/2026  ')).toBe('photos/2026/')
  })

  it('collapses duplicate slashes and strips leading separators', () => {
    expect(normalizePrefix('/photos//2026/')).toBe('photos/2026/')
  })

  it('treats backslashes as separators', () => {
    expect(normalizePrefix('photos\\2026')).toBe('photos/2026/')
  })

  it('returns an empty string for the bucket root', () => {
    expect(normalizePrefix('')).toBe('')
    expect(normalizePrefix('   ')).toBe('')
    expect(normalizePrefix('/')).toBe('')
  })

  it('rejects traversal segments', () => {
    expect(normalizePrefix('../etc')).toBeNull()
    expect(normalizePrefix('photos/../secrets')).toBeNull()
    expect(normalizePrefix('photos/./2026')).toBeNull()
  })

  it('rejects control characters', () => {
    expect(normalizePrefix('photos/\u0000name')).toBeNull()
    expect(normalizePrefix('photos/\nname')).toBeNull()
  })
})
