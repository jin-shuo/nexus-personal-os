import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { uid } from '@/lib/utils'

/**
 * NEXUS DIY 自定义配置。
 *
 * 独立于主数据（nexus-data）单独持久化到 nexus-diy：
 *   - 导航显隐 / 改名 / 排序
 *   - 首页卡片显隐 / 排序
 *   - 自定义模块（用户自己加的页签）
 *   - 字段自定义（AI 履历 / 藏书 可加自定义字段）
 *
 * 这些是「软件长相」的配置，不是用户记录的内容，所以不进主数据、
 * 不进备份校验、不参与隐私清洗。换机重装后想找回，导出这个 localStorage 键即可。
 */

export type CardKey = 'tasks' | 'ongoing' | 'spaces'
export type FieldTarget = 'aiModels' | 'books'

export interface FieldDef {
  id: string
  target: FieldTarget
  name: string
  /** 字段类型先只做文本，未来可扩展 */
  type: 'text'
}

export interface CustomModule {
  id: string
  key: string
  label: string
  /** 单个 emoji 或 1-2 字，作为导航图标 */
  icon: string
  /** 页面正文，支持 Markdown 子集（标题/列表/粗体/链接） */
  content: string
  createdAt: string
}

interface DiyState {
  /** 导航项顺序（Page key）。没列出的项排在末尾，用默认顺序 */
  navOrder: string[]
  /** 隐藏的导航项 key */
  navHidden: string[]
  /** 导航项改名：key -> 新名字 */
  navNames: Record<string, string>
  /** 首页卡片顺序 */
  cardOrder: CardKey[]
  /** 隐藏的首页卡片 */
  cardHidden: CardKey[]
  /** 自定义字段定义 */
  fields: FieldDef[]
  /** 用户自建模块 */
  modules: CustomModule[]

  setNavOrder: (order: string[]) => void
  toggleNav: (key: string) => void
  renameNav: (key: string, name: string) => void
  moveNav: (key: string, dir: -1 | 1) => void
  setCardOrder: (order: CardKey[]) => void
  toggleCard: (key: CardKey) => void
  moveCard: (key: CardKey, dir: -1 | 1) => void
  addField: (target: FieldTarget, name: string) => void
  removeField: (id: string) => void
  renameField: (id: string, name: string) => void
  addModule: (m: Pick<CustomModule, 'label' | 'icon' | 'content'>) => void
  updateModule: (id: string, patch: Partial<Pick<CustomModule, 'label' | 'icon' | 'content'>>) => void
  removeModule: (id: string) => void
  resetAll: () => void
}

export const DEFAULT_CARD_ORDER: CardKey[] = ['tasks', 'ongoing', 'spaces']

export const useDiyStore = create<DiyState>()(
  persist(
    (set) => ({
      navOrder: [],
      navHidden: [],
      navNames: {},
      cardOrder: [...DEFAULT_CARD_ORDER],
      cardHidden: [],
      fields: [],
      modules: [],

      setNavOrder: (order) => set({ navOrder: order }),
      toggleNav: (key) => set((s) => ({
        navHidden: s.navHidden.includes(key)
          ? s.navHidden.filter((k) => k !== key)
          : [...s.navHidden, key],
      })),
      renameNav: (key, name) => set((s) => ({
        navNames: { ...s.navNames, [key]: name },
      })),
      moveNav: (key, dir) => set((s) => {
        const order = [...s.navOrder]
        const i = order.indexOf(key)
        const j = i + dir
        if (i < 0 || j < 0 || j >= order.length) return s
        ;[order[i], order[j]] = [order[j], order[i]]
        return { navOrder: order }
      }),
      setCardOrder: (order) => set({ cardOrder: order }),
      toggleCard: (key) => set((s) => ({
        cardHidden: s.cardHidden.includes(key)
          ? s.cardHidden.filter((k) => k !== key)
          : [...s.cardHidden, key],
      })),
      moveCard: (key, dir) => set((s) => {
        const order = [...s.cardOrder]
        const i = order.indexOf(key)
        const j = i + dir
        if (i < 0 || j < 0 || j >= order.length) return s
        ;[order[i], order[j]] = [order[j], order[i]]
        return { cardOrder: order }
      }),
      addField: (target, name) => set((s) => ({
        fields: [...s.fields, { id: uid(), target, name: name.trim(), type: 'text' }],
      })),
      removeField: (id) => set((s) => ({ fields: s.fields.filter((f) => f.id !== id) })),
      renameField: (id, name) => set((s) => ({
        fields: s.fields.map((f) => f.id === id ? { ...f, name: name.trim() } : f),
      })),
      addModule: (m) => set((s) => {
        const base = (m.label || '自定义模块').replace(/[^\w\u4e00-\u9fa5]/g, '').slice(0, 12) || 'custom'
        let key = `custom-${base}`
        let n = 2
        while (s.modules.some((x) => x.key === key)) key = `custom-${base}-${n++}`
        return {
          modules: [...s.modules, {
            id: uid(), key, label: m.label, icon: m.icon || '🧩',
            content: m.content || '', createdAt: new Date().toISOString(),
          }],
        }
      }),
      updateModule: (id, patch) => set((s) => ({
        modules: s.modules.map((m) => m.id === id ? { ...m, ...patch } : m),
      })),
      removeModule: (id) => set((s) => ({ modules: s.modules.filter((m) => m.id !== id) })),
      resetAll: () => set({
        navOrder: [], navHidden: [], navNames: {},
        cardOrder: [...DEFAULT_CARD_ORDER], cardHidden: [], fields: [], modules: [],
      }),
    }),
    { name: 'nexus-diy' },
  ),
)

/** 取某类目的自定义字段 */
export function fieldsFor(target: FieldTarget, fields: FieldDef[]): FieldDef[] {
  return fields.filter((f) => f.target === target)
}
