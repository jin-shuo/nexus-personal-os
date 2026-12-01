/**
 * 每日归档解析
 *
 * 数据源是 src/data/diary/*.md（由 scripts/sync-archive.mjs 从 Obsidian
 * 日记目录同步、脱敏后写入），构建时由 Vite 直接内联进 bundle。
 * 不进 localStorage：这是一份只读投影，不会和用户自己记录的数据互相覆盖。
 *
 * 一份数据、两种形态：
 *   · archiveDays —— 结构化（分组 / 条目 / 分类 / 星级），供日记页做富呈现；
 *   · archiveJournals —— 纯文本正文，供写进 localStorage 当日记正文。
 * 两者由同一个解析器产出，不会各写一套规则导致漂移。
 */

export interface ArchiveItem {
  text: string
  category: string
  stars: number
}

export interface ArchiveGroup {
  no: number
  title: string
  items: ArchiveItem[]
}

export interface ArchiveDay {
  date: string
  week: string
  groups: ArchiveGroup[]
  /** 无分类的索引行，例如「当天微信消息 62 条」 */
  index: string[]
  /** 条目总数，列表用 */
  count: number
  /** 纯文本正文，写进日记用 */
  content: string
}

const FILES = import.meta.glob('../data/diary/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** 去掉 md 强调标记，保留正文 */
function plain(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim()
}

function parseItem(raw: string): ArchiveItem | null {
  const parts = raw.split(/\s*[｜|]\s*/)
  const text = (parts[0] ?? '').replace(/\*\*/g, '').trim()
  if (!text) return null
  const last = parts.at(-1) ?? ''
  const stars = (last.match(/★/g) ?? []).length
  // 早几天的日记没有分组标题，条目前面带 **小标题**：，这种也算类别
  const category = parts.length > 2 || stars > 0 ? (parts[1] ?? '').trim() : ''
  return { text, category, stars }
}

/**
 * 解析一天的归档 md。
 *
 * 一次遍历同时产出两样东西：
 *   · groups/index/count —— 结构化，用于富呈现；
 *   · content —— 纯文本正文，写进日记 localStorage。
 */
function parseDay(date: string, raw: string): ArchiveDay | null {
  const lines = raw.split('\n')
  let week = ''
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length && lines[i].trim() !== '---'; i++) {
      if (lines[i].startsWith('星期:')) week = lines[i].slice(3).trim()
    }
  }

  const groups: ArchiveGroup[] = []
  const index: string[] = []
  const textLines: string[] = []
  let cur: ArchiveGroup | null = null
  let count = 0

  for (const line of lines) {
    const t = line.trim()
    if (!t) continue
    if (t === '---') continue
    if (t.startsWith('日期:') || t.startsWith('星期:') || t.startsWith('类型:')) continue
    if (t.startsWith('### ')) continue
    // 双链导航行不作为日记内容
    if (/^(上一篇|下一篇)[:：]/.test(t)) continue

    // 分组标题：**1. 标题** → 1. 标题
    const g = /^\*\*(\d+)\.\s*(.+?)\*\*$/.exec(t)
    if (g) {
      const title = g[2].trim()
      cur = { no: Number(g[1]), title, items: [] }
      groups.push(cur)
      textLines.push(`${g[1]}. ${plain(title)}`)
      continue
    }

    if (!t.startsWith('- ')) continue
    const body = t.slice(2).trim()
    if (!body) continue
    const item = parseItem(body)
    if (!item) continue
    count++

    // 正文行保留原始的「正文 ｜ 分类 ｜ ★★」形态
    textLines.push(plain(body))

    // 「当天微信消息 N 条 ｜ 微信/索引 ｜ ★」这类是日期索引，不是事件条目
    if (!item.category || /索引$/.test(item.category)) {
      index.push(item.text)
      continue
    }
    if (!cur) {
      cur = { no: 0, title: '', items: [] }
      groups.push(cur)
    }
    cur.items.push(item)
  }

  const content = textLines.join('\n')
  if (!content) return null
  return { date, week, groups, index, count, content }
}

/** 按日期倒序（最新在前） */
export const archiveDays: ArchiveDay[] = Object.entries(FILES)
  .map(([path, raw]) => {
    const m = /(\d{4}-\d{2}-\d{2})\.md$/.exec(path)
    return m ? parseDay(m[1], raw) : null
  })
  .filter((d): d is ArchiveDay => !!d)
  .sort((a, b) => b.date.localeCompare(a.date))

export const archiveLatest = archiveDays[0]?.date ?? ''

/** 按日期查归档，缺失返回 null */
export function getArchiveDay(date: string): ArchiveDay | null {
  return archiveDays.find((d) => d.date === date) ?? null
}

/** 日记形态：写入 localStorage 的正文 */
export interface ArchiveJournal {
  date: string
  week: string
  title: string
  content: string
}

export const archiveJournals: ArchiveJournal[] = archiveDays.map((d) => ({
  date: d.date,
  week: d.week,
  title: d.week ? `${d.date}（${d.week}）` : d.date,
  content: d.content,
}))

export const archiveJournalLatest = archiveJournals[0]?.date ?? ''
