/**
 * 把四支小队找回来的阅读资源合并成 src/data/books-resources.json
 * 输入：C:/tmp/booksrc/{psy,phil,lit,social}.jsonl
 * 输出：src/data/books-resources.json  { items: { 书名: {url,source,note,verified,internal} } }
 * 用法：node scripts/merge-books-resources.mjs
 */
import fs from 'node:fs'
import path from 'node:path'

const SRC = 'C:/tmp/booksrc'
const OUT = path.resolve('src/data/books-resources.json')
const FILES = ['psy', 'phil', 'lit', 'social']

// 小队检索时可能用了简称，统一映射到书架上的正式书名
const TITLE_ALIAS = {
  '倪师三纪': '倪师三纪（天纪·人纪·地纪）',
  '情绪与抑郁主题待补': '情绪与抑郁主题（书名待补）',
  '社会心理学': '社会心理学（通俗读本）',
}

const items = {}
let total = 0
let linked = 0
for (const name of FILES) {
  const file = path.join(SRC, `${name}.jsonl`)
  if (!fs.existsSync(file)) {
    console.warn(`⚠ ${name}.jsonl 不存在，跳过`)
    continue
  }
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((l) => l.trim())
  for (const line of lines) {
    let obj
    try { obj = JSON.parse(line) } catch (e) {
      console.warn(`⚠ ${name} 非法 JSON 行：${line.slice(0, 60)}`)
      continue
    }
    if (!obj.title) continue
    total++
    const key = TITLE_ALIAS[obj.title] || obj.title
    const entry = {
      url: typeof obj.url === 'string' ? obj.url : '',
      source: typeof obj.source === 'string' ? obj.source : '',
      note: typeof obj.note === 'string' ? obj.note : '',
      verified: obj.verified === true,
    }
    if (obj.internal === true) entry.internal = true
    // 站内链接单独处理
    if (entry.source === 'NEXUS站内' || entry.url.includes('page=gxg')) {
      entry.internal = true
    }
    if (entry.url) linked++
    items[key] = entry
  }
  console.log(`${name}: ${lines.length} 行`)
}

fs.writeFileSync(OUT, JSON.stringify({ items }, null, 2) + '\n')
console.log(`\n合计 ${total} 本，${linked} 个阅读入口 → ${OUT}`)
const missing = ['蛤蟆先生去看心理医生', '被讨厌的勇气', '周易', '周公解梦', '倪师三纪（天纪·人纪·地纪）', '朝花夕拾'].filter((t) => !items[t])
if (missing.length) console.log('⚠ 关键书名未匹配：' + missing.join('、'))
