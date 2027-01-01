/**
 * ProcrastiTracker（电脑用时）→ NEXUS 网站（Node 侧包装）
 *
 * 读 db.PT → gunzip → 解析 → 按天聚合 → 脱敏 → 写 src/data/screentime/days.json。
 * 解析与聚合在 scripts/pt-parse.mjs，那个文件不依赖 Node，Electron 主进程可以
 * 直接复用同一份实现（见文件头说明）。
 *
 * 口径（沿用 PT 自己的统计，不另造阈值）：
 * - activeMinutes：PT 的 seconds。人离开但电脑开着、且开了「away 自动计入」时
 *   这段也算在内，所以它更接近「开机使用时长」，不是「真人操作时长」。
 * - semiMinutes：其中空闲超过 SEMIIDLE 阈值（默认 3 分钟）仍被计入的部分，
 *   看视频 / 读长文时它会明显变大。
 * - keys / clicks / scroll：真人操作强度的旁证，用来区分「看」和「敲」。
 *
 * 隐私：只取 NODE 的**第一层**（程序名，如 chrome、Code），不取第二层窗口
 * 标题——文件名、聊天对象、网页标题都在第二层，那里才是敏感面。只取第一层
 * 等于天然脱敏，不依赖脱敏词典把内容还原。
 *
 * 用法：node scripts/sync-procrastitracker.mjs
 * 也可作为模块：import { syncProcrastiTracker } from './sync-procrastitracker.mjs'
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadPrivacyRules, makeScrubber, scrubDeep } from './lib/privacy.mjs'
import { aggregate, aggregateTitles, parsePtBuffer } from './pt-parse.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/**
 * PT 默认把 db.PT 放在程序自己旁边。本机把它装在了 LOCALAPPDATA 下，
 * 这里仍列全常见位置，换机器或重装都不用改代码。
 */
export const DB_CANDIDATES = [
  process.env.PT_DB,
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ProcrastiTracker', 'db.PT'),
  // 本机实际位置：PT 允许自定义数据库目录，用户选了 Roaming 下的 procrastitrackerdbs
  process.env.APPDATA && path.join(process.env.APPDATA, 'procrastitrackerdbs', 'db.PT'),
  process.env.APPDATA && path.join(process.env.APPDATA, 'ProcrastiTracker', 'db.PT'),
  'C:/Program Files (x86)/ProcrastiTracker/db.PT',
  'C:/Program Files/ProcrastiTracker/db.PT',
].filter(Boolean)

export function findDatabase(candidates = DB_CANDIDATES) {
  for (const p of candidates) {
    try {
      if (fs.statSync(p).isFile()) return p
    } catch {}
  }
  return null
}

export function syncProcrastiTracker({
  root = ROOT,
  db = null,
  dst = path.join(root, 'src', 'data', 'screentime', 'days.json'),
  mirrorDir = process.env.NEXUS_SCREENTIME_MIRROR ||
    'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/nexus-data/screentime',
  scrubber = makeScrubber(loadPrivacyRules(root)),
  keepDays = 400,
  topApps = 12,
  /** 浏览器窗口标题明细的每 app 每天条数上限 */
  topTitles = 20,
  /** titles.json 输出路径；默认写进本地镜像目录（桌面版专用，绝不进 src/data） */
  titlesDst = mirrorDir ? path.join(mirrorDir, 'titles.json') : null,
} = {}) {
  const stats = {
    days: 0,
    added: 0,
    updated: 0,
    latest: '',
    skipped: false,
    changed: false,
    version: 0,
    db: '',
    mirror: false,
  }

  const file = db || findDatabase()
  if (!file) {
    console.warn(`未找到 ProcrastiTracker 数据库，跳过。查找过：${DB_CANDIDATES.join(' | ')}`)
    stats.skipped = true
    return stats
  }
  stats.db = file

  let parsed
  try {
    const raw = fs.readFileSync(file)
    parsed = parsePtBuffer(zlib.gunzipSync(raw))
  } catch (e) {
    console.warn(`PT 数据库读取失败，跳过并保留上次数据：${e.message}`)
    stats.skipped = true
    return stats
  }
  stats.version = parsed.version

  const days = aggregate(parsed.root, { keepDays, topApps }).map((d) => scrubDeep(d, scrubber))
  if (!days.length) {
    console.warn('PT 数据库里还没有任何有效记录（刚装上时是这样），跳过并保留上次数据')
    stats.skipped = true
    return stats
  }

  fs.mkdirSync(path.dirname(dst), { recursive: true })
  const out = JSON.stringify(days, null, 2) + '\n'
  const prev = fs.existsSync(dst) ? fs.readFileSync(dst, 'utf8') : null
  if (prev !== out) {
    if (prev === null) stats.added = 1
    else stats.updated = 1
    fs.writeFileSync(dst, out, 'utf8')
  }

  stats.days = days.length
  stats.latest = days.at(-1)?.date || ''
  stats.changed = !!(stats.added || stats.updated)

  // 再镜像一份到 exe 的本地数据目录 —— 桌面版开窗时直接读它，不用重新打包。
  // 与抖音同一套模式：打包进程序的只是兜底快照，日常更新靠这个文件。
  if (mirrorDir) {
    try {
      const to = path.join(mirrorDir, 'days.json')
      if (!fs.existsSync(to) || fs.readFileSync(to, 'utf8') !== out) {
        fs.mkdirSync(mirrorDir, { recursive: true })
        fs.writeFileSync(to, out, 'utf8')
      }
      stats.mirror = true
    } catch (e) {
      console.warn(`电脑用时镜像失败（exe 会继续用旧数据）：${e.message}`)
    }
  }

  // 浏览器窗口标题明细（网页级）：只写本地镜像，桌面版经 IPC 读取。
  // 不进 src/data —— 网页版/打包快照保持「只有程序名」的脱敏口径。
  if (titlesDst) {
    try {
      const titleDays = aggregateTitles(parsed.root, { keepDays, topTitles }).map((d) => scrubDeep(d, scrubber))
      const titleOut = JSON.stringify(titleDays, null, 2) + '\n'
      fs.mkdirSync(path.dirname(titlesDst), { recursive: true })
      if (!fs.existsSync(titlesDst) || fs.readFileSync(titlesDst, 'utf8') !== titleOut) {
        fs.writeFileSync(titlesDst, titleOut, 'utf8')
      }
      stats.titlesDays = titleDays.length
      stats.titlesLatest = titleDays.at(-1)?.date || ''
    } catch (e) {
      console.warn(`浏览器标题明细导出失败（不影响 days.json）：${e.message}`)
    }
  }
  return stats
}

function report(s) {
  if (s.skipped) return
  console.log(
    `电脑用时同步完成：${s.days} 天，${
      s.added ? '新建' : s.updated ? '已更新' : '无变化'
    }，最新 ${s.latest || '无'}（PT v${s.version}）${s.mirror ? '，已镜像到 exe 数据目录' : ''}` +
    (s.titlesDays !== undefined
      ? `；浏览器标题明细 ${s.titlesDays} 天${s.titlesLatest ? `，最新 ${s.titlesLatest}` : ''}`
      : ''),
  )
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  report(syncProcrastiTracker())
}
