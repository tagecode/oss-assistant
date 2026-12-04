import type { StorageProvider } from './types/storage'

export interface ProviderRegion {
  value: string
  label: { zh: string; en: string }
}

export interface ProviderField {
  /** 账户表单是否展示该字段。 */
  visible: boolean
  /** 该字段是否必填。 */
  required: boolean
}

/**
 * 服务商元数据。这里是账户表单、帮助页、校验和主进程注册表的唯一来源；
 * 新增服务商时优先补 descriptor，而不是在各个组件里再写一份分支。
 */
export interface ProviderDescriptor {
  id: StorageProvider
  labelKey: string
  guideFieldsKey: string
  regions: ProviderRegion[]
  defaultRegion: string
  endpoint: ProviderField
  bucketDomain: ProviderField
  pathStyleAccess: ProviderField
  /** 是否走 S3 协议（含 AWS S3 与兼容实现）。 */
  s3Compatible: boolean
}

const QINIU_REGIONS: ProviderRegion[] = [
  { value: 'z0', label: { zh: '华东-浙江 (z0)', en: 'East China - Zhejiang (z0)' } },
  { value: 'z1', label: { zh: '华北-河北 (z1)', en: 'North China - Hebei (z1)' } },
  { value: 'z2', label: { zh: '华南-广东 (z2)', en: 'South China - Guangdong (z2)' } },
  { value: 'na0', label: { zh: '北美 (na0)', en: 'North America (na0)' } },
  { value: 'as0', label: { zh: '东南亚 (as0)', en: 'Southeast Asia (as0)' } }
]

const ALIYUN_REGIONS: ProviderRegion[] = [
  { value: 'oss-cn-hangzhou', label: { zh: '华东1-杭州', en: 'China East 1 - Hangzhou' } },
  { value: 'oss-cn-shanghai', label: { zh: '华东2-上海', en: 'China East 2 - Shanghai' } },
  { value: 'oss-cn-nanjing', label: { zh: '华东5-南京', en: 'China East 5 - Nanjing' } },
  { value: 'oss-cn-qingdao', label: { zh: '华北1-青岛', en: 'China North 1 - Qingdao' } },
  { value: 'oss-cn-beijing', label: { zh: '华北2-北京', en: 'China North 2 - Beijing' } },
  { value: 'oss-cn-zhangjiakou', label: { zh: '华北3-张家口', en: 'China North 3 - Zhangjiakou' } },
  { value: 'oss-cn-huhehaote', label: { zh: '华北5-呼和浩特', en: 'China North 5 - Hohhot' } },
  { value: 'oss-cn-shenzhen', label: { zh: '华南1-深圳', en: 'China South 1 - Shenzhen' } },
  { value: 'oss-cn-guangzhou', label: { zh: '华南3-广州', en: 'China South 3 - Guangzhou' } },
  { value: 'oss-cn-chengdu', label: { zh: '西南1-成都', en: 'China Southwest 1 - Chengdu' } },
  { value: 'oss-cn-hongkong', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'oss-ap-southeast-1', label: { zh: '新加坡', en: 'Singapore' } },
  { value: 'oss-ap-northeast-1', label: { zh: '日本-东京', en: 'Japan - Tokyo' } },
  { value: 'oss-eu-central-1', label: { zh: '德国-法兰克福', en: 'Germany - Frankfurt' } },
  { value: 'oss-us-west-1', label: { zh: '美国-硅谷', en: 'US West - Silicon Valley' } },
  { value: 'oss-us-east-1', label: { zh: '美国-弗吉尼亚', en: 'US East - Virginia' } }
]

const TENCENT_COS_REGIONS: ProviderRegion[] = [
  { value: 'ap-guangzhou', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'ap-shanghai', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'ap-beijing', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'ap-chengdu', label: { zh: '西南-成都', en: 'Southwest China - Chengdu' } },
  { value: 'ap-chongqing', label: { zh: '西南-重庆', en: 'Southwest China - Chongqing' } },
  { value: 'ap-nanjing', label: { zh: '华东-南京', en: 'East China - Nanjing' } },
  { value: 'ap-hongkong', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'ap-singapore', label: { zh: '新加坡', en: 'Singapore' } },
  { value: 'ap-tokyo', label: { zh: '日本-东京', en: 'Japan - Tokyo' } },
  { value: 'ap-seoul', label: { zh: '韩国-首尔', en: 'South Korea - Seoul' } },
  { value: 'ap-bangkok', label: { zh: '泰国-曼谷', en: 'Thailand - Bangkok' } },
  { value: 'ap-mumbai', label: { zh: '印度-孟买', en: 'India - Mumbai' } },
  { value: 'ap-jakarta', label: { zh: '印尼-雅加达', en: 'Indonesia - Jakarta' } },
  { value: 'ap-shenzhen-fsi', label: { zh: '深圳-金融', en: 'Shenzhen - Finance' } },
  { value: 'ap-silicon-valley', label: { zh: '美国-硅谷', en: 'US - Silicon Valley' } },
  {
    value: 'na-siliconvalley',
    label: { zh: '美国-硅谷（旧）', en: 'US - Silicon Valley (legacy)' }
  },
  { value: 'eu-frankfurt', label: { zh: '德国-法兰克福', en: 'Germany - Frankfurt' } },
  { value: 'eu-london', label: { zh: '英国-伦敦', en: 'UK - London' } },
  { value: 'eu-moscow', label: { zh: '俄罗斯-莫斯科', en: 'Russia - Moscow' } },
  { value: 'na-ashburn', label: { zh: '美国-阿什本', en: 'US - Ashburn' } },
  { value: 'na-toronto', label: { zh: '加拿大-多伦多', en: 'Canada - Toronto' } },
  { value: 'sa-saopaulo', label: { zh: '巴西-圣保罗', en: 'Brazil - São Paulo' } }
]

const AWS_REGIONS: ProviderRegion[] = [
  { value: 'us-east-1', label: { zh: '美国东部-弗吉尼亚', en: 'US East (N. Virginia)' } },
  { value: 'us-east-2', label: { zh: '美国东部-俄亥俄', en: 'US East (Ohio)' } },
  { value: 'us-west-1', label: { zh: '美国西部-加利福尼亚', en: 'US West (N. California)' } },
  { value: 'us-west-2', label: { zh: '美国西部-俄勒冈', en: 'US West (Oregon)' } },
  { value: 'eu-west-1', label: { zh: '欧洲-爱尔兰', en: 'Europe (Ireland)' } },
  { value: 'eu-west-2', label: { zh: '欧洲-伦敦', en: 'Europe (London)' } },
  { value: 'eu-central-1', label: { zh: '欧洲-法兰克福', en: 'Europe (Frankfurt)' } },
  { value: 'ap-southeast-1', label: { zh: '亚太-新加坡', en: 'Asia Pacific (Singapore)' } },
  { value: 'ap-northeast-1', label: { zh: '亚太-东京', en: 'Asia Pacific (Tokyo)' } },
  { value: 'ap-south-1', label: { zh: '亚太-孟买', en: 'Asia Pacific (Mumbai)' } },
  { value: 'sa-east-1', label: { zh: '南美-圣保罗', en: 'South America (São Paulo)' } },
  { value: 'ca-central-1', label: { zh: '加拿大-中部', en: 'Canada (Central)' } }
]

export const PROVIDERS: Record<StorageProvider, ProviderDescriptor> = {
  qiniu: {
    id: 'qiniu',
    labelKey: 'providerQiniu',
    guideFieldsKey: 'guideQiniuFields',
    regions: QINIU_REGIONS,
    defaultRegion: 'z0',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: true, required: true },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: false
  },
  'aliyun-oss': {
    id: 'aliyun-oss',
    labelKey: 'providerAliyun',
    guideFieldsKey: 'guideAliyunFields',
    regions: ALIYUN_REGIONS,
    defaultRegion: 'oss-cn-hangzhou',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: false
  },
  'tencent-cos': {
    id: 'tencent-cos',
    labelKey: 'providerTencentCos',
    guideFieldsKey: 'guideTencentFields',
    regions: TENCENT_COS_REGIONS,
    defaultRegion: 'ap-guangzhou',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: false
  },
  'aws-s3': {
    id: 'aws-s3',
    labelKey: 'providerAwsS3',
    guideFieldsKey: 'guideAwsFields',
    regions: AWS_REGIONS,
    defaultRegion: 'us-east-1',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true
  },
  's3-compatible': {
    id: 's3-compatible',
    labelKey: 'providerS3Compatible',
    guideFieldsKey: 'guideS3Fields',
    regions: AWS_REGIONS,
    defaultRegion: 'us-east-1',
    endpoint: { visible: true, required: true },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: true, required: false },
    s3Compatible: true
  }
}

/** 保持声明顺序，供服务商下拉框和帮助页遍历。 */
export const PROVIDER_LIST: ProviderDescriptor[] = Object.values(PROVIDERS)

export function getProviderDescriptor(id: StorageProvider): ProviderDescriptor {
  return PROVIDERS[id]
}
