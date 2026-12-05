# E2E 测试说明

**CI 会运行 E2E。** GitHub Actions 的 `Verify` 阶段依次执行 lint → typecheck → 单元/组件测试 → 生产构建 → E2E（见 `.github/actions/verify/action.yml`）。CI 与 `Build & Release` 共用同一个 composite action，所以 E2E 失败会同时挡住日常 CI 和发版。

## 前置条件

1. 先执行生产构建：`pnpm build`（Playwright 启动的是 `out/main/index.js`）
2. 安装 Playwright 系统依赖：`pnpm exec playwright install-deps chromium`

   无需下载浏览器：Electron 用例用的是 `node_modules` 里的 Electron 二进制。无头 Linux 环境还需要 `xvfb` 和 `openbox`（Xvfb 没有窗口管理器，最大化/最小化状态不会生效）。

## 运行

```bash
pnpm test:e2e
```

带 Mock 云凭证跑完整流程（CI 用这个模式）：

```bash
E2E_MOCK_CLOUD=1 pnpm test:e2e
```

无头 Linux 下用统一入口，脚本会自动套 `xvfb` + `openbox` 并设置 `E2E_MOCK_CLOUD=1`：

```bash
bash scripts/ci-run-e2e.sh
```

在 Windows 本机跑时，如果系统 Temp 目录不可写（主进程创建目录会报 `EPERM`），
用下面两个变量把临时目录与 Electron 启动参数指到仓库内：

```bash
E2E_TMP_DIR=.tmp E2E_ELECTRON_ARGS="--no-sandbox --disable-gpu" E2E_MOCK_CLOUD=1 pnpm test:e2e
```

`--no-sandbox` 用于无法初始化 Chromium 沙箱（`0x80000003`）的机器，CI 的 Linux
runner 不需要。诊断导出与默认下载目录仍是系统「下载」文件夹，该目录不可写时
`settings-and-diagnostics.spec.ts` 会失败，属于环境限制。

> **关于凭证加密**：CI runner 没有系统 keyring，`safeStorage` 不可用，保存账户时
> 凭证加密会直接抛错、账户表单永远提交不了。`launchApp` 会把
> `allowInsecureCredentialStorage` 预置进新建的 userData 目录，主进程启动时读到它
> 就降级为内存密钥。这与用户在设置页勾选「改用内存密钥保存」走的是同一条代码路径，
> 主进程里没有测试专用分支；有 keyring 的环境下该开关是空操作。
>
> 复用同一 `userDataDir` 重启的用例不预置，以免覆盖上一次运行持久化的设置。

## 测试范围

| 文件                               | 说明                                                                                                |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `app-launch.spec.ts`               | 应用启动冒烟（无需云凭证）                                                                          |
| `window-chrome.spec.ts`            | 自绘标题栏、无边框窗口与最小化/最大化/还原（无需凭证）                                              |
| `ui-navigation.spec.ts`            | 空状态、设置、帮助对话框导航（无需云凭证）                                                          |
| `settings-and-diagnostics.spec.ts` | 设置保存、诊断导出脱敏（无需云凭证）                                                                |
| `credential-storage.spec.ts`       | 无 keyring 时设置页启用内存密钥、重启后仍可解密                                                     |
| `cloud-workflow.spec.ts`           | 云存储完整流程（Mock 或七牛凭证）                                                                   |
| `transfer-progress.spec.ts`        | 上传/下载进度与速度展示（Mock 或七牛凭证）                                                          |
| `multipart-transfer.spec.ts`       | 分片上传、自动/手动断点续传、取消与状态筛选（仅 Mock）                                              |
| `account-management.spec.ts`       | 文件夹导航、对象属性、账户编辑/删除（仅 Mock）                                                      |
| `tencent-account.spec.ts`          | 腾讯云 COS 账户字段与保存（仅 Mock）                                                                |
| `qiniu-optional-domain.spec.ts`    | 七牛 Bucket 域名可留空、填写时校验格式（仅 Mock）                                                   |
| `real-cloud.spec.ts`               | 三个真实账号的连接、上传、下载、删除全流程（需 `E2E_REAL_CLOUD=1`）                                 |
| `real-cloud-ui.spec.ts`            | 真实账号的界面全流程：加账号、目标路径上传（含分片）、批量进度、下载、删除（需 `E2E_REAL_CLOUD=1`） |
| `performance.spec.ts`              | PRD §5.1 性能基线：冷启动 < 3s、1000 个对象列表 < 3s（需 `E2E_PERF=1`）                             |
| `real-cloud-performance.spec.ts`   | 真实云端 1000 对象实测：灌 1000 个对象后量列举 IPC 与首行渲染（需 `E2E_REAL_CLOUD_PERF=1`）          |

E2E 断言使用 `data-testid` 与稳定表单 `id`（如 `#name`），不依赖界面语言。
公共选择器见 `tests/e2e/helpers/locators.ts`。

## 云存储 E2E

### Mock 模式（推荐本地 / CI）

无需真实云凭证，使用内存 Mock Provider：

```bash
E2E_MOCK_CLOUD=1 pnpm test:e2e
```

Mock Provider 还支持几个仅测试用的开关：

- `E2E_MOCK_STEP_DELAY_MS`：小文件 5 段进度的每段间隔，默认 `50`。
- `E2E_MOCK_PART_DELAY_MS`：大文件每个分片的间隔，默认 `120`；取消用例把它调大，
  保证点击取消时上传仍在进行。
- 文件名包含 `e2e-retryable` 时，Mock 会在第 1 个分片后抛一次可重试错误；并且
  第二次尝试必须收到带分片的 checkpoint，否则直接失败，用来验证断点真的被复用。
- 文件名包含 `e2e-manual-retry` 时，Mock 会在第 1 个分片后抛不可重试错误：任务停在
  `failed` 但保留 checkpoint；用户点「重试」后同样必须带着 checkpoint 才能成功。
- `E2E_MOCK_SEED_OBJECTS=1000`：桶第一次被列举时预置 N 个对象，供性能基线测量
  1000 项列表；不设置时不灌数据。

`launchApp` 会把 Electron 主进程环境里的 `ELECTRON_RUN_AS_NODE` 清掉：某些终端
或 CI 包装器会预设该变量，导致 Electron 退化成纯 Node 进程、Playwright 报
`Process failed to launch`。

### 性能基线

`performance.spec.ts` 对 PRD §5.1 的两个数字做可重复测量（默认跳过）：

```bash
pnpm build
E2E_PERF=1 E2E_MOCK_CLOUD=1 pnpm exec playwright test tests/e2e/performance.spec.ts --reporter=list
```

- 冷启动跑 5 次取中位数，同时记录「窗口对象创建」与「主界面可交互」两个时间点。
- 1000 对象用 `E2E_MOCK_SEED_OBJECTS=1000` 灌数据（Mock Provider 特有的测试开关），
  分别测量 `listObjects` 的 IPC 往返与点击存储桶到首行渲染的耗时。
- 结果记录在 [`docs/PERFORMANCE.md`](../../docs/PERFORMANCE.md)；共享 runner 的抖动大，
  因此该用例不作为发布阻断项，`Cross-platform E2E` 里以 advisory 步骤运行。

### 真实七牛云

配置以下环境变量后运行完整上传/下载/删除流程：

- `E2E_QINIU_ACCESS_KEY`
- `E2E_QINIU_SECRET_KEY`
- `E2E_QINIU_BUCKET`
- `E2E_QINIU_REGION`（可选，如 `z0`）

未配置 Mock 且无凭证时 `cloud-workflow.spec.ts`、`transfer-progress.spec.ts` 与
`multipart-transfer.spec.ts` 自动跳过；`account-management.spec.ts` 也依赖 Mock Provider。`credential-storage.spec.ts` 需要 Mock
Provider 创建账户，未设置 `E2E_MOCK_CLOUD=1` 时也跳过。它只在没有系统密钥环的
环境执行（CI 的 headless Linux），因此本地 macOS 上通常是 skipped。

### 真实三云账户（本地手动）

`real-cloud.spec.ts` 会依次通过界面添加七牛云、阿里云 OSS、AWS S3 三个账户，
再逐个执行连接测试、上传、下载、删除。需要先构建并设置：

- `E2E_REAL_CLOUD=1`
- `E2E_REAL_BUCKET`：三个账号共用的 Bucket
- `E2E_QINIU_ACCESS_KEY` / `E2E_QINIU_SECRET_KEY` / `E2E_QINIU_REGION` / `E2E_QINIU_BUCKET_DOMAIN`
- `E2E_ALIYUN_ACCESS_KEY` / `E2E_ALIYUN_SECRET_KEY` / `E2E_ALIYUN_REGION`
- `E2E_AWS_ACCESS_KEY` / `E2E_AWS_SECRET_KEY` / `E2E_AWS_REGION`

命令：

```bash
E2E_REAL_CLOUD=1 E2E_REAL_BUCKET=... pnpm test:e2e tests/e2e/real-cloud.spec.ts
```

七牛空间没有绑定下载域名时，`QiniuProvider` 会自动回退到七牛的 S3 兼容端点下载。

### 真实云界面验收（`real-cloud-ui.spec.ts`）

`real-cloud.spec.ts` 通过 `window.api` 直接建任务，绕过了界面；`real-cloud-ui.spec.ts`
补的是同一批账号在**界面上**的完整路径：添加账户并测试连接、选择存储桶、点上传按钮、
在「上传目标路径」对话框里填子路径、断言状态栏整体进度与任务中心批次汇总、进入目标目录、
下载并校验文件内容、勾选批量删除后确认列表清空。上传的 9MB 文件会走真实分片（七牛 4MB
分片、S3/OSS 8MB 分片），因此也覆盖分片与端点选择。

它与 `real-cloud.spec.ts` 共用同一组变量（`E2E_REAL_CLOUD=1`、`E2E_REAL_BUCKET`、
三家 `E2E_*`），区别是按服务商拆成三个独立用例：**某个服务商没配凭证时只跳过它自己**，
其余照跑。命令：

```bash
pnpm build
E2E_REAL_CLOUD=1 E2E_REAL_BUCKET=... pnpm exec playwright test tests/e2e/real-cloud-ui.spec.ts
```

本机 Windows 无法初始化 Chromium 沙箱时，用 `E2E_ELECTRON_ARGS=--no-sandbox` 传入额外
启动参数；CI 的 Linux runner 不需要。真实账号的验收会真的上传/删除对象，务必使用测试
存储桶。

### 真实云性能（`real-cloud-performance.spec.ts`）

`performance.spec.ts` 用 Mock Provider，只覆盖 IPC 与渲染；真实网络里还多一次列举请求的
往返。这个用例用真实账号在桶里写 `perf-<runId>/` 下的 1000 个小文件（走应用自己的上传
通道），测量 `listObjects` 的 IPC 耗时（3 次取中位数）与「点击目录 → 首行渲染」的耗时，
跑完自动删除这些对象：

```bash
pnpm build
E2E_REAL_CLOUD_PERF=1 E2E_REAL_BUCKET=<测试桶> E2E_PERF_PROVIDER=qiniu \
E2E_QINIU_ACCESS_KEY=... E2E_QINIU_SECRET_KEY=... \
pnpm exec playwright test tests/e2e/real-cloud-performance.spec.ts --reporter=list
```

`E2E_PERF_PROVIDER` 可选 `qiniu` / `aliyun-oss` / `aws-s3`，对应读取各自的 `E2E_*` 变量。
灌 1000 个对象会占用几分钟，建议只对专用测试桶运行。

## 跨平台与真实云

日常 CI 只在 Linux（Xvfb + openbox）跑，无法覆盖 macOS/Windows 的真实窗口、
系统菜单与文件选择器。两个手动 workflow 补这两类验证：

- `.github/workflows/cross-platform-e2e.yml`：在 `macos-latest` / `windows-latest`
  上构建并跑完整 Mock E2E。
- `.github/workflows/real-cloud-e2e.yml`：读取仓库 Secrets 的 `E2E_QINIU_*`，
  手动触发；`mock` job 只跑 `cloud-workflow` 与 `transfer-progress`，`real-ui` job
  跑真实账号的界面验收（`real-cloud-ui.spec.ts`）。缺少凭证会直接失败，避免用例跳过
  却显示通过。

真实云凭证也可在本地按“真实七牛云”一节的变量配置后直接运行 `pnpm test:e2e`。

## 失败排查

CI 上失败会重试一次（`retries: 1`），trace 由 `trace: 'on-first-retry'` 录制。失败时 `test-results/` 与 `playwright-report/` 会作为 `e2e-report` artifact 上传，保留 7 天。
