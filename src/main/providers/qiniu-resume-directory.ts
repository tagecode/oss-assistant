import { tmpdir } from 'os'
import { join } from 'path'

/**
 * 七牛断点续传记录器的落盘目录。
 *
 * 单独放在这个轻量模块里，是因为 `qiniu-provider` 会加载很重的 qiniu SDK；
 * 主进程启动时只需要改目录，不应该为此把 SDK 也拉起来。
 */
let resumeDirectory = join(tmpdir(), 'oss-assistant-qiniu-resume')

export function setQiniuResumeDirectory(directory: string): void {
  resumeDirectory = directory
}

export function getQiniuResumeDirectory(): string {
  return resumeDirectory
}
