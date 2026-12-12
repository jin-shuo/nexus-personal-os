/**
 * 桌面版（Electron preload）注入的桥接接口。
 * 网页版没有 window.nexusDesktop，所有调用点都要写「有则用、无则回落浏览器」。
 */

export interface ArchiveBundle {
  ok?: boolean
  dir?: string
  items?: { date: string; md: string }[]
  count?: number
  latest?: string
  error?: string
}

export interface NexusDesktopBridge {
  isDesktop: true
  versions: { electron: string; chrome: string; node: string }
  /** preload 在页面脚本前预取的归档快照 */
  archiveBundle: ArchiveBundle
  syncArchive: () => Promise<ArchiveBundle>
  archiveDir: () => Promise<{ dir: string }>
  pickArchiveDir: () => Promise<{ ok: boolean; dir?: string; canceled?: boolean }>
  saveBackup: (text: string, defaultName: string) => Promise<{
    ok: boolean; path?: string; canceled?: boolean; error?: string
  }>
  openBackup: () => Promise<{
    ok: boolean; path?: string; text?: string; size?: number; canceled?: boolean; error?: string
  }>
  appInfo: () => Promise<{
    version: string; userData: string; archiveDir: string; dist: string; electron: string; chrome: string
  }>
  openUserData: () => Promise<void>
}

declare global {
  interface Window {
    nexusDesktop?: NexusDesktopBridge
  }
}

export {}
