import rawDays from '@/data/douyin/days.json'

/** 当日视频明细：标题/作者/链接为用户明确要求保留，按天懒加载 */
export interface DouyinItem {
  title: string
  author: string
  url: string
  /** 片长（秒） */
  duration: number
  /** 停留（秒）；null 表示未知（图文或无前后记录） */
  dwell: number | null
  /** 观看时刻 HH:MM */
  watchedAt: string
  category: string
  tier: string
  digg: number
  comment: number
  share: number
  collect: number
  tags: string[]
}

export interface DouyinDay {
  date: string
  week: string
  totalItems: number
  totalMinutes: number
  medianDwell: number
  swipeRate: number
  deepMinutes: number
  score: number
  grade: string
  gradeColor: string
  sessions: number
  longestSession: number
  weakDim: string
  weak: string
  strongDim: string
  strong: string
  summary: string[]
  tiers: { name: string; minutes: number }[]
  categories: { name: string; minutes: number }[]
  /** 48 个 30 分钟格，从 00:00 起 */
  heat: number[]
  /** 是否有视频明细文件（public/douyin/items-YYYY-MM-DD.json） */
  hasItems?: boolean
  itemCount?: number
}

/**
 * 桌面版（exe）：preload 在页面脚本前把本地账本目录的 days.json / deep.json 读好，
 * 挂在 window.nexusDesktop.douyinBundle 上。有它就用本地，否则用打包快照 ——
 * 这样 WorkBuddy 每天跑完同步，exe 下次打开就是新数据，不用重新打包。
 */
interface InjectedDouyin {
  ok?: boolean
  days?: unknown[]
  deep?: unknown[]
}

const injectedDouyin = (globalThis as { nexusDesktop?: { douyinBundle?: InjectedDouyin } })
  .nexusDesktop?.douyinBundle

const localDays =
  injectedDouyin?.ok && Array.isArray(injectedDouyin.days) ? injectedDouyin.days : null

/** 本地账本是否生效（设置页据此显示数据来源） */
export const douyinFromLocal = !!localDays

/** 同步脚本按日期升序写入，这里统一倒序（最新在前） */
export const douyinDays: DouyinDay[] = ((localDays ?? rawDays) as unknown as DouyinDay[])
  .slice()
  .sort((a, b) => b.date.localeCompare(a.date))

/** 深度吸收索引：本地有就用本地的，页面拿不到时再走打包进来的 deep.json */
export const injectedDeep: unknown[] | null =
  injectedDouyin?.ok && Array.isArray(injectedDouyin.deep) && injectedDouyin.deep.length
    ? injectedDouyin.deep
    : null

/**
 * 明细文件放在 src/data/douyin/items/，用 import.meta.glob 生成独立 chunk，
 * 展开某天时按需 import。
 *
 * 为什么不用 public/ + fetch：静态资源必须带 sharecode，且部分网络环境
 * （代理、内置浏览器、缓存）会拦到 403 占位页，导致明细永远加载不出来。
 * 走打包资源由 JS 自身发起，不受这些因素影响。
 */
const itemModules = import.meta.glob<{ default: DouyinItem[] }>('../data/douyin/items/*.json')

const itemsCache = new Map<string, Promise<DouyinItem[]>>()

/** 懒加载某天的视频明细，带内存缓存；失败时抛出以便页面提示 */
export function loadDouyinItems(date: string): Promise<DouyinItem[]> {
  const cached = itemsCache.get(date)
  if (cached) return cached

  // 桌面版优先问本地账本目录，读不到再退回打包进来的 chunk
  const desktop = (globalThis as { nexusDesktop?: { douyinItems?: (d: string) => Promise<unknown[]> } })
    .nexusDesktop

  const key = `../data/douyin/items/${date}.json`
  const loader = itemModules[key]

  const fromDisk = desktop?.douyinItems
    ? desktop.douyinItems(date)
        .then((items) => (Array.isArray(items) ? (items as DouyinItem[]) : []))
        .catch(() => null)
    : Promise.resolve(null)

  const p = fromDisk.then((items) => {
    if (items && items.length) return items
    if (!loader) throw new Error(`未收录 ${date} 的明细`)
    return loader().then((m) => (Array.isArray(m?.default) ? m.default : []))
  })
    .catch((e) => {
      itemsCache.delete(date) // 失败不缓存，便于用户点重试
      throw e instanceof Error ? e : new Error(String(e))
    })

  itemsCache.set(date, p)
  return p
}

/**
 * 视频主旨与解析：按天一个 JSON，走 import.meta.glob 打包成独立 chunk。
 * 内容为「基于标题/标签/作者/分类的推断解读」，不含观看时间与链接，
 * 因此可随源码公开；真正的观看流水仍在被 gitignore 的 items/ 与 public/ 中。
 */
export interface VideoInsight {
  gist: string
  analysis: string
}

const insightModules = import.meta.glob<{ default: Record<string, VideoInsight> }>('../data/douyin-insights/*.json')
const insightCache = new Map<string, Promise<Record<string, VideoInsight>>>()

/** 懒加载某天的视频解析；没有则返回空对象，不影响明细正常显示 */
export function loadDouyinInsights(date: string): Promise<Record<string, VideoInsight>> {
  const cached = insightCache.get(date)
  if (cached) return cached
  const key = `../data/douyin-insights/${date}.json`
  const loader = insightModules[key]
  if (!loader) {
    const p = Promise.resolve({} as Record<string, VideoInsight>)
    insightCache.set(date, p)
    return p
  }
  const p = loader()
    .then((m) => (m?.default && typeof m.default === 'object' ? m.default : {}))
    .catch(() => ({}))
  insightCache.set(date, p)
  return p
}

export function fmtDuration(minutes: number): string {
  const v = Math.round(minutes || 0)
  if (v < 60) return `${v} 分钟`
  const h = Math.floor(v / 60)
  const rest = v % 60
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
}
