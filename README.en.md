# OSS Assistant

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/tagecode/oss-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/tagecode/oss-assistant/actions/workflows/ci.yml)

[中文 README](README.md)

A cross-platform desktop app for object storage management. Manage accounts, buckets, and files for Qiniu Kodo, Alibaba Cloud OSS, Tencent Cloud COS, Huawei Cloud OBS, Baidu Cloud BOS, Volcengine TOS, Kingsoft Cloud KS3, NetEase Cloud NOS, Upyun USS, China Mobile Ecloud EOS, JD Cloud OSS, UCloud US3, AWS S3, and S3-compatible services in one place—with upload, download, delete, and transfer progress tracking.

## Features

- **Multi-cloud in one app** — Qiniu Kodo, Alibaba Cloud OSS, Tencent Cloud COS, Huawei Cloud OBS, Baidu Cloud BOS, Volcengine TOS, Kingsoft Cloud KS3, NetEase Cloud NOS, Upyun USS, China Mobile Ecloud EOS, JD Cloud OSS, UCloud US3, AWS S3, S3-compatible storage
- **Account management** — Add, edit, and remove accounts; connection test; credentials encrypted locally
- **File browser** — Bucket list, folder navigation, breadcrumbs, virtual scrolling for large directories
- **File transfers** — Upload (including drag-and-drop, with a destination path of your choice), download, delete; multi-select and context menu. Large files upload in parts and resume from the last completed part, with exponential backoff on throttling and network errors
- **Task center** — Live and per-batch progress, speed, and ETA; filter by type and status; cancel, retry, and clear completed tasks
- **Settings** — Theme, Chinese/English UI, default download path, transfer concurrency, log retention
- **Help & diagnostics** — Common errors, provider setup guides, redacted diagnostic log export
- **Security** — Renderer isolation, IPC allowlist, no plaintext secrets on disk

## Supported platforms

| Platform      | Package format          |
| ------------- | ----------------------- |
| Windows 10/11 | `.exe` (NSIS installer) |
| macOS 12+     | `.dmg`                  |
| Linux         | `.AppImage`, `.deb`     |

## Download

Get installers for your platform from [Releases](https://github.com/tagecode/oss-assistant/releases).

| Platform | Example filename                          |
| -------- | ----------------------------------------- |
| Windows  | `oss-assistant-v1.4.0-win-x64-setup.exe`  |
| macOS    | `oss-assistant-v1.4.0-mac-arm64.dmg`      |
| Linux    | `oss-assistant-v1.4.0-linux-x86_64.AppImage` |

> **Unsigned builds**: Release packages are not code-signed or notarized. On macOS, allow the app in **System Settings → Privacy & Security** on first launch; Windows may show a SmartScreen warning. The app never downloads or installs updates silently, so download and install the new package manually from Releases. See the [unsigned build notice](docs/UNSIGNED_BUILD.en.md).

For detailed usage, see the [User Guide](docs/USER_GUIDE.en.md).

## Screenshots

<!-- Add screenshots after release -->
<!-- ![Main window](docs/images/screenshot-main.png) -->

## Tech stack

- **Desktop**: Electron + electron-vite
- **Frontend**: React 19, TypeScript, Tailwind CSS, shadcn/ui
- **State & forms**: TanStack Query, Zustand, React Hook Form, Zod
- **Cloud SDKs**: qiniu, ali-oss, cos-nodejs-sdk-v5, @aws-sdk/client-s3
- **Testing**: Vitest, Testing Library, Playwright
- **Packaging**: electron-builder

## Development

### Requirements

- Node.js 20+
- pnpm 9+

### Install dependencies

```bash
pnpm install
```

### Run locally

```bash
pnpm dev
```

> On some Windows hosts (security-suite HIPS, restricted accounts, broken AppContainer ACLs, ...) Chromium's sandbox cannot initialise and Electron exits with `STATUS_BREAKPOINT (0x80000003)`. `pnpm dev` catches that exit code, retries once with `--noSandbox`, and prints a warning. Run `pnpm dev:strict` to require the full sandbox. Preview builds use `pnpm start` / `pnpm start:strict`.

### Build

```bash
# Typecheck + production build
pnpm build

# Platform packages (run build first)
pnpm build:win    # Windows
pnpm build:mac    # macOS
pnpm build:linux  # Linux
```

### Code quality

```bash
pnpm typecheck   # TypeScript
pnpm lint        # ESLint
pnpm format      # Prettier
```

### Tests

```bash
pnpm test              # Unit + component tests
pnpm test:coverage     # Same, with coverage report and thresholds (runs in CI)
pnpm test:unit         # Main-process unit tests only
pnpm test:component    # Renderer component tests only
```

**CI pipeline**: lint → typecheck → unit/component tests with coverage → production build → E2E. CI and `Build & Release` share `.github/actions/verify`, so an E2E failure blocks both day-to-day CI and releases.

**E2E (local)**:

```bash
pnpm build
pnpm exec playwright install-deps chromium
E2E_MOCK_CLOUD=1 pnpm test:e2e
```

On a headless Linux box just run `bash scripts/ci-run-e2e.sh` — it wraps the run in `xvfb`.
See [tests/e2e/README.md](tests/e2e/README.md) for details.

## Project layout

```text
oss-assistant/
├── src/
│   ├── main/           # Electron main process: IPC, services, cloud providers
│   ├── preload/        # Preload script and typed API
│   ├── renderer/       # React UI
│   └── shared/         # Types shared by main and renderer
├── tests/
│   ├── unit/           # Unit tests
│   ├── component/      # Component tests
│   └── e2e/            # Playwright end-to-end tests
├── .github/workflows/  # CI and release workflows
└── docs/               # Product docs and user guide
```

## Auto-update

The app uses [electron-updater](https://www.electron.build/auto-update) to check GitHub Releases for new versions:

- Update feed: `https://github.com/tagecode/oss-assistant/releases`
- Config: `electron-builder.yml` and `dev-app-update.yml` (`provider: github`)
- With “Check for updates on startup” enabled, the app checks for new releases at launch; you can also click “Check now” in Settings

> Release packages are not signed or notarized, so the app **never downloads or installs updates silently**. When a new version is found, it shows a notice with a “Download” button that opens the matching GitHub Release for a manual download. Version checks on macOS rely on `latest-mac.yml`, which CI uploads with each build. If a check fails, download the package from Releases manually. See the [unsigned build notice](docs/UNSIGNED_BUILD.en.md).

## Release

Push a tag that matches `package.json` to trigger GitHub Actions build and publish:

```bash
git tag v1.0.0
git push origin v1.0.0
```

See [docs/RELEASE_CHECKLIST.md](docs/RELEASE_CHECKLIST.md) before releasing.

## Security

- Cloud credentials are stored locally using OS encryption—not written in plaintext to config files
- The renderer talks to the main process only through allowlisted preload APIs; it cannot access Node.js directly
- Exported diagnostic logs are redacted and do not contain Access Key / Secret Key values
- Protect the app data directory on your machine and rotate cloud access keys regularly

## Contributing

Issues and pull requests are welcome. Before submitting:

1. Ensure `pnpm typecheck`, `pnpm lint`, and `pnpm test` all pass
2. Add tests for new features or fixes when applicable
3. Follow existing code style and project structure

## Documentation

- [User Guide](docs/USER_GUIDE.en.md)
- [Release checklist](docs/RELEASE_CHECKLIST.md)
- [Performance baseline](docs/PERFORMANCE.md)
- [Unsigned build notice](docs/UNSIGNED_BUILD.en.md)
- [Extending storage providers](docs/PROVIDER_EXTENSION.en.md)
- [Changelog](CHANGELOG.md)

## License

This project is licensed under the [MIT License](LICENSE).
