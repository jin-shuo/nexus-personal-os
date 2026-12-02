/**
 * 合并 6 份子代理产出的 JSONL → public/sanji/zgjm-explain.json
 * 校验：条目齐全、原文与语料逐字一致、断语吉凶打标。
 */
import fs from 'node:fs'
import path from 'node:path'

const BATCH_DIR = 'C:/tmp/zgjm-batches'
const OUT = path.resolve('public/sanji/zgjm-explain.json')
const corpus = JSON.parse(fs.readFileSync('public/sanji/corpus.json', 'utf8'))
const z = corpus.books.find((b) => b.key === 'zgjm')

// 语料里的原文集合（按出现顺序）
const canon = []
for (const ch of z.chapters) {
  for (const a of ch.articles) {
    for (const ln of a.text.split('\n')) {
      if (ln.startsWith('- ')) canon.push(ln.slice(2))
    }
  }
}
const canonSet = new Set(canon)

const map = {}
let parseErr = 0
for (let i = 1; i <= 6; i++) {
  const f = path.join(BATCH_DIR, `out${i}.jsonl`)
  if (!fs.existsSync(f)) { console.error(`✗ 缺文件 out${i}.jsonl`); continue }
  const lines = fs.readFileSync(f, 'utf8').split('\n').filter((l) => l.trim())
  let n = 0
  for (const ln of lines) {
    try {
      const o = JSON.parse(ln)
      if (!o.k || !o.t || !o.w || !o.s || !o.p) { parseErr++; continue }
      map[o.t] = { w: o.w, s: o.s, p: o.p, tone: o.tone || toneOf(o.t) }
      n++
    } catch { parseErr++ }
  }
  console.log(`out${i}: ${n} 条有效`)
}

function toneOf(t) {
  if (/大凶|主凶|凶事|死亡|丧|病|口舌|官事|忧|灾|败|辱|离散|离别|困|囚|惊/.test(t)) return '凶'
  if (/大吉|吉|富贵|得财|得力|生贵子|喜|遂|通|长命|升|迁官|禄位|酒食|安|成/.test(t)) return '吉'
  return '平'
}

// 校验覆盖
const missing = canon.filter((t) => !map[t])
const extra = Object.keys(map).filter((t) => !canonSet.has(t))
console.log(`\n语料条目 ${canon.length} / 解析条目 ${Object.keys(map).length}`)
console.log(`缺失 ${missing.length} 条${missing.length ? '：' + missing.slice(0, 8).join(' / ') : ''}`)
console.log(`多余 ${extra.length} 条${extra.length ? '：' + extra.slice(0, 8).join(' / ') : ''}`)
console.log(`解析错误 ${parseErr} 行`)

// 未覆盖的补一条兜底，避免点开空白
for (const t of missing) {
  map[t] = { w: t, s: '此条古籍断语较简，暂无详细解读。', p: '可结合近期处境体会，仅供参考。', tone: toneOf(t) }
}

const data = { version: 1, builtAt: new Date().toISOString(), count: Object.keys(map).length, items: map }
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(data))
console.log(`\n生成 ${OUT} / ${(fs.statSync(OUT).size / 1024).toFixed(1)} KB / ${data.count} 条`)
