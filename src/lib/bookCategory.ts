/**
 * 藏书阁分类归一。
 *
 * 数据里的历史分类名较长（「心理学与自我疗愈」「社交与实用」「后来读的 · 玄学延伸」），
 * 标签栏会被撑成一条长带。这里把它们收敛成 5 个短分类，
 * 既不改动已有 localStorage 里的原始字段（导出仍可追溯），也不影响用户自建的分类——
 * 没登记在册的一律原样保留。
 */
export const BOOK_CATEGORIES = ['心理', '哲学', '文学', '实用', '其他'] as const

const ALIASES: Record<string, string> = {
  '心理学与自我疗愈': '心理',
  '心理学': '心理',
  '心理': '心理',
  '社交与实用': '实用',
  '实用': '实用',
  '后来读的 · 玄学延伸': '其他',
  '后来读的·玄学延伸': '其他',
  '玄学延伸': '其他',
  '其他': '其他',
}

export function bookCategory(raw?: string): string {
  const key = (raw ?? '').trim()
  if (!key) return '其他'
  return ALIASES[key] ?? key
}

/** 分类排序：已知的按 BOOK_CATEGORIES 顺序，自建分类排在后面按名称 */
export function compareCategory(a: string, b: string): number {
  const ia = (BOOK_CATEGORIES as readonly string[]).indexOf(a)
  const ib = (BOOK_CATEGORIES as readonly string[]).indexOf(b)
  if (ia === -1 && ib === -1) return a.localeCompare(b, 'zh-Hans-CN')
  if (ia === -1) return 1
  if (ib === -1) return -1
  return ia - ib
}
