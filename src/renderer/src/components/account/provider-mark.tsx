import { cn } from '@/lib/utils'
import type { StorageProvider } from '../../../../shared/types/storage'

const PROVIDER_MARKS: Record<StorageProvider, string> = {
  qiniu: 'Qi',
  'aliyun-oss': 'Al',
  'tencent-cos': 'Te',
  'huawei-obs': 'Hu',
  'baidu-bos': 'Ba',
  'volcengine-tos': 'Vo',
  'kingsoft-ks3': 'Ks',
  'netease-nos': 'Ne',
  'upyun-uss': 'Up',
  'ecloud-eos': 'Eo',
  'jdcloud-oss': 'Jd',
  'ucloud-us3': 'Uc',
  'aws-s3': 'AW',
  's3-compatible': 'S3'
}

function providerMark(provider: StorageProvider): string {
  return PROVIDER_MARKS[provider] ?? provider.slice(0, 2).toUpperCase()
}

export function ProviderMark({
  provider,
  className
}: {
  provider: StorageProvider
  className?: string
}): React.JSX.Element {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-md border bg-muted/60',
        'text-[10px] font-semibold uppercase tracking-tight text-muted-foreground',
        className
      )}
    >
      {providerMark(provider)}
    </span>
  )
}
