/**
 * 每日归档 → 自我空间日记
 *
 * 归档本体是 src/data/diary/*.md（由 scripts/sync-archive.mjs 从 Obsidian
 * 日记目录同步、脱敏后写入），构建时由 Vite 内联进 bundle。
 *
 * 自我空间的日记存在 localStorage 里，用户自己写的内容与归档摘要是同一份
 * 数据的两端：日记是「我写的」，归档是「每天自动沉淀的」。
 * 这个模块把归档投影成日记条目，页面据此补齐缺失的日期。
 *
 * 关键约束（避免覆盖用户内容）：
 *   · 只补「归档里有、localStorage 里没有」的日期；
 *   · 同一天用户自己写过日记 → 绝不覆盖、绝不追加；
 *   · 补进来的条目带 archiveSource 标记，与用户手写日记可区分。
 */

/** 归档日记条目（与 JournalEntry 同构，额外带来源标记） */
export interface ArchiveJournal {
  date: string
  week: string
  title: string
  content: string
}

const FILES = import.meta.glob('../data/diary/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

const WEEK_INDEX: Record<string, string> = {
  '周一': '周一', '周二': '周二', '周三': '周三', '周四': '周四',
  '周五': '周五', '周六': '周六', '周日': '周日',
}

/** 去掉 md 强调标记，保留正文（与用户手写日记的纯文本风格一致） */
function plain(s: string): string {
  return s
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .trim()
}

/**
 * 把一天的归档 md 转成日记正文。
 *
 * 正文结构与既有导入一致：
 *   索引行（当天微信消息 N 条 ｜ 微信/索引 ｜ ★）
 *   1. 分组标题
 *   条目正文 ｜ 分类 ｜ ★★★
 */
function toJournalContent(raw: string): string {
  const lines = raw.split('\n')
  const out: string[] = []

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
      out.push(`${g[1]}. ${plain(g[2])}`)
      continue
    }

    // 条目：- 正文 ｜ 分类 ｜ ★★ → 正文 ｜ 分类 ｜ ★★
    if (t.startsWith('- ')) {
      const body = t.slice(2).trim()
      if (!body) continue
      out.push(plain(body))
      continue
    }
  }

  return out.join('\n')
}

function parseDay(date: string, raw: string): ArchiveJournal | null {
  let week = ''
  const lines = raw.split('\n')
  if (lines[0]?.trim() === '---') {
    for (let i = 1; i < lines.length && lines[i].trim() !== '---'; i++) {
      if (lines[i].startsWith('星期:')) week = lines[i].slice(3).trim()
    }
  }
  const content = toJournalContent(raw)
  if (!content) return null
  return {
    date,
    week: WEEK_INDEX[week] ?? '',
    title: week ? `${date}（${week}）` : date,
    content,
  }
}

/** 全部归档日记，按日期倒序（最新在前） */
export const archiveJournals: ArchiveJournal[] = Object.entries(FILES)
  .map(([path, raw]) => {
    const m = /(\d{4}-\d{2}-\d{2})\.md$/.exec(path)
    return m ? parseDay(m[1], raw) : null
  })
  .filter((j): j is ArchiveJournal => !!j)
  .sort((a, b) => b.date.localeCompare(a.date))

/** 归档覆盖的最新日期 */
export const archiveJournalLatest = archiveJournals[0]?.date ?? ''

/**
 * 找出需要补进 localStorage 的日记。
 *
 * 注意：这里只做「归档里有哪些天」的事实陈述，
 * 不在这里判断某天是否已被用户写过——那必须由 store 决定，
 * 因为 store 才能区分「用户手写」与「内置示例」，并据此决定替换还是跳过。
 *
 * @param existingDates 用户已有的日记日期集合（仅用于粗筛，减少传输量）
 */
export function missingArchiveJournals(existingDates: Set<string>): ArchiveJournal[] {
  return archiveJournals.filter((j) => !existingDates.has(j.date))
}
