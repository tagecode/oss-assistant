# OSS Assistant — User Guide

[中文用户指南](USER_GUIDE.md)

## Getting started

### 1. Install the app

Download the installer for your platform from the [Releases](https://github.com/tagecode/oss-assistant/releases) page:

- Windows: `oss-assistant-v{version}-win-x64-setup.exe`
- macOS: `oss-assistant-v{version}-mac-{arch}.dmg`
- Linux: `oss-assistant-v{version}-linux-{arch}.AppImage` or the `.deb` package on the same page (the `.deb` is recommended)

> Ubuntu 22.04 and later ship FUSE 3 only, so the AppImage may fail with `error loading libfuse.so.2`: run `sudo apt install libfuse2` first (or `libfuse2t64` on 24.04), or install the `.deb` instead.

> Release packages are not code-signed or notarized. On macOS, click **Open Anyway** in **System Settings → Privacy & Security** on first launch; Windows may show SmartScreen (**More info → Run anyway**). The app never updates silently, so install the latest package manually from Releases. See the [unsigned build notice](UNSIGNED_BUILD.en.md).

### 2. Add a cloud account

1. After launching the app, click **Add account**
2. Enter the account name, provider, Access Key ID, and Secret Key (use **Show** to temporarily reveal what you type). The provider list is searchable and grouped into China, global, and generic S3; after selection it shows the protocol, region count, and endpoint preview
3. Fill in the region or endpoint as required by your provider
4. Click **Test connection** to verify the credentials
5. Click **Save**. The provider of an existing account cannot be changed; create a new account to switch providers

If no download domain is bound for Qiniu, downloads use the S3-compatible endpoint automatically. If a bucket domain is provided, it must be an `http(s)://` URL.

Supported providers:

| Provider                | Required fields                                                               |
| ----------------------- | ----------------------------------------------------------------------------- |
| Qiniu Kodo              | Access Key, Secret Key, region (z0 / z1 / z2); bucket domain is optional      |
| Alibaba Cloud OSS       | AccessKey ID, Secret, region                                                  |
| Tencent Cloud COS       | SecretId, SecretKey, region; bucket name must include APPID                   |
| Huawei Cloud OBS        | Access Key ID, Secret Access Key, region (S3-compatible API)                  |
| Baidu Cloud BOS         | Access Key, Secret Key, region (S3-compatible API)                            |
| Volcengine TOS          | Access Key, Secret Key, region (S3-compatible API)                            |
| Kingsoft Cloud KS3      | Access Key, Secret Key, region (S3-compatible API)                            |
| NetEase Cloud NOS       | Access Key, Secret Key, region (S3-compatible API)                            |
| Upyun USS               | S3 AccessKey, S3 SecretKey (routed by Upyun; no region or endpoint)           |
| China Mobile Ecloud EOS | Access Key, Secret Key, region (S3-compatible API)                            |
| JD Cloud OSS            | Access Key, Secret Key, region (S3-compatible API)                            |
| UCloud US3              | Access Key, Secret Key, region (S3-compatible API)                            |
| AWS S3                  | Access Key ID, Secret, region                                                 |
| S3-compatible           | Access Key, Secret, endpoint, region; enable path-style for MinIO and similar |

### 3. Browse files

1. Select an account in the left sidebar
2. Choose a bucket
3. Double-click a folder to open it
4. Use the breadcrumb bar to go up a level

### 4. Upload files

- Click **Upload** on the toolbar to pick local files, or drag files into the file list area
- A **Choose upload location** dialog appears first: it defaults to the folder you are browsing, and you can type any remote path (leave it empty for the bucket root) before the upload starts
- Track progress in the bottom status bar and the task center; when you upload several files at once, the task center also shows the overall progress of that batch

### 5. Download files

1. Select the files you want to download
2. Click **Download** on the toolbar or choose **Download** from the context menu
3. Files are saved to the last used download folder, or to the **default download path** from settings if you have never downloaded before
4. To save somewhere else: **hold `Shift`** while clicking **Download**, or press `Ctrl/Cmd + Shift + D`, then pick a folder in the dialog

> If a file with the same name already exists in the target folder, a conflict dialog appears first, offering overwrite, skip, or rename (rename is the default).

### 6. Delete files

1. Select the objects to delete
2. Click **Delete** or press `Delete`
3. Review the list in the confirmation dialog, then confirm

## Keyboard shortcuts

| Shortcut               | Action                        |
| ---------------------- | ----------------------------- |
| `Ctrl/Cmd + U`         | Upload                        |
| `Ctrl/Cmd + D`         | Download                      |
| `Ctrl/Cmd + Shift + D` | Download to a folder you pick |
| `Delete`               | Delete selection              |
| `F5`                   | Refresh current dir           |

Holding `Shift` while clicking the toolbar button also lets you pick the download folder.

## Task center

Open or close the task center sidebar in either way:

- Click the task list icon in the top bar (a badge shows the count when tasks are running)
- Click the task summary in the bottom status bar

In the task center you can:

- View upload/download progress, speed, and estimated time remaining
- See overall progress for batches (files created by one action), with the completed count and combined percentage
- See task status: queued, running, success, failed, cancelled
- Cancel running tasks
- Retry failed tasks
- Clear completed records

## Settings

Open **Settings** from the icon in the top-right corner to configure:

- Theme: system / light / dark
- Default download path
- Upload/download concurrency (1–10)
- Operation log retention (days)
- Check for updates on startup
- Click “Check now” to check manually; when a new version is found, follow the notice to download it from GitHub Releases

### Credential storage (Linux)

Account credentials are encrypted with the system keyring by default. If the system has no
usable keyring (for example a minimal desktop without `gnome-keyring` / `kwallet`), the app
cannot store credentials securely and Settings will say so.

You can then choose **Use an in-memory key instead** to keep working, but note:

- An in-memory key is **not protected by the system keyring** — any program that can read
  your user data directory can recover the credentials
- Turning the option off makes accounts saved with that key unreadable (delete and re-add them)
- Installing and unlocking a system keyring is the better fix

## Help & diagnostics

Open **Help** from the icon in the top-right corner to:

- Read common error explanations
- View provider setup guides
- Export redacted diagnostic logs (for troubleshooting)

## Security

- Credentials are stored locally using OS encryption—not in plaintext
- Diagnostic logs and error messages are redacted
- Rotate your cloud Access Keys regularly

## FAQ

**Connection test failed?**
Verify the Access Key, that the region matches your bucket, and that the network can reach the provider.

**Uploads are slow?**
Increase concurrency in Settings; also check your network and provider rate limits.

**No buckets listed?**
Ensure the account has permission to list and read the buckets you expect.
