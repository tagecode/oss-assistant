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
export type ProviderCategory = 'china' | 'global' | 'generic'

export interface ProviderDescriptor {
  id: StorageProvider
  labelKey: string
  guideFieldsKey: string
  category: ProviderCategory
  regions: ProviderRegion[]
  defaultRegion: string
  endpoint: ProviderField
  bucketDomain: ProviderField
  pathStyleAccess: ProviderField
  /** 是否走 S3 协议（含 AWS S3 与兼容实现）。 */
  s3Compatible: boolean
  /** 内置 S3 兼容厂商的端点模板，`{region}` 会被账户区域替换。 */
  s3EndpointPattern?: string
  /** 固定端点，用于不区分区域的服务（如又拍云）。 */
  s3Endpoint?: string
  /** 该服务只支持路径风格访问时置 true。 */
  s3ForcePathStyle?: boolean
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

const HUAWEI_OBS_REGIONS: ProviderRegion[] = [
  { value: 'cn-north-4', label: { zh: '华北-北京四', en: 'North China - Beijing 4' } },
  { value: 'cn-north-1', label: { zh: '华北-北京一', en: 'North China - Beijing 1' } },
  { value: 'cn-east-3', label: { zh: '华东-上海一', en: 'East China - Shanghai 1' } },
  { value: 'cn-east-2', label: { zh: '华东-上海二', en: 'East China - Shanghai 2' } },
  { value: 'cn-south-1', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'cn-southwest-2', label: { zh: '西南-贵阳', en: 'Southwest China - Guiyang' } },
  { value: 'ap-southeast-1', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'ap-southeast-2', label: { zh: '亚太-曼谷', en: 'Asia Pacific - Bangkok' } },
  { value: 'ap-southeast-3', label: { zh: '亚太-新加坡', en: 'Asia Pacific - Singapore' } },
  { value: 'ap-northeast-1', label: { zh: '亚太-东京', en: 'Asia Pacific - Tokyo' } }
]

const BAIDU_BOS_REGIONS: ProviderRegion[] = [
  { value: 'bj', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'gz', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'su', label: { zh: '华东-苏州', en: 'East China - Suzhou' } },
  { value: 'bd', label: { zh: '华北-保定', en: 'North China - Baoding' } },
  { value: 'hkg', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'sin', label: { zh: '新加坡', en: 'Singapore' } },
  { value: 'fwh', label: { zh: '金融-武汉', en: 'Finance - Wuhan' } },
  { value: 'fsh', label: { zh: '金融-上海', en: 'Finance - Shanghai' } }
]

const VOLCENGINE_TOS_REGIONS: ProviderRegion[] = [
  { value: 'cn-beijing', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'cn-guangzhou', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'cn-shanghai', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'cn-hongkong', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'ap-southeast-1', label: { zh: '亚太-新加坡', en: 'Asia Pacific - Singapore' } }
]

const KINGSOFT_KS3_REGIONS: ProviderRegion[] = [
  { value: 'cn-beijing', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'cn-shanghai', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'cn-hk-1', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'sgp', label: { zh: '新加坡', en: 'Singapore' } }
]

const NETEASE_NOS_REGIONS: ProviderRegion[] = [
  { value: 'eastchina1', label: { zh: '华东-杭州', en: 'East China - Hangzhou' } },
  { value: 'eastchina2', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'northchina1', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'southchina1', label: { zh: '华南-广州', en: 'South China - Guangzhou' } }
]

const UPYUN_USS_REGIONS: ProviderRegion[] = [
  { value: 'us-east-1', label: { zh: '自动（由又拍云路由）', en: 'Automatic (routed by Upyun)' } }
]

const ECLOUD_EOS_REGIONS: ProviderRegion[] = [
  { value: 'wuxi-1', label: { zh: '华东-苏州', en: 'East China - Suzhou' } },
  { value: 'beijing-1', label: { zh: '华北-北京一', en: 'North China - Beijing 1' } },
  { value: 'beijing-2', label: { zh: '华北-北京二', en: 'North China - Beijing 2' } },
  { value: 'shanghai-1', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'guangzhou-1', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'zhengzhou-1', label: { zh: '华中-郑州', en: 'Central China - Zhengzhou' } },
  { value: 'hunan-1', label: { zh: '华中-长沙', en: 'Central China - Changsha' } }
]

const JDCLOUD_OSS_REGIONS: ProviderRegion[] = [
  { value: 'cn-north-1', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'cn-south-1', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'cn-east-2', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'cn-east-1', label: { zh: '华东-宿迁', en: 'East China - Suqian' } }
]

const UCLOUD_US3_REGIONS: ProviderRegion[] = [
  { value: 'cn-bj', label: { zh: '华北-北京', en: 'North China - Beijing' } },
  { value: 'cn-wlcb', label: { zh: '华北-乌兰察布', en: 'North China - Ulanqab' } },
  { value: 'cn-sh2', label: { zh: '华东-上海', en: 'East China - Shanghai' } },
  { value: 'cn-gd', label: { zh: '华南-广州', en: 'South China - Guangzhou' } },
  { value: 'hk', label: { zh: '中国香港', en: 'Hong Kong' } },
  { value: 'us-ca', label: { zh: '美国-洛杉矶', en: 'US - Los Angeles' } },
  { value: 'sg', label: { zh: '新加坡', en: 'Singapore' } },
  { value: 'tw-tp', label: { zh: '中国台北', en: 'Taipei' } }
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

/**
 * 解析内置 S3 兼容厂商的端点；显式 endpoint 由账户配置提供，不在此处理。
 * 主进程与渲染层共用，避免端点拼接规则出现两份。
 */
export function resolveS3Endpoint(
  descriptor: ProviderDescriptor,
  region?: string
): string | undefined {
  if (descriptor.s3Endpoint) return descriptor.s3Endpoint
  if (!descriptor.s3EndpointPattern || !region) return undefined
  return descriptor.s3EndpointPattern.replace('{region}', region)
}

export const PROVIDERS: Record<StorageProvider, ProviderDescriptor> = {
  qiniu: {
    category: 'china',
    id: 'qiniu',
    labelKey: 'providerQiniu',
    guideFieldsKey: 'guideQiniuFields',
    regions: QINIU_REGIONS,
    defaultRegion: 'z0',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: true, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: false
  },
  'aliyun-oss': {
    category: 'china',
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
    category: 'china',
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
  'huawei-obs': {
    category: 'china',
    id: 'huawei-obs',
    labelKey: 'providerHuaweiObs',
    guideFieldsKey: 'guideHuaweiFields',
    regions: HUAWEI_OBS_REGIONS,
    defaultRegion: 'cn-north-4',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://obs.{region}.myhuaweicloud.com'
  },
  'baidu-bos': {
    category: 'china',
    id: 'baidu-bos',
    labelKey: 'providerBaiduBos',
    guideFieldsKey: 'guideBaiduFields',
    regions: BAIDU_BOS_REGIONS,
    defaultRegion: 'bj',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://s3.{region}.bcebos.com'
  },
  'volcengine-tos': {
    category: 'china',
    id: 'volcengine-tos',
    labelKey: 'providerVolcengineTos',
    guideFieldsKey: 'guideVolcengineFields',
    regions: VOLCENGINE_TOS_REGIONS,
    defaultRegion: 'cn-beijing',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://tos-s3-{region}.volces.com'
  },
  'kingsoft-ks3': {
    category: 'china',
    id: 'kingsoft-ks3',
    labelKey: 'providerKingsoftKs3',
    guideFieldsKey: 'guideKingsoftFields',
    regions: KINGSOFT_KS3_REGIONS,
    defaultRegion: 'cn-beijing',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://ks3-{region}.ksyuncs.com'
  },
  'netease-nos': {
    category: 'china',
    id: 'netease-nos',
    labelKey: 'providerNeteaseNos',
    guideFieldsKey: 'guideNeteaseFields',
    regions: NETEASE_NOS_REGIONS,
    defaultRegion: 'eastchina1',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://nos-{region}.126.net'
  },
  'upyun-uss': {
    category: 'china',
    id: 'upyun-uss',
    labelKey: 'providerUpyunUss',
    guideFieldsKey: 'guideUpyunFields',
    regions: UPYUN_USS_REGIONS,
    defaultRegion: 'us-east-1',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3Endpoint: 'https://s3.api.upyun.com',
    s3ForcePathStyle: true
  },
  'ecloud-eos': {
    category: 'china',
    id: 'ecloud-eos',
    labelKey: 'providerEcloudEos',
    guideFieldsKey: 'guideEcloudFields',
    regions: ECLOUD_EOS_REGIONS,
    defaultRegion: 'wuxi-1',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://eos-{region}.cmecloud.cn'
  },
  'jdcloud-oss': {
    category: 'china',
    id: 'jdcloud-oss',
    labelKey: 'providerJdcloudOss',
    guideFieldsKey: 'guideJdcloudFields',
    regions: JDCLOUD_OSS_REGIONS,
    defaultRegion: 'cn-north-1',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://s3.{region}.jdcloud-oss.com',
    s3ForcePathStyle: true
  },
  'ucloud-us3': {
    category: 'china',
    id: 'ucloud-us3',
    labelKey: 'providerUcloudUs3',
    guideFieldsKey: 'guideUcloudFields',
    regions: UCLOUD_US3_REGIONS,
    defaultRegion: 'cn-bj',
    endpoint: { visible: false, required: false },
    bucketDomain: { visible: false, required: false },
    pathStyleAccess: { visible: false, required: false },
    s3Compatible: true,
    s3EndpointPattern: 'https://s3-{region}.ufileos.com'
  },
  'aws-s3': {
    category: 'global',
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
    category: 'generic',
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
