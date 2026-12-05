# Changelog

本项目的所有重要变更均记录于此文件。

格式基于 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.4.0] - 2026-12-05

### Added

- **上传目标路径选择**：上传前弹窗确认远端目标路径，默认当前浏览目录，可改为任意子路径或存储桶根目录；路径会合并多余斜杠并拒绝 `.`/`..` 段
- **批量任务整体进度**：同一次上传/下载/删除创建的任务共享批次，任务中心按批次显示整体百分比与完成数，底部状态栏同步显示整体进度条
- **真实云界面验收用例**：新增 `real-cloud-ui.spec.ts`，用真实账号走界面全流程（目标路径上传含分片、批量整体进度、下载校验、批量删除），接入手动触发的 `Real cloud E2E` workflow
- **三平台安装包冒烟**：`Build & Release` 在 Linux 之外新增 `windows-smoke`（静默安装 x64 安装包并启动）与 `macos-smoke`（挂载 DMG、复制应用后启动，arm64 与 x64 各跑一次），任一冒烟失败都不会发布 Release；Linux 冒烟扩展为 x64/arm64 矩阵，并同时验证 `.deb` 与 `.AppImage`（自动安装 `libfuse2`）
- **性能基线**：新增 `performance.spec.ts`（冷启动 5 次取中位数、Mock 灌入 1000 个对象测列表加载）与 [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md)，把 PRD §5.1 的两个数字变成可重复测量的用例
- **真实云性能实测**：新增 `real-cloud-performance.spec.ts`，用真实账号灌入 1000 个对象后测量列举 IPC 与首行渲染耗时，跑完自动清理，补上 Mock 无法覆盖的网络往返

### Fixed

- **冷启动耗时**：服务商 SDK（七牛 / 阿里云 / S3 兼容）与 `electron-updater` 改为首次使用时才加载，主进程模块加载阶段从约 2.0s 降到约 0.27s，冷启动到主界面可交互的中位数从 2.97s 降到 1.30s（`docs/PERFORMANCE.md`）
- **七牛云端分片上传卡死**：断点记录改存到用户数据目录，且读写失败时自动降级为「不记录断点」继续上传，避免系统临时目录权限异常时整个大文件上传卡在 0%
- **阿里云 OSS 分片上传失败**：修复 ali-oss 在合并分片时以 `progress(1, null)` 回调导致 `Cannot read properties of null` 的错误，并保留已完成分片记录以便续传

### Changed

- **发布流水线稳定性**：构建 job 的 Linux 运行环境固定为 `ubuntu-24.04`（避免滚动标签抬高 glibc 基线），macOS 安装包冒烟覆盖 arm64 与 x64 两种 DMG

## [1.3.0] - 2026-12-04

### Fixed

- **七牛云下载兼容性**：当空间未绑定下载域名，或 CDN 域名返回 404 时，自动回退到七牛 S3 兼容端点下载，避免“能上传、能列对象，但下载失败”
- **七牛云桶区域自动识别**：账户区域与空间实际区域不一致时，自动从空间信息读取真实区域，上传、下载、列对象和删除不再报 `The bucket region not match with the service region`；同类错误也会显示中文提示
- **任务中心与账户列表可用性**：长文件名不再把成功/失败徽标挤出面板；选中态改为直角 + 3px 主题色左边框；账户操作按钮远离边缘；传输错误统一显示中文提示

### Added

- **S3 兼容服务的 Path-style 开关**：账户表单新增「使用 Path-style 访问」，MinIO 等必须使用 path-style 寻址的服务可直接配置
- **腾讯云 COS 服务商**：新增 SecretId/SecretKey 账户接入，支持连接测试、存储桶/对象浏览、上传（大文件分片与断点续传）、下载和批量删除；存储桶名需包含 APPID，区域从桶列表自动识别
- **华为云 OBS / 百度云 BOS / 火山引擎 TOS**：通过各厂商官方 S3 兼容端点接入，复用分片上传、断点续传、下载和批量删除；账户只需选择区域，无需填写 Endpoint
- **金山云 KS3 / 网易云 NOS / 又拍云 USS / 移动云 EOS**：通过 S3 兼容接口接入；又拍云使用固定 Endpoint 与 path-style 寻址，其余厂商按区域自动拼接端点
- **京东云 OSS / UCloud US3**：通过 S3 兼容端点接入，京东云默认启用 path-style 寻址

### Changed

- **七牛 Bucket 域名改为可选**：未绑定下载域名时自动使用 S3 兼容端点下载；填写时仍校验必须为 `http(s)://` 地址
- **多服务商选择与查找体验**：账户表单的服务商选择改为可搜索、按国内/国际/通用分组的展开列表，并展示协议、区域数与端点预览；编辑账户时锁定服务商；账户侧栏增加搜索和厂商标识；帮助页配置指引支持搜索
- **服务商元数据与实现注册表统一**：新增 `src/shared/providers.ts` 作为字段、区域和能力的单一来源，主进程改用 `src/main/providers/registry.ts` 统一创建实例；账户表单、帮助页、区域列表不再各自维护硬编码服务商列表
- 新增 [扩展存储服务商](docs/PROVIDER_EXTENSION.md) 开发文档，说明内置服务商接入步骤和第三方运行时插件的当前边界

## [1.2.0] - 2026-12-04

### Added

- **更新提示与手动下载入口**：检查到新版本后主界面显示版本横幅，可直接打开对应 GitHub Release；设置页新增「检查更新」按钮和检查结果提示。未签名构建仍不静默下载/安装

### Changed

- 补充未签名构建说明：macOS Gatekeeper / Windows SmartScreen 的首次启动处理、更新提示与手动安装方式
- README 与用户指南更正自动更新描述：应用只检查版本并提示，不再声称会自动下载

## [1.1.2] - 2026-11-22

### Fixed

- **设置弹窗标题与滚动条重叠**：弹窗标题改为固定标题区，正文独立滚动，滚动条从标题下方开始，不再穿过右上角关闭按钮；同时修复标题在滚动到底部时不可见的问题
- E2E 的弹窗标题断言改为按标题层级定位，不再依赖中文界面文案，避免英文环境下 CI 失败

## [1.1.1] - 2026-11-21

### Fixed

- **弹窗输入框焦点环被裁切**：设置、添加账户等弹窗的正文滚动容器没有内边距，输入框整行贴边，外侧 2px 焦点环在左右两侧被裁掉；现在为滚动容器保留 4px 绘制空间，同时用负外边距保持内容对齐，所有弹窗统一生效
- **任务中心状态筛选常驻绿色边框**：下拉框此前使用 `focus` 样式，鼠标选择后焦点回到触发器，绿色焦点环会一直保留，看起来像“已选中”；改为仅在键盘聚焦（`:focus-visible`）时显示，鼠标操作不再出现误导性的绿色边框

## [1.1.0] - 2026-11-21

### Added

- **统一自绘标题栏**：移除三端系统原生标题栏，改用应用内标题栏和最小化/最大化/关闭按钮；窗口拖动、最大化/还原、最小化、关闭行为跨平台一致，macOS 额外支持双击标题栏最大化
- **E2E 纳入 CI**：`Verify` 阶段新增 Playwright E2E（lint → typecheck → 单元/组件测试 → 生产构建 → E2E）。CI 与 `Build & Release` 共用同一 composite action，E2E 失败会同时挡住日常 CI 与发版
- 新增 `scripts/ci-run-e2e.sh` 统一入口：无头 Linux 自动套 `xvfb`，并设置 `E2E_MOCK_CLOUD=1`
- E2E 失败时上传 `e2e-report` artifact（trace + HTML 报告），保留 7 天
- **凭据存储降级开关（Linux）**：系统没有可用密钥环时，设置页会给出提示，并允许用户显式选择「改用内存密钥保存」，以便在精简桌面环境下仍能添加账户。默认关闭，应用不会自行降级加密强度
- **大文件分片上传与断点续传**：超过 8MB 的文件不再单请求传输。七牛走分片上传 v2（4MB 分片 + 本地断点记录器），阿里云走 `multipartUpload`，S3/兼容服务走 `CreateMultipartUpload`/`UploadPart`/`CompleteMultipartUpload`，同时解除 S3 单次 `PutObject` 5GB 上限；分片数量超过 10000 时自动放大分片
- **分片级取消**：取消上传会中断当前分片请求，并清理未完成的分片上传（S3/阿里云 `AbortMultipartUpload`、七牛删除断点记录），不再出现「点了取消但任务仍成功」
- **限流/网络错误自动重试**：上传遇到可重试错误（网络中断、限流、5xx）按 1s/2s/4s 指数退避最多重试 3 次，重试复用已上传分片；手动「重试」同样从断点继续
- **任务中心按状态筛选**：在类型 Tab 之外新增状态下拉（全部/等待中/进行中/成功/失败/已取消），筛选无结果时给出针对性空状态

### Changed

- `playwright.config.ts` 在 CI 上启用 `retries: 1`，使 `trace: 'on-first-retry'` 真正生效（此前 `retries: 0`，失败时永远不会录制 trace）
- CI 的 E2E 在 Xvfb 中启动 `openbox`，使无头 Linux 上的窗口最大化/最小化用例可以真实执行

### Fixed

- **设置等长弹窗被视口裁切**：弹窗限制在视口内，正文区域独立滚动，关闭按钮始终可见
- **自绘标题栏拖拽区吞掉弹窗关闭点击**：弹窗内容标记为不可拖拽，并扩大关闭按钮命中区域，真实鼠标点击可以正常关闭
- **`pnpm dev` 在无法初始化 Chromium 沙箱的 Windows 环境直接退出**：Electron 以 `STATUS_BREAKPOINT (0x80000003)` 崩溃时（安全软件 HIPS、受限账户、AppContainer ACL 异常等，原生 Electron 应用同样复现），新的开发启动器会打印说明并自动改用 `--noSandbox` 重试一次，`pnpm start` 同理；保留 `pnpm dev:strict` / `pnpm start:strict` 强制完整沙箱，并在启动前清除 `ELECTRON_RUN_AS_NODE`
- E2E 在无头 Linux 上无法保存账户：runner 没有系统 keyring，`safeStorage.isEncryptionAvailable()` 为 false 导致凭证加密抛错。E2E 现在把 `allowInsecureCredentialStorage` 预置进 userData，与用户在设置页勾选走同一条代码路径（主进程无测试专用分支）

## [1.0.1] - 2026-09-16

### Added

- **下载目录选择**：工具栏「下载」按钮与 `Ctrl/Cmd + D` 支持按住 `Shift` 强制打开目录选择器，重新指定本次下载的保存目录
- **英文文档**：新增 `README.en.md` 与 `docs/USER_GUIDE.en.md`，中英文文档互相跳转
- **E2E**：mock provider 支持模拟分片传输进度，新增传输进度用例 `tests/e2e/transfer-progress.spec.ts`

### Changed

- 下载不再每次弹出目录选择器：优先复用上次下载目录，其次使用设置中的「默认下载路径」
- `selectDirectory` API 新增 `defaultPath` 参数，目录选择器打开时定位到当前或默认下载目录
- 设置中「默认下载路径」选择目录时以当前值为起点

### Fixed

- 加固下载目录解析：默认下载路径被清空且从未下载过时，改为弹出目录选择器，不再退化为相对路径写入进程工作目录

### Removed

- 移除未使用的 `file-table.tsx` 组件（已由虚拟滚动表格 `virtual-file-table.tsx` 取代）

## [1.0.0] - 2026-06-06

首个正式版本，交付跨平台桌面对象存储管理 MVP。

### Added

- **多云账户管理**：添加、编辑、删除账户，连接测试；凭证本地加密存储；Access Key / Secret 支持显示/隐藏切换
- **云服务商支持**：七牛云 Kodo、阿里云 OSS、AWS S3、S3 兼容存储
- **存储桶浏览**：列出账户可访问的存储桶，展示名称、区域、创建时间、读写权限（公开/私有）
- **文件浏览**：按前缀模拟目录，面包屑导航、返回上级、刷新、虚拟滚动列表
- **文件操作**：上传（含拖拽）、下载、删除，支持多选与右键菜单
- **对象属性**：查看文件大小、存储类型、修改时间等元数据
- **任务中心**：上传/下载/删除任务队列，展示进度、速度、剩余时间，支持取消、重试与清理已完成记录；顶部栏与底部状态栏提供展开/收起入口
- **设置**：主题（跟随系统/亮色/暗色）、语言（中文/英文/跟随系统）、默认下载路径、传输并发数、日志保留天数、自动检查更新
- **帮助与诊断**：常见错误说明、服务商配置指引、脱敏诊断日志导出
- **安全基线**：`contextIsolation` 开启、`nodeIntegration` 关闭、IPC 白名单、日志脱敏
- **质量保障**：TypeScript 严格模式、ESLint、Prettier、单元/组件测试、Playwright E2E 测试
- **CI/CD**：GitHub Actions 持续集成与按 tag 自动构建多平台安装包（Windows / macOS / Linux）

### Security

- Access Key 与 Secret 不以明文写入本地持久化文件
- 诊断日志与错误提示经过脱敏处理，不包含明文密钥

[1.4.0]: https://github.com/tagecode/oss-assistant/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/tagecode/oss-assistant/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/tagecode/oss-assistant/compare/v1.1.2...v1.2.0
[1.1.2]: https://github.com/tagecode/oss-assistant/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/tagecode/oss-assistant/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/tagecode/oss-assistant/compare/v1.0.1...v1.1.0
[1.0.1]: https://github.com/tagecode/oss-assistant/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/tagecode/oss-assistant/releases/tag/v1.0.0
