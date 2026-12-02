/**
 * 一次性脚本：把本地《倪师三纪》Obsidian 库转成站点懒加载语料。
 * 纯文本，不带图片/PDF；图片语法直接剔除，避免留死链。
 * 源：C:/Users/Administrator/Desktop/玄学/倪海厦三纪
 * 出：public/sanji/corpus.json（运行时 fetch，不进主 bundle）
 *
 * 语料会先经过 scripts/lib/sanji-formalize.mjs 的书面化改写：
 * 去掉课堂互动语与语气词、长段细分、术语高亮、插入存档点。
 * **源文件不改动**，改写只发生在站点这一侧。
 *
 * 例外：古籍册（mode:'classic'，如《周公解梦》）不走 formalize——
 * 那是给课堂讲义设计的口语清理，套到古文上会误伤字句。古籍按 ## 门类
 * 直接拆成「一章一篇」，原列表逐条保留。
 */
import fs from 'node:fs'
import path from 'node:path'
import { formalize } from './lib/sanji-formalize.mjs'

const SRC = 'C:/Users/Administrator/Desktop/玄学/倪海厦三纪'
const OUT = path.resolve('public/sanji/corpus.json')

const BOOKS = [
  { key: 'tianji', dir: '天纪', name: '天纪', sub: '易经体系 · 天机道 / 人间道 / 地脉道' },
  { key: 'renji', dir: '人纪', name: '人纪', sub: '中医五部 · 针灸 / 内经 / 本草 / 伤寒 / 金匮' },
  { key: 'diji', dir: '地纪', name: '地纪', sub: '未竟之作 · 仅存序言与开篇' },
  { key: 'zgjm', dir: '周公解梦', name: '周公解梦', sub: '古籍梦占 · 原书门类 27 章', mode: 'classic' },
]

function clean(text) {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')                           // 统一换行，去掉行尾 \r
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')            // 图片整体剔除
    .replace(/\[([^\]]+)\]\([^)]*\.pdf\)/gi, '$1（原版 PDF 未收录）')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')          // 其它链接留文字
    .replace(/<[^>]+>/g, '')                           // 残留 html 标签
    // Markdown 标题统一降级为 h3：渲染器只认 h1-h3，原文的 #### 会原样漏出成字面量。
    // 篇标题已在阅读区单独展示，这里全部作为正文内小标题，靠局部样式着强调色。
    // '>' 引用保留，渲染器会渲染成带边框的引用块（本身即着重）。
    .replace(/^#{2,6}\s+/gm, '### ')
    .replace(/\*\*/g, '')                              // 去掉零散的 ** 标记（语料里多为误写）
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * 古籍册解析：按 Markdown 的 ## 二级标题切章，一章一篇。
 * 不做书面化改写、不做 clean() 的标题降级——古文原样保留，
 * 列表由前端渲染器原生支持。首篇（题诗等引言）归入「题解」章。
 */
function buildClassicBook(book) {
  const root = path.join(SRC, book.dir)
  const chapters = []
  let articleCount = 0
  if (!fs.existsSync(root)) return { ...book, chapters: [] }

  const files = walk(root, root).sort((a, b) => a.rel.localeCompare(b.rel, 'zh-CN'))
  for (const f of files) {
    const raw = fs.readFileSync(f.full, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    const lines = raw.split('\n')
    // 按 ## 切块；H1 书名行略去，书前引言归入「题解」，题诗并入其中
    const rawBlocks = []
    let cur = { title: '题解', lines: [] }
    for (const ln of lines) {
      const h = /^##\s+(.+)$/.exec(ln.trim())
      if (h) {
        if (cur.lines.some((l) => l.trim())) rawBlocks.push(cur)
        cur = { title: h[1].trim(), lines: [] }
      } else if (!/^#\s/.test(ln.trim())) {
        cur.lines.push(ln)
      }
    }
    if (cur.lines.some((l) => l.trim())) rawBlocks.push(cur)

    // 「题解」与「题诗」两块合一，避免书前说明被拆成两个稀疏的章
    const blocks = []
    for (const b of rawBlocks) {
      if (b.title === '题诗' && blocks.length && blocks[blocks.length - 1].title === '题解') {
        const prev = blocks[blocks.length - 1]
        prev.title = '题解与题诗'
        prev.lines.push('', ...b.lines)
      } else blocks.push(b)
    }

    for (const b of blocks) {
      const text = b.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
      if (text.length < 8) continue
      chapters.push({
        name: b.title,
        count: 1,
        articles: [{
          id: `${book.key}/${path.basename(f.rel, '.md')}/${b.title}`,
          title: b.title,
          text,
          words: text.replace(/\s/g, '').length,
        }],
      })
      articleCount++
    }
  }
  return { book, chapters, count: articleCount }
}

function titleOf(file, firstLine) {
  const base = path.basename(file, '.md').replace(/^\d+[.、]\s*/, '')
  // 正文首行若是 # 标题，用它；否则用文件名
  const m = firstLine.match(/^#\s+(.+)$/)
  return (m ? m[1] : base).replace(/[䷀-䷿]/g, '').trim() || base
}
function walk(dir, base) {
  const out = []
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) out.push(...walk(full, base))
    else if (ent.name.endsWith('.md') && ent.name !== 'README.md') out.push({ full, rel: path.relative(base, full) })
  }
  return out
}

const started = Date.now()
const books = []
let articleCount = 0

for (const book of BOOKS) {
  const root = path.join(SRC, book.dir)
  if (!fs.existsSync(root)) continue

  // 古籍册：走独立解析通道，原文一字不改
  if (book.mode === 'classic') {
    const r = buildClassicBook(book)
    books.push({ ...book, chapters: r.chapters })
    articleCount += r.count
    continue
  }

  const files = walk(root, root)
    .sort((a, b) => a.rel.localeCompare(b.rel, 'zh-CN'))

  // 按相对路径的第一段分章；根目录文件归「总纲」
  const chapters = new Map()
  for (const f of files) {
    const parts = f.rel.split(path.sep)
    const chName = parts.length > 1 ? parts[0] : '总纲'
    if (!chapters.has(chName)) chapters.set(chName, [])
    chapters.get(chName).push(f)
  }

  const chapterList = []
  for (const [chName, group] of chapters) {
    const articles = []
    for (const f of group) {
      const raw = fs.readFileSync(f.full, 'utf8')
      // 顺序要紧：先书面化（要看到原始标题层级才能判断「章节名」与「标题即正文」），
      // 再做 markdown 语法清理。
      const text = clean(formalize(raw))
      if (text.length < 20) continue
      const firstLine = raw.split(/\r?\n/).find((l) => l.trim()) || ''
      articles.push({
        id: `${book.key}/${f.rel.replace(/\\/g, '/').replace(/\.md$/, '')}`,
        title: titleOf(f.full, firstLine),
        text,
        words: text.replace(/\s/g, '').length,
      })
      articleCount++
    }
    if (articles.length) {
      chapterList.push({ name: chName, count: articles.length, articles })
    }
  }
  books.push({ ...book, chapters: chapterList })
}

// 地纪只有 8 个 PDF 无正文，补一条说明，让概览有据可依
const diji = books.find((b) => b.key === 'diji')
if (diji) {
  const note = path.join(SRC, '地纪', 'README.md')
  if (fs.existsSync(note)) {
    const text = clean(fs.readFileSync(note, 'utf8'))
    diji.chapters.push({
      name: '存世文稿', count: 1,
      articles: [{ id: 'diji/README', title: '地纪说明', text, words: text.replace(/\s/g, '').length }],
    })
    articleCount++
  }
}

const data = { version: 1, builtAt: new Date().toISOString(), articleCount, books }
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(data))
console.log(`生成 ${books.length} 册 / ${books.reduce((n, b) => n + b.chapters.length, 0)} 章 / ${articleCount} 篇`)
console.log(`体积 ${(fs.statSync(OUT).size / 1048576).toFixed(2)} MB，用时 ${Date.now() - started}ms`)
for (const b of books) console.log(`  ${b.name}: ${b.chapters.length} 章 / ${b.chapters.reduce((n, c) => n + c.count, 0)} 篇`)
