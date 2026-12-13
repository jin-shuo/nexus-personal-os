import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { uid } from '@/lib/utils'

/**
 * 工具箱 · 常用站点。
 *
 * 独立于主数据（nexus-data）单独持久化：这些只是书签，进主数据会连带
 * 影响备份校验、导入兼容与隐私清洗规则，代价远大于收益。
 */
export interface SiteLink {
  id: string
  name: string
  url: string
  /** 分组名，空串表示未分组 */
  group: string
  note: string
  createdAt: string
}

interface LinksState {
  links: SiteLink[]
  /** 首次进入时是否已灌入预置站点（用户删空后不再回填） */
  seeded: boolean
  addLink: (link: Omit<SiteLink, 'id' | 'createdAt'>) => void
  updateLink: (id: string, patch: Partial<Omit<SiteLink, 'id' | 'createdAt'>>) => void
  removeLink: (id: string) => void
  /** 删空后的兜底：把预置站点放回来 */
  restorePresets: () => void
  markSeeded: () => void
}

export const PRESET_LINKS: Omit<SiteLink, 'id' | 'createdAt'>[] = [
  {
    name: 'zhihuishu-autofill',
    url: 'https://github.com/jin-shuo/zhihuishu-autofill',
    group: '我做的工具',
    note: '智慧树答题自动化 · 纯 UI 坐标点击，Python 标准库零依赖',
  },
  {
    name: 'zhihuishu-keeper',
    url: 'https://github.com/jin-shuo/zhihuishu-keeper',
    group: '我做的工具',
    note: '网课续播守护 · 暂停自动续、弹题自动答、播完自动切',
  },
  {
    name: 'attention-ledger',
    url: 'https://github.com/jin-shuo/attention-ledger',
    group: '我做的工具',
    note: '屏幕时间核算成账 · 零依赖引擎 + 单文件看板',
  },
  {
    name: 'nexus-personal-os',
    url: 'https://github.com/jin-shuo/nexus-personal-os',
    group: '我做的工具',
    note: 'NEXUS 源码仓库（含桌面版 electron 配置）',
  },
]

function buildPresets(): SiteLink[] {
  const now = new Date().toISOString()
  return PRESET_LINKS.map((p) => ({ ...p, id: uid(), createdAt: now }))
}

export const useLinksStore = create<LinksState>()(
  persist(
    (set, get) => ({
      links: [],
      seeded: false,
      addLink: (link) =>
        set((s) => ({
          links: [{ ...link, id: uid(), createdAt: new Date().toISOString() }, ...s.links],
          seeded: true,
        })),
      updateLink: (id, patch) =>
        set((s) => ({ links: s.links.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
      removeLink: (id) => set((s) => ({ links: s.links.filter((l) => l.id !== id), seeded: true })),
      restorePresets: () => set({ links: buildPresets(), seeded: true }),
      markSeeded: () => set({ seeded: true }),
    }),
    {
      name: 'nexus-links',
      version: 1,
      onRehydrateStorage: () => (state) => {
        // 首次运行灌入预置站点；之后无论删空还是改名，都不再自动回填
        if (state && !state.seeded && state.links.length === 0) {
          state.restorePresets()
        }
      },
    },
  ),
)

/** 补全用户输入的协议：只写域名时按 https 打开 */
export function normalizeUrl(raw: string): string {
  const v = raw.trim()
  if (!v) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) return v
  if (v.startsWith('//')) return `https:${v}`
  return `https://${v}`
}

export function isValidUrl(raw: string): boolean {
  const v = normalizeUrl(raw)
  if (!v) return false
  try {
    const u = new URL(v)
    return (u.protocol === 'http:' || u.protocol === 'https:') && !!u.hostname.includes('.')
  } catch {
    return false
  }
}

export function hostOf(raw: string): string {
  try {
    return new URL(normalizeUrl(raw)).hostname.replace(/^www\./, '')
  } catch {
    return raw
  }
}
