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

/** 抖音账本汇总（days.json + deep.json），体积小，启动即取 */
export interface DouyinBundle {
  ok?: boolean
  dir?: string
  days?: unknown[]
  deep?: unknown[]
  count?: number
  latest?: string
  error?: string
}

/** 电脑用时（days.json 单文件），启动即取 */
export interface ScreentimeBundle {
  ok?: boolean
  dir?: string
  days?: unknown[]
  count?: number
  latest?: string
  error?: string
}

import type { WechatSnapshot, WechatMessage, WechatMessageQuery, WechatMessageResult } from '@/lib/wechat'

export interface NexusDesktopBridge {
  isDesktop: true
  versions: { electron: string; chrome: string; node: string }
  /** preload 在页面脚本前预取的归档快照 */
  archiveBundle: ArchiveBundle
  syncArchive: () => Promise<ArchiveBundle>
  archiveDir: () => Promise<{ dir: string }>
  pickArchiveDir: () => Promise<{ ok: boolean; dir?: string; canceled?: boolean }>
  /** preload 在页面脚本前预取的抖音账本汇总 */
  douyinBundle: DouyinBundle
  douyinItems: (date: string) => Promise<unknown[]>
  douyinDir: () => Promise<{ dir: string }>
  pickDouyinDir: () => Promise<{ ok: boolean; dir?: string; canceled?: boolean; meta?: DouyinBundle }>
  reloadDouyin: () => Promise<DouyinBundle>
  /** preload 在页面脚本前预取的电脑用时 */
  screentimeBundle: ScreentimeBundle
  reloadScreentime: () => Promise<ScreentimeBundle>
  screentimeDir: () => Promise<{ dir: string }>
  /** 浏览器窗口标题明细（网页级，桌面版本机只读） */
  screentimeTitles: () => Promise<import('@/lib/screentime').ScreentimeTitlesResult>
  /** preload 在页面脚本前预取的微信统计快照 */
  wechatBundle: WechatSnapshot
  reloadWechat: () => Promise<WechatSnapshot>
  wechatDir: () => Promise<{ dir: string }>
  /** 按日期 / 群聊 / 人查原文（桌面版本机只读） */
  wechatMessages: (query: WechatMessageQuery) => Promise<WechatMessageResult>
  saveBackup: (text: string, defaultName: string) => Promise<{
    ok: boolean; path?: string; canceled?: boolean; error?: string
  }>
  openBackup: () => Promise<{
    ok: boolean; path?: string; text?: string; size?: number; canceled?: boolean; error?: string
  }>
  appInfo: () => Promise<{
    version: string; userData: string; archiveDir: string; douyinDir: string; screentimeDir: string; wechatDir: string
    dist: string; electron: string; chrome: string
  }>
  openUserData: () => Promise<void>
}

declare global {
  interface Window {
    nexusDesktop?: NexusDesktopBridge
  }
}

export {}
