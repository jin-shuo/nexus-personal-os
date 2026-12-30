/**
 * 微信分析快照生成：读每日自动化已导出的微信聊天记录，产出只含统计的 JSON。
 * 不导出任何消息原文；本机绝对路径也会抹掉，便于网页版安全打包。
 *
 * 用法：node scripts/sync-wechat.mjs
 */
import { createRequire } from 'node:module'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { buildWechatSnapshot } = require('./lib/wechat-core.cjs')

const snap = buildWechatSnapshot()
if (!snap.ok) {
  console.log('微信分析：未找到可用数据，跳过（保留已有快照）')
  process.exit(0)
}

const clean = {
  ...snap,
  source: snap.source ? path.basename(snap.source) : '',
  outDir: '',
}
const out = path.resolve('src/data/wechat/summary.json')
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, JSON.stringify(clean, null, 2), 'utf8')
console.log(
  `微信分析快照已更新：近期 ${clean.recent.total} 条 / 每日摘要 ${clean.digests.length} 天 / 全量 ${clean.longTerm?.total ?? 0} 条 → ${path.relative(process.cwd(), out)}`,
)
