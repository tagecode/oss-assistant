import { getProviderDescriptor } from '../../../shared/providers'
import type { AccountPublic, StorageProvider } from '../../../shared/types/storage'

export type AccountFormValues = {
  name: string
  provider: StorageProvider
  accessKeyId?: string
  secretKey?: string
  region?: string
  endpoint?: string
  bucketDomain?: string
  pathStyleAccess?: boolean
}

export type AccountFormValidationMessages = {
  validationAccountName: string
  validationAccessKeyId: string
  validationSecretKey: string
  validationRegion: string
  validationBucketDomain: string
  validationBucketDomainFormat: string
  validationEndpoint: string
}

export type AccountFormFieldError = {
  path: keyof AccountFormValues
  message: string
}

export function getEffectiveProviderField(
  value: string | undefined,
  account: AccountPublic | null | undefined,
  provider: StorageProvider,
  field: 'bucketDomain' | 'endpoint'
): string {
  const trimmed = value?.trim()
  if (trimmed) return trimmed
  if (account?.provider === provider) {
    return account[field]?.trim() ?? ''
  }
  return ''
}

export function isProviderFieldRequired(
  provider: StorageProvider,
  field: 'bucketDomain' | 'endpoint'
): boolean {
  return getProviderDescriptor(provider)[field].required
}

export function isValidBucketDomain(value: string): boolean {
  try {
    const url = new URL(value)
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0
  } catch {
    return false
  }
}

export function validateAccountForm(
  data: AccountFormValues,
  account: AccountPublic | null | undefined,
  messages: AccountFormValidationMessages
): AccountFormFieldError[] {
  const issues: AccountFormFieldError[] = []

  if (!data.name.trim()) {
    issues.push({ path: 'name', message: messages.validationAccountName })
  }

  if (!account) {
    if (!data.accessKeyId?.trim()) {
      issues.push({ path: 'accessKeyId', message: messages.validationAccessKeyId })
    }
    if (!data.secretKey?.trim()) {
      issues.push({ path: 'secretKey', message: messages.validationSecretKey })
    }
  }

  if (!data.region?.trim()) {
    issues.push({ path: 'region', message: messages.validationRegion })
  }

  const descriptor = getProviderDescriptor(data.provider)

  if (descriptor.bucketDomain.visible) {
    const bucketDomain = getEffectiveProviderField(
      data.bucketDomain,
      account,
      data.provider,
      'bucketDomain'
    )
    if (descriptor.bucketDomain.required && !bucketDomain) {
      issues.push({ path: 'bucketDomain', message: messages.validationBucketDomain })
    } else if (bucketDomain && !isValidBucketDomain(bucketDomain)) {
      issues.push({ path: 'bucketDomain', message: messages.validationBucketDomainFormat })
    }
  }

  if (descriptor.endpoint.visible && descriptor.endpoint.required) {
    const endpoint = getEffectiveProviderField(data.endpoint, account, data.provider, 'endpoint')
    if (!endpoint) {
      issues.push({ path: 'endpoint', message: messages.validationEndpoint })
    }
  }

  return issues
}
