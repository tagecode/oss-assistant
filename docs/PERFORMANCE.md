# 性能基线

PRD §5.1 的三条性能要求，以及可重复的测量方法。

| 指标                             | 预算                       | 来源                                                       |
| -------------------------------- | -------------------------- | ---------------------------------------------------------- |
| 冷启动到主窗口可交互             | < 3s                       | `docs/PRD.md:213`                                          |
| 1000 个对象的目录列表加载完成    | < 3s（不含服务商网络异常） | `docs/PRD.md:214`                                          |
| 文件列表虚拟滚动，避免大目录卡顿 | 必须支持                   | `docs/PRD.md:215`（`virtual-file-table.tsx` 使用虚拟滚动） |

## 测量方法

```bash
pnpm build
E2E_PERF=1 E2E_MOCK_CLOUD=1 E2E_TMP_DIR=.tmp \
E2E_ELECTRON_ARGS="--no-sandbox --disable-gpu" \
pnpm exec playwright test tests/e2e/performance.spec.ts --reporter=list
```

真实云端的 1000 对象实测（没有 Mock 的网络延迟，覆盖完整链路）：

```bash
E2E_REAL_CLOUD_PERF=1 E2E_REAL_BUCKET=<测试桶> E2E_PERF_PROVIDER=qiniu \
E2E_QINIU_ACCESS_KEY=... E2E_QINIU_SECRET_KEY=... \
pnpm exec playwright test tests/e2e/real-cloud-performance.spec.ts --reporter=list
```

用例会先在桶里创建 `perf-<runId>/` 下的 1000 个小文件（走应用自己的上传通道），量完再删除；请用专门的测试桶。`E2E_PERF_PROVIDER` 可取 `qiniu` / `aliyun-oss` / `aws-s3`。

- **冷启动**：连续启动 5 次，每次在渲染进程挂载完成后读取主进程的 `process.uptime()`，取中位数。用例同时记录「窗口对象已创建」与「主界面可交互」两个时间点，差值即应用自身成本。
- **1000 对象**：Mock Provider 通过 `E2E_MOCK_SEED_OBJECTS=1000` 一次性灌入 1000 个对象，先预热一次排除灌数据开销，再测量 `listObjects` 的 IPC 往返，以及从点击存储桶到首行渲染的耗时。
- 用例默认跳过（`E2E_PERF=1` 才运行），避免把共享 runner 的抖动变成发布阻断项；`Cross-platform E2E` 工作流里以 advisory 步骤运行并保留日志。

## 最近一次结果

环境：Windows 10 Pro 19045、x64、Electron 39.2.6、火绒 HIPS 常驻、`--no-sandbox --disable-gpu`（该机 Chromium 沙箱不可用），2026-12-05。

### 冷启动

| 运行       | 窗口对象创建 | 主界面可交互 |
| ---------- | ------------ | ------------ |
| 1          | 1171 ms      | 1291 ms      |
| 2          | 1173 ms      | 1293 ms      |
| 3          | 1180 ms      | 1297 ms      |
| 4          | 1449 ms      | 1590 ms      |
| 5          | 1596 ms      | 1740 ms      |
| **中位数** | **1180 ms**  | **1297 ms**  |

主进程启动标记（`process.uptime()`，单次；标记是临时插桩，测量后已移除）：

| 阶段                                              | 改造前   | 改造后   |
| ------------------------------------------------- | -------- | -------- |
| 主进程模块加载完成（`imports-done`）              | 2044 ms  | 265 ms   |
| `app.whenReady()`（`app-ready`）                  | 2309 ms  | 542 ms   |
| 服务与 IPC 注册完成（`services-init`）            | 2315 ms  | 547 ms   |
| 主窗口对象创建完成（`window-created`）            | 2441 ms  | 655 ms   |
| 首帧可见（`ready-to-show`）                       | 2917 ms  | —        |

### 1000 个对象

| 运行 | `listObjects` IPC | 点击存储桶 → 首行渲染 |
| ---- | ----------------- | --------------------- |
| 1    | 9 ms              | 108 ms                |
| 2    | 9 ms              | 110 ms                |
| 3    | 10 ms             | 113 ms                |

## 解读

- 冷启动的绝大部分耗时在 **Electron 进程启动本身**：应用代码从窗口创建到主界面可交互只增加约 **120ms**（渲染进程解析、React 挂载、账户/设置首屏查询）。
- 2026-12-05 做了一次主进程懒加载优化，把模块加载阶段从 2044ms 降到 265ms，冷启动中位数从 2970ms 降到 1297ms：
  - `src/main/providers/registry.ts` 改为按需 `import()` 服务商 SDK（qiniu / ali-oss / @aws-sdk/client-s3 合计约 1.2s）；
  - 七牛断点续传目录拆到 `src/main/providers/qiniu-resume-directory.ts`，启动时不再加载七牛 SDK；
  - `electron-updater` 改为第一次检查更新时才加载（`src/main/services/update-service.ts`）。
- 1000 个对象列表的应用侧成本是百毫秒级，远低于 3s；虚拟滚动避免了 1000 行 DOM 的渲染压力。
- 局限：Mock Provider 没有网络延迟，1000 对象的数字只覆盖 IPC + 渲染；真实云端还要加上列举请求的往返时间（PRD 允许排除服务商异常，但正常网络时间应计入）。真实账号复测用 `tests/e2e/real-cloud-performance.spec.ts`（1000 对象，需 `E2E_REAL_CLOUD_PERF=1`）与 `tests/e2e/real-cloud.spec.ts` / `real-cloud-ui.spec.ts` 的凭证通道。
- 若要继续压缩冷启动，可把设置/帮助/任务中心等对话框改为按需加载、或拆分 renderer 首屏 chunk；当前中位数 1.3s，余量充足。

