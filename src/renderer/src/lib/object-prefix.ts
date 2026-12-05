const TRAVERSAL_SEGMENTS = new Set(['.', '..'])

function hasControlCharacter(value: string): boolean {
  for (const character of value) {
    if (character.charCodeAt(0) < 0x20) return true
  }
  return false
}

/**
 * Normalizes a user supplied object key prefix.
 *
 * Backslashes are treated as separators so Windows-style input still works,
 * duplicate and leading/trailing slashes are collapsed, and the result always
 * ends with a single slash. Returns null when the input cannot be used.
 */
export function normalizePrefix(input: string): string | null {
  const value = input.trim().replace(/\\/g, '/')
  if (hasControlCharacter(value)) return null

  const segments = value.split('/').filter((segment) => segment.length > 0)
  if (segments.some((segment) => TRAVERSAL_SEGMENTS.has(segment))) return null

  return segments.length === 0 ? '' : `${segments.join('/')}/`
}
