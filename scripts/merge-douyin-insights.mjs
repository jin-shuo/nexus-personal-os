/**
 * 合并 8 份子代理产出的 JSONL → src/data/douyin-insights/YYYY-MM-DD.json
 * 校验：每条视频都有解析、key 一一对应、无多余。
 * 只含 gist/analysis 推断文本，不含观看时间/链接，可随源码公开。
 */
import fs from 'node:fs'
import path from 'node:path'

const SRC = 'C:/tmp/dyinsights'
const OUT_DIR = path.resolve('src/data/douyin-insights')
const DAYS = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01']

// 期望的 key 全集（从明细 JSON 按原顺序生成）
const expected = new Set()
for (const day of DAYS) {
  const items = JSON.parse(fs.readFileSync(path.resolve('src/data/douyin/items', `${day}.json`), 'utf8'))
  items.forEach((_, i) => expected.add(`${day}|${i + 1}`))
}

const merged = {}
let bad = 0
for (let i = 1; i <= 8; i++) {
  const f = path.join(SRC, `out${i}.jsonl`)
  if (!fs.existsSync(f)) { console.error(`✗ 缺 out${i}.jsonl`); continue }
  let n = 0
  for (const ln of fs.readFileSync(f, 'utf8').split('\n')) {
    if (!ln.trim()) continue
    try {
      const o = JSON.parse(ln)
      if (!o.k || !o.gist || !o.analysis) { bad++; continue }
      if (!expected.has(o.k)) { bad++; continue }
      merged[o.k] = { gist: o.gist, analysis: o.analysis }
      n++
    } catch { bad++ }
  }
  console.log(`out${i}: ${n} 条有效`)
}

const missing = [...expected].filter((k) => !merged[k])
console.log(`\n期望 ${expected.size} / 有效 ${Object.keys(merged).length} / 缺失 ${missing.length} / 异常 ${bad}`)
if (missing.length) console.log('缺失样例:', missing.slice(0, 10).join(', '))

// 兜底：缺失的给一条占位解析，避免点开空白
for (const k of missing) {
  merged[k] = { gist: '（本条暂无解析）', analysis: '该视频的解析数据未生成，可点击标题查看原视频。' }
}

// 按天分组写出
fs.mkdirSync(OUT_DIR, { recursive: true })
for (const day of DAYS) {
  const dayMap = {}
  for (const [k, v] of Object.entries(merged)) {
    if (k.startsWith(day + '|')) dayMap[k] = v   // 前端按完整 key「日期|序号」查，与明细序号一致
  }
  const out = path.join(OUT_DIR, `${day}.json`)
  fs.writeFileSync(out, JSON.stringify(dayMap))
  console.log(`${day}: ${Object.keys(dayMap).length} 条 / ${(fs.statSync(out).size / 1024).toFixed(0)} KB`)
}
