/**
 * 抖音注意力账本 → NEXUS 网站
 *
 * 读取 douyin_keeper 每日产出的 data/daily/YYYY-MM-DD.json，
 * 抽取聚合指标、诊断句与当日视频明细（标题/作者/链接/互动），
 * 经 scripts/lib/privacy.mjs 脱敏后写成 src/data/douyin/days.json，
 * 由「抖音时间线总览」页只读展示。
 *
 * 站点有 sharecode 保护，仅数据所有者本人可见；明细字段由用户明确要求保留。
 * 视频 ID 与作者 ID 仍不进 bundle。
 *
 * 与 sync-archive.mjs 共用一份脱敏实现，由 sync-site.mjs 一次调度。
 *
 * 用法：node scripts/sync-douyin.mjs
 * 也可作为模块：import { syncDouyin } from './sync-douyin.mjs'
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadPrivacyRules, makeScrubber, scrubDeep } from './lib/privacy.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const DOUYIN_SRC = process.env.DOUYIN_DAILY_SRC ||
  'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/抖音时间线/douyin_keeper/data/daily'

/**
 * 桌面版（exe）直读的本地账本目录。
 * exe 启动时读这里的 days.json / deep.json，展开某天时读 items/<date>.json，
 * 所以每天同步完往这里镜像一份，exe 下次打开就是新数据，不需要重新打包。
 */
export const DOUYIN_MIRROR = process.env.NEXUS_DOUYIN_MIRROR ||
  'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/nexus-data/douyin'

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/**
 * 与 douyin_keeper/config.py 的 DEEP_SEC 保持一致（20 秒）。
 * 「深看」在账本里就是停留 ≥ 20 秒，这里沿用同一口径，不另造阈值。
 */
const DEEP_SEC = 20
/** 深度吸收索引只留最近这些天，避免文件随年份无限膨胀 */
const DEEP_KEEP_DAYS = 180

function fmtMinutes(m) {
  const v = Math.round(Number(m) || 0)
  if (v < 60) return `${v} 分钟`
  const h = Math.floor(v / 60)
  const rest = v % 60
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
}

function toEntries(obj) {
  if (!obj || typeof obj !== 'object') return []
  return Object.entries(obj)
    .map(([name, minutes]) => ({ name, minutes: Math.round((Number(minutes) || 0) * 10) / 10 }))
    .filter((e) => e.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes)
}

/** watched_at 毫秒时间戳 → 本地 HH:MM */
function fmtClock(ms) {
  const t = Number(ms)
  if (!t) return ''
  const d = new Date(t)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** desc 多行文本：第一行作标题（去掉话题），#话题 单独成标签 */
function parseDesc(desc) {
  const lines = String(desc || '').split('\n').map((l) => l.trim()).filter(Boolean)
  const tags = []
  for (const line of lines) {
    for (const m of line.matchAll(/#([^#\s#]+)/g)) {
      if (!tags.includes(m[1])) tags.push(m[1])
    }
  }
  const title = (lines[0] || '').replace(/#[^#\s]+/g, '').replace(/\s{2,}/g, ' ').trim()
  return { title: title.slice(0, 120), tags: tags.slice(0, 6) }
}

/**
 * 当日视频明细。抖音公开内容，站点有 sharecode 仅本人可见，
 * 故标题/作者/链接原样保留；视频 ID 与作者 ID 不写入。
 */
function buildItems(items) {
  if (!Array.isArray(items)) return []
  return items
    .map((it) => {
      const { title, tags } = parseDesc(it?.desc)
      const duration = Math.round((Number(it?.duration) || 0) / 1000)
      const dwell = it?.dwell == null ? null : Math.round((Number(it.dwell) || 0) * 10) / 10
      return {
        title: title || '（无标题）',
        author: String(it?.author || '').trim() || '未知作者',
        url: String(it?.url || ''),
        duration,
        dwell,
        watchedAt: fmtClock(it?.watched_at),
        category: String(it?.category || ''),
        tier: String(it?.tier || ''),
        digg: Number(it?.digg) || 0,
        comment: Number(it?.comment) || 0,
        share: Number(it?.share) || 0,
        collect: Number(it?.collect) || 0,
        tags,
      }
    })
    .filter((it) => it.url)
}

export function syncDouyin({
  root = ROOT,
  src = DOUYIN_SRC,
  dst = path.join(root, 'src', 'data', 'douyin', 'days.json'),
  itemsDir = path.join(root, 'src', 'data', 'douyin', 'items'),
  compatDir = path.join(root, 'public', 'douyin'),
  mirrorDir = DOUYIN_MIRROR,
  scrubber = makeScrubber(loadPrivacyRules(root)),
} = {}) {
  const stats = { days: 0, added: 0, updated: 0, total: 0, latest: '', skipped: false, changed: false }

  if (!fs.existsSync(src)) {
    console.warn(`抖音账本源目录不存在，跳过：${src}`)
    stats.skipped = true
    return stats
  }

  const files = fs.readdirSync(src)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .sort()

  const days = []
  /** 按天拆分的视频明细，写入 public/douyin/ 由页面懒加载，不进主 bundle */
  const itemsByDate = new Map()
  /** 「深度吸收」索引：吸收类且停留达阈值，跨天汇总后单独成文件，供页面内嵌模块使用 */
  const deepItems = []
  for (const name of files) {
    let data
    try {
      data = JSON.parse(fs.readFileSync(path.join(src, name), 'utf8'))
    } catch (e) {
      console.warn(`跳过无法解析的账本 ${name}：${e.message}`)
      continue
    }
    const m = data?.metrics
    if (!m || !m.date || !(Number(m.total_items) > 0)) continue

    const date = m.date
    const tiers = toEntries(m.tier_minutes)
    const categories = toEntries(m.category_minutes).slice(0, 6)
    const absorb = tiers.find((t) => t.name === '吸收')?.minutes ?? 0
    const absorbPct = m.total_minutes ? Math.round((absorb / m.total_minutes) * 100) : 0
    const grade = m.grade || {}
    const diag = m.diagnosis || {}

    const items = buildItems(data.items)

    // 图文（is_note）没有片长，buildItems 里 duration 会是 0。
    // 这里按 url 回查原始标记，供「深度吸收」模块区分「视频看完比例」和「图文阅读」。
    const noteByUrl = new Map()
    for (const raw of (Array.isArray(data.items) ? data.items : [])) {
      const u = String(raw?.url || '')
      if (u) noteByUrl.set(u, !!raw?.is_note)
    }

    const day = {
      date,
      week: WEEK[new Date(`${date}T00:00:00`).getDay()] || '',
      totalItems: Number(m.total_items) || 0,
      totalMinutes: Math.round((Number(m.total_minutes) || 0) * 10) / 10,
      medianDwell: Math.round((Number(m.median_dwell) || 0) * 10) / 10,
      swipeRate: Math.round((Number(m.swipe_rate) || 0) * 10) / 10,
      deepMinutes: Math.round((Number(m.deep_minutes) || 0) * 10) / 10,
      score: Number(m.score) || 0,
      grade: String(grade.label || ''),
      gradeColor: String(grade.color || ''),
      sessions: Number(m.sessions) || 0,
      longestSession: Math.round((Number(m.longest_session) || 0) * 10) / 10,
      weakDim: String(diag.weak_dim || ''),
      weak: String(diag.weak || ''),
      strongDim: String(diag.strong_dim || ''),
      strong: String(diag.strong || ''),
      summary: [
        `看了 ${m.total_items} 条，共 ${fmtMinutes(m.total_minutes)}，综合分 ${m.score}（${grade.label || '未评级'}）。`,
        `吸收型内容 ${absorb} 分钟，占 ${absorbPct}%；3 秒内划走 ${m.swipe_rate ?? 0}%。`,
        diag.weak ? `最薄的一环是${diag.weak_dim || '注意力'}：${diag.weak}` : '',
        // diagnose() 生成的 strong 本身已带「亮点是 X：」前缀，别重复拼一次
        diag.strong ? `${diag.strong_dim || '亮点'}：${String(diag.strong).replace(/^亮点是[^：]*：/, '')}` : '',
      ].filter(Boolean),
      tiers,
      categories,
      heat: Array.isArray(m.heat) ? m.heat.map((v) => Math.round((Number(v) || 0) * 10) / 10) : [],
    }

    // 聚合字段过脱敏；视频明细是抖音公开内容且本人可见，原样保留
    const scrubbed = scrubDeep(day, scrubber)
    if (items.length) {
      itemsByDate.set(date, items)
      scrubbed.hasItems = true
      scrubbed.itemCount = items.length
    }

    // 「深度吸收」= 吸收类 + 停留达 DEEP_SEC。与 daily.py 的深看口径同源，
    // 不把「吸收」标签本身当深度（那会把 2400 多条都算进来）。
    for (const it of items) {
      if (it.tier !== '吸收' || it.dwell == null || it.dwell < DEEP_SEC) continue
      deepItems.push({
        date,
        watchedAt: it.watchedAt,
        title: it.title,
        author: it.author,
        url: it.url,
        category: it.category,
        dwell: it.dwell,
        duration: it.duration,
        isNote: noteByUrl.get(it.url) || false,
      })
    }

    days.push(scrubbed)
  }

  days.sort((a, b) => a.date.localeCompare(b.date))

  // 安全阀：源目录没有有效账本 JSON 时绝不覆写 days.json / deep.json / items 与镜像，
  // 否则会把桌面版 NEXUS 已有的历史抖音数据清空。
  if (!days.length) {
    stats.total = files.length
    stats.skipped = true
    return stats
  }

  // 视频明细按天写入 src/data/douyin/items/，由页面用 import.meta.glob 动态加载。
  // 放在 src 而不是只放 public：静态资源在部分网络环境会拿不到（403/代理拦截），
  // 而打包成独立 chunk 由 JS 加载，不依赖 sharecode 拼接。
  //
  // 同时在 public/douyin/ 留一份同名副本：兼容「浏览器还缓存着旧版 JS」的��况
  // （旧版走 fetch('/douyin/items-<date>.json?sharecode=...') 路径）。
  const writeItems = (dir, prefix) => {
    fs.mkdirSync(dir, { recursive: true })
    for (const old of fs.readdirSync(dir)) {
      const m = old.match(/^(?:items-)?(\d{4}-\d{2}-\d{2})\.json$/)
      if (m && !itemsByDate.has(m[1])) fs.rmSync(path.join(dir, old))
    }
    for (const [date, items] of itemsByDate) {
      const file = path.join(dir, `${prefix}${date}.json`)
      const out = JSON.stringify(items)
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) {
        fs.writeFileSync(file, out, 'utf8')
        stats.updated = 1
      }
    }
  }
  writeItems(itemsDir, '')
  writeItems(compatDir, 'items-')

  fs.mkdirSync(path.dirname(dst), { recursive: true })
  const out = JSON.stringify(days, null, 2) + '\n'
  if (fs.existsSync(dst)) {
    const prev = fs.readFileSync(dst, 'utf8')
    if (prev !== out) {
      fs.writeFileSync(dst, out, 'utf8')
      stats.updated = 1
    }
  } else {
    fs.writeFileSync(dst, out, 'utf8')
    stats.added = 1
  }

  // 深度吸收索引：跨天汇总成一份小文件（无缩进，控制体积），
  // 页面用动态 import 单独取，不进主 bundle、也不加载全部按天明细。
  deepItems.sort((a, b) => b.date.localeCompare(a.date) || b.dwell - a.dwell)
  let keptDeep = deepItems
  if (deepItems.length) {
    const latest = new Date(`${deepItems[0].date}T00:00:00`)
    latest.setDate(latest.getDate() - DEEP_KEEP_DAYS)
    const cut = latest.toISOString().slice(0, 10)
    keptDeep = deepItems.filter((x) => x.date >= cut)
  }
  const deepFile = path.join(path.dirname(dst), 'deep.json')
  const deepOut = JSON.stringify(keptDeep)
  if (!fs.existsSync(deepFile) || fs.readFileSync(deepFile, 'utf8') !== deepOut) {
    fs.writeFileSync(deepFile, deepOut, 'utf8')
    stats.updated = 1
  }

  stats.days = days.length
  stats.deep = keptDeep.length
  stats.total = files.length
  stats.itemDays = itemsByDate.size
  stats.latest = days.at(-1)?.date || ''
  stats.changed = !!(stats.added || stats.updated)

  // 镜像到 exe 直读的本地账本目录。失败不影响网站构建（顶多 exe 里还是旧数据），
  // 所以只告警不抛错；文件已存在且内容相同则跳过，避免每天无谓重写。
  stats.mirror = mirrorLocal({ daysFile: dst, deepFile, itemsByDate, mirrorDir })
  return stats
}

/** 把刚写好的账本复制一份到 exe 的本地数据目录 */
function mirrorLocal({ daysFile, deepFile, itemsByDate, mirrorDir }) {
  if (!mirrorDir) return false
  try {
    const itemsOut = path.join(mirrorDir, 'items')
    fs.mkdirSync(itemsOut, { recursive: true })
    const copyIfDifferent = (from, to) => {
      if (!fs.existsSync(from)) return
      const next = fs.readFileSync(from)
      if (fs.existsSync(to) && fs.readFileSync(to).equals(next)) return
      fs.writeFileSync(to, next)
    }
    copyIfDifferent(daysFile, path.join(mirrorDir, 'days.json'))
    copyIfDifferent(deepFile, path.join(mirrorDir, 'deep.json'))
    for (const date of itemsByDate.keys()) {
      copyIfDifferent(
        path.join(path.dirname(daysFile), 'items', `${date}.json`),
        path.join(itemsOut, `${date}.json`),
      )
    }
    return true
  } catch (e) {
    console.warn('本地账本镜像失败（exe 会继续用旧数据）：', e.message)
    return false
  }
}

function report(s) {
  if (s.skipped) {
    console.log(`抖音同步跳过：源 ${s.total} 份无有效账本 JSON，保留已有数据`)
    return
  }
  const itemDays = s.itemDays ? `，含视频明细 ${s.itemDays} 天` : ''
  const deep = s.deep ? `，深度吸收 ${s.deep} 条` : ''
  console.log(`抖音同步完成：源 ${s.total} 份，有效 ${s.days} 天${itemDays}${deep}，${s.added ? '新建' : s.updated ? '已更新' : '无变化'}，最新 ${s.latest || '无'}`)
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  report(syncDouyin())
}
