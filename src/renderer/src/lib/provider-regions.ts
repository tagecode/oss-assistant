import { PROVIDERS, type ProviderRegion } from '../../../shared/providers'
import { STORAGE_PROVIDER_IDS, type StorageProvider } from '../../../shared/types/storage'

export type { ProviderRegion }

export const PROVIDER_REGIONS = Object.fromEntries(
  STORAGE_PROVIDER_IDS.map((id) => [id, PROVIDERS[id].regions])
) as Record<StorageProvider, ProviderRegion[]>

export const DEFAULT_REGION = Object.fromEntries(
  STORAGE_PROVIDER_IDS.map((id) => [id, PROVIDERS[id].defaultRegion])
) as Record<StorageProvider, string>

export function getDefaultRegion(provider: StorageProvider): string {
  return DEFAULT_REGION[provider]
}

export function getRegionOptions(
  provider: StorageProvider,
  currentRegion?: string
): ProviderRegion[] {
  const options = [...PROVIDER_REGIONS[provider]]
  if (currentRegion && !options.some((o) => o.value === currentRegion)) {
    options.unshift({
      value: currentRegion,
      label: { zh: currentRegion, en: currentRegion }
    })
  }
  return options
}

export function getRegionLabel(option: ProviderRegion, locale: 'zh' | 'en'): string {
  return locale === 'zh' ? option.label.zh : option.label.en
}
