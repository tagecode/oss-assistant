# 扩展存储服务商

[English](PROVIDER_EXTENSION.en.md)

OSS 助手目前内置七牛云 Kodo、阿里云 OSS、腾讯云 COS、华为云 OBS、百度云 BOS、火山引擎 TOS、AWS S3 和 S3 兼容服务，共十二种服务商。本文说明如何新增源码级服务商，以及第三方运行时插件的当前边界。

## 架构

服务商描述和主进程实现是分开的：

| 位置                                    | 作用                                                 |
| --------------------------------------- | ---------------------------------------------------- |
| `src/shared/providers.ts`               | 单一元数据源：名称、区域、字段可见性/必填、S3 能力   |
| `src/shared/types/storage.ts`           | `STORAGE_PROVIDER_IDS` 与 `StorageProvider` 联合类型 |
| `src/main/providers/base-provider.ts`   | 主进程服务商接口 `StorageProvider`                   |
| `src/main/providers/registry.ts`        | provider id → 实现的工厂注册表                       |
| `src/main/services/storage-service.ts`  | 通过注册表获取实例，负责连接状态、桶和对象           |
| `src/main/services/transfer-service.ts` | 通过注册表获取实例，负责上传/下载/删除               |

UI 的账户表单、帮助页和区域下拉都读取 `PROVIDERS`，不要再新增第二份服务商列表。主进程的 `StorageService` 和 `TransferService` 共用同一个 `createProviderRegistry()` 结果。

## 新增内置服务商

以新增 `my-cloud` 为例：

1. 在 `src/shared/types/storage.ts` 的 `STORAGE_PROVIDER_IDS` 中加入 `'my-cloud'`。
2. 在 `src/shared/providers.ts` 中添加描述：

   ```ts
   'my-cloud': {
     id: 'my-cloud',
     labelKey: 'providerMyCloud',
     guideFieldsKey: 'guideMyCloudFields',
     defaultRegion: 'cn-hangzhou',
     regions: [{ value: 'cn-hangzhou', label: { zh: '杭州', en: 'Hangzhou' } }],
     endpoint: { visible: false, required: false },
     bucketDomain: { visible: false, required: false },
     pathStyleAccess: { visible: false, required: false },
     s3Compatible: false
   }
   ```

3. 在 `src/main/providers/` 中实现 `StorageProvider` 接口（参考 `s3-provider.ts`）。
4. 在 `src/main/providers/registry.ts` 的 `PROVIDER_FACTORIES` 中注册构造函数。
5. 在 `src/renderer/src/lib/i18n.ts` 中补 `providerMyCloud`、`guideMyCloudFields` 文案。
6. 补测试：注册表、服务商字段能力、账户表单保存、必要的 provider 单元测试。

`createProviderRegistry()` 会在启动时构造全部服务商；`createProvider(id)` 用于按需实例。新增 id 后，TypeScript 会要求补全 `PROVIDERS` 和 `PROVIDER_FACTORIES`，避免漏注册。

## S3 兼容服务

对于兼容 S3 协议但不在内置列表中的服务，优先使用「兼容 S3」：

- 填写 Endpoint（必填）和访问密钥
- 需要 path-style 寻址时打开「使用 Path-style 访问」（MinIO 等通常需要）
- 区域会使用内置 S3 区域列表；若服务要求自定义区域，可在后续把 `regions` 改为 `customRegions` 字段

这条路径不需要改源码，但所有 S3 兼容服务共享同一个 `S3Provider` 实现。

## 第三方运行时插件

当前**不支持**在运行时从外部加载第三方 provider 插件。原因：

- provider 运行在 Electron 主进程，能接触网络、凭证和本地文件；任意第三方代码等同授予同等权限。
- 没有稳定的插件清单、权限声明、版本兼容和签名校验机制。
- 不同云 SDK 的依赖体积、代理/证书配置和错误语义差异较大，需要在主进程中做统一约束。

在引入运行时插件前，需要先设计：

1. 插件 manifest（id、版本、兼容的 app 版本、所需权限）。
2. 独立进程/沙箱承载，而不是直接在主进程执行未签名代码。
3. 明确的 provider 能力协商与错误码契约。
4. 插件签名、来源校验和安装/禁用 UI。

在此之前，新增服务商应通过源码 PR 合入。

## 验证

```bash
pnpm typecheck
pnpm lint
pnpm test
E2E_MOCK_CLOUD=1 pnpm test:e2e
```

新增服务商至少需要覆盖：注册表创建、字段显示/必填、账户保存/编辑、连接失败提示，以及一个真实或 mock 的对象列表/上传路径。
