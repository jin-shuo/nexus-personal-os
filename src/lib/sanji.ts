/**
 * 倪师三纪语料：public/sanji/corpus.json 懒加载，不进主 bundle。
 * 站点静态资源必须带 sharecode，否则返回占位页，这里显式拼上。
 */
export interface SanjiArticle {
  id: string
  title: string
  text: string
  words: number
  /** 小节标题（由语料里的 ⟦存档点⟧ 标记提取），用于阅读端导航 */
  sections?: string[]
}
export interface SanjiChapter {
  name: string
  count: number
  articles: SanjiArticle[]
}
export interface SanjiBook {
  key: string
  dir: string
  name: string
  sub: string
  chapters: SanjiChapter[]
}
export interface SanjiCorpus {
  version: number
  builtAt: string
  articleCount: number
  books: SanjiBook[]
}

let cache: Promise<SanjiCorpus> | null = null

function withShare(url: string): string {
  const code = new URLSearchParams(window.location.search).get('sharecode')
  return code ? `${url}?sharecode=${encodeURIComponent(code)}` : url
}

export function loadSanji(): Promise<SanjiCorpus> {
  if (!cache) {
    cache = fetch(withShare('/sanji/corpus.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`语料加载失败（${res.status}）`)
        return res.json() as Promise<SanjiCorpus>
      })
      .catch((err) => { cache = null; throw err })
  }
  return cache
}

/**
 * 周公解梦白话解析：独立 JSON 懒加载，只有读到该册时才拉取，不进主 bundle。
 * 结构与 corpus 一致地拼接 sharecode，否则静态资源返回占位页。
 */
export type DreamExplainMap = Record<string, { w: string; s: string; p: string; tone?: '吉' | '凶' | '平' }>

let zgjmCache: Promise<DreamExplainMap> | null = null

export function loadZgjmExplain(): Promise<DreamExplainMap> {
  if (!zgjmCache) {
    zgjmCache = fetch(withShare('/sanji/zgjm-explain.json'))
      .then((res) => {
        if (!res.ok) throw new Error(`解析加载失败（${res.status}）`)
        return res.json() as Promise<{ items: DreamExplainMap }>
      })
      .then((d) => d.items ?? {})   // 文件外层有 version/count 元信息，真正映射在 items 里
      .catch((err) => { zgjmCache = null; throw err })
  }
  return zgjmCache
}

export interface SanjiHit {
  article: SanjiArticle
  book: string
  chapter: string
  snippet: string
}

/** 标题/正文全文检索，最多返回 40 条，标题命中优先 */
export function searchSanji(corpus: SanjiCorpus, query: string): SanjiHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const hits: (SanjiHit & { score: number })[] = []
  for (const book of corpus.books) {
    for (const chapter of book.chapters) {
      for (const article of chapter.articles) {
        const titleLow = article.title.toLowerCase()
        const textLow = article.text.toLowerCase()
        const inTitle = titleLow.includes(q)
        const idx = textLow.indexOf(q)
        if (!inTitle && idx < 0) continue
        const pos = idx >= 0 ? idx : 0
        const from = Math.max(0, pos - 36)
        const snippet = (from > 0 ? '…' : '') + article.text.slice(from, pos + q.length + 70).replace(/\n/g, ' ') + '…'
        hits.push({
          article, book: book.name, chapter: chapter.name, snippet,
          score: (inTitle ? 100 : 0) + (idx >= 0 ? 1 : 0),
        })
        if (hits.length > 300) break
      }
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 40)
}

/** 概览用：不依赖语料的静态说明 */
export const SANJI_OVERVIEW = {
  intro: '倪海厦老师《天纪》《人纪》《地纪》学习资料汇编，另附古籍《周公解梦》。本站收录纯文字资料，可按分册、章节浏览，也能全文检索原文。',
  books: [
    { key: 'tianji', name: '天纪', sub: '易经体系', detail: '天机道 · 人间道 · 地脉道', desc: '六十四卦、紫微斗数、四柱命卦、堪舆风水、手相面相。', order: '可与人纪并行' },
    { key: 'renji', name: '人纪', sub: '中医五部', detail: '针灸 · 内经 · 本草 · 伤寒 · 金匮', desc: '倪师自编教材讲义与课堂扩展笔记。', order: '针灸 → 内经 → 本草 → 伤寒 → 金匮' },
    { key: 'diji', name: '地纪', sub: '未竟之作', detail: '仅存序言与开篇', desc: '倪师 2012 年辞世时尚未完成，无完整版存世。', order: '了解即可' },
    { key: 'zgjm', name: '周公解梦', sub: '古籍梦占', detail: '原书门类 27 章', desc: '佚名古籍，按天地、身体、草木、禽兽等门类逐条列出梦象断语，保留原文。', order: '随查随阅' },
  ] as const,
  notice: '本站收录内容为个人学习研究用的整理资料，版权归倪海厦老师家属及相关权利人所有；中医内容仅供学术参考，不构成诊疗建议。',
}

/**
 * 抽取正文里的存档点标题。
 *
 * 三纪语料用 `⟦存档点·标题⟧` 单独成行分节，markdown.tsx 把它渲染成
 * `.sanji-checkpoint` 节点。阅读端按这里的顺序生成小节导航，
 * 再按序号 scrollIntoView 到对应节点，所以两边的顺序必须完全一致。
 */
export function extractSections(text: string): string[] {
  const out: string[] = []
  for (const line of String(text ?? '').split('\n')) {
    const m = /^⟦存档点·(.*)⟧$/.exec(line.trim())
    if (m) out.push(m[1].trim())
  }
  return out
}
