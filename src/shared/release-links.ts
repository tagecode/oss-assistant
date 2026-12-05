const RELEASE_TAG_BASE_URL = 'https://github.com/tagecode/oss-assistant/releases/tag/v'

export function buildReleasePageUrl(version: string): string {
  return `${RELEASE_TAG_BASE_URL}${version}`
}
