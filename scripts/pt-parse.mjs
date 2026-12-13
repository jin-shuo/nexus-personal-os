/**
 * ProcrastiTracker 数据库解析 —— 宿主无关的纯实现
 *
 * 为什么单独拆一个文件：Web 版（scripts/sync-procrastitracker.mjs，Node 读盘）
 * 和桌面版（Electron 主进程，fs + zlib 读盘）必须共用同一套解析口径，不能各写
 * 一份然后慢慢漂移。改字段、改过滤规则只改这里，两边同时生效。
 *
 * 本文件**不 import 任何 Node 内置模块**，只吃 Uint8Array、吐普通对象：
 *   parsePtBuffer(uint8) → { version, tags, root }
 *   aggregate(root)      → [{ date, activeMinutes, apps: [...] }]
 *
 * 解压交给调用方（Node/Electron 用 zlib.gunzipSync；Tauri 前端可用 pako.ungzip）。
 *
 * 格式依据：PT 自带的 PT/file_format.txt，以及 src/day.h、src/node.h 里的
 * save()/load() 实现。文档有几处过时，代码按实际实现为准：
 *   - tagindex 只在 version >= 3 存在
 *   - ishidden 只在 version >= 7 存在
 *   - prefs 的 int 个数随版本增加（v6 起 5 个，v10 +1，v11 +2/3，v13 +1，v14 +1）
 *   - DAY 是 gzwrite(this, sizeof(daydata)) 原样 28 字节，不是逐字段编码
 */

const MONTH_FACTOR = 32
const YEAR_FACTOR = 512
const YEAR_BASE = 2000
const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

const utf8 = new TextDecoder('utf-8')

export const pad2 = (n) => String(n).padStart(2, '0')
export const round1 = (n) => Math.round(n * 10) / 10

/* ---------- 日期编码：PT 的 nday 不是时间戳 ---------- */

export function decodeDate(nday) {
  return {
    day: nday % MONTH_FACTOR,
    month: Math.floor(nday / MONTH_FACTOR) % 16,
    year: YEAR_BASE + Math.floor(nday / YEAR_FACTOR),
  }
}

export function dateKey(d) {
  return `${d.year}-${pad2(d.month)}-${pad2(d.day)}`
}

export function clock(minute) {
  return `${pad2(Math.floor(minute / 60))}:${pad2(minute % 60)}`
}

export function fmtDuration(minutes) {
  const v = Math.round(Number(minutes) || 0)
  if (v < 60) return `${v} 分钟`
  const h = Math.floor(v / 60)
  const rest = v % 60
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
}

/** PT 的顶层名是 exe 名，可能带路径；去掉扩展名，空名兜底。 */
export function cleanAppName(name) {
  const base = String(name || '')
    .split(/[\\/]/)
    .pop()
    .replace(/\.exe$/i, '')
    .trim()
  return base || '未知程序'
}

/* ---------- 二进制游标 ---------- */

function createReader(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let pos = 0

  const need = (n) => {
    if (pos + n > dv.byteLength) {
      throw new Error(`数据库在偏移 ${pos} 处提前结束（疑似正在写入或文件损坏），本次跳过`)
    }
  }

  return {
    get pos() {
      return pos
    },
    i32() {
      need(4)
      const v = dv.getInt32(pos, true)
      pos += 4
      return v
    },
    u32() {
      need(4)
      const v = dv.getUint32(pos, true)
      pos += 4
      return v
    },
    u16() {
      need(2)
      const v = dv.getUint16(pos, true)
      pos += 2
      return v
    },
    u8() {
      need(1)
      return dv.getUint8(pos++)
    },
    skip(n) {
      need(n)
      pos += n
    },
    /** null 结尾的字符串 */
    cstr() {
      const start = pos
      while (pos < dv.byteLength && dv.getUint8(pos) !== 0) pos++
      const s = utf8.decode(bytes.subarray(start, pos))
      pos += 1
      return s
    },
    /** 定长字段（如 tags 的 char name[32]），取到第一个 \0 为止 */
    fixed(n) {
      need(n)
      const start = pos
      const limit = pos + n
      let end = start
      while (end < limit && dv.getUint8(end) !== 0) end++
      const s = utf8.decode(bytes.subarray(start, end))
      pos = limit
      return s
    },
    /** 4 字节 ASCII 标记，如 'PTFF' */
    magic4() {
      need(4)
      let s = ''
      for (let i = 0; i < 4; i++) s += String.fromCharCode(dv.getUint8(pos + i))
      pos += 4
      return s
    },
  }
}

/**
 * 解析已解压的 db.PT 内容。
 * @param {Uint8Array} bytes gzip 解压后的原始字节
 * @returns {{version:number, tags:Array, root:object, bytes:number}}
 */
export function parsePtBuffer(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('parsePtBuffer 需要 Uint8Array')
  const r = createReader(bytes)

  const version = r.i32()
  if (version < 5) throw new Error(`PT 数据库版本 v${version} 过旧，只支持 v5 及以上`)
  if (version >= 6) {
    // file_format.txt 写的是 `int magic (== 'PTFF' on x86)` —— 多字符常量在 x86 上
    // 按小端落盘，字节顺序其实是 F F T P。按整数比对才可靠，按 4 个字符拼接
    // 会得到 "FFTP" 而误判（2026-12-12 实测 v14 库就这样）。
    const magic = r.i32()
    if (magic !== 0x50544646 && magic !== 0x46544650) {
      throw new Error(`不是 PT 数据库（magic=0x${(magic >>> 0).toString(16)}）`)
    }
  }

  const numtags = r.i32()
  if (numtags < 0 || numtags > 64) throw new Error(`标签数量异常：${numtags}`)
  const tags = []
  for (let i = 0; i < numtags; i++) tags.push({ name: r.fixed(32), color: r.i32() })

  if (version < 6) r.skip(10) // 老格式的 minfilter 是 10 字节
  else r.i32() // minfilter（秒）：窄切片用，对总量无影响
  r.i32() // foldlevel：界面折叠层级

  if (version >= 6) {
    r.skip(4 * 5) // prefs[0..4]
    if (version >= 10) r.skip(4) // prefs[5]
    if (version >= 11) {
      r.skip(version >= 12 ? 8 : 4) // xinput 频率 + 开关；v11 只有一个占位 int
      r.skip(4) // foregroundfullscreen
    }
    if (version >= 13) r.skip(4) // awayauto
    if (version >= 14) r.skip(4) // daystart（一天从几点算起）
  }
  if (version === 8) r.skip(24)

  // 属性按声明顺序从同一游标依次读取 —— 顺序即字节顺序。
  const readDay = () => ({
    nday: r.u16(),
    nminute: r.u16(),
    seconds: r.u32(),
    semiIdle: r.u32(),
    key: r.i32(),
    lmb: r.i32(),
    rmb: r.i32(),
    scr: r.i32(),
  })

  const readNode = () => {
    const node = { name: r.cstr(), days: [], children: [] }
    if (version <= 1) r.i32() // v1 才有的多余 int
    if (version >= 3) r.i32() // tagindex
    if (version >= 7) node.hidden = r.u8() !== 0 // ishidden 只在 v7+
    const numdays = r.i32()
    for (let i = 0; i < numdays; i++) node.days.push(readDay())
    const numchildren = r.i32()
    for (let i = 0; i < numchildren; i++) node.children.push(readNode())
    return node
  }

  const root = readNode()
  return { version, tags, root, bytes: bytes.byteLength }
}

/**
 * 把树摊成按天的记录。
 *
 * PT 只把时间记在**最深的那个节点**上（node::hit 只在命中项累加），所以全树
 * 求和就是当天总量，不会重复计算；程序维度则对每个第一层节点的整棵子树求和。
 *
 * @param {object} root parsePtBuffer().root
 * @param {{keepDays?:number, topApps?:number}} opts
 */
export function aggregate(root, { keepDays = 400, topApps = 12 } = {}) {
  const byDate = new Map()

  const touch = (date) => {
    let rec = byDate.get(date)
    if (!rec) {
      rec = {
        date,
        seconds: 0,
        semiIdle: 0,
        key: 0,
        lmb: 0,
        rmb: 0,
        scr: 0,
        firstMinute: Number.POSITIVE_INFINITY,
        lastMinute: -1,
        apps: new Map(),
      }
      byDate.set(date, rec)
    }
    return rec
  }

  const addDay = (rec, day, appName) => {
    rec.seconds += day.seconds
    rec.semiIdle += day.semiIdle
    rec.key += day.key
    rec.lmb += day.lmb
    rec.rmb += day.rmb
    rec.scr += day.scr
    if (day.nminute < rec.firstMinute) rec.firstMinute = day.nminute
    if (day.nminute > rec.lastMinute) rec.lastMinute = day.nminute
    if (!appName) return
    let app = rec.apps.get(appName)
    if (!app) {
      app = { name: appName, seconds: 0, semiIdle: 0, key: 0, clicks: 0 }
      rec.apps.set(appName, app)
    }
    app.seconds += day.seconds
    app.semiIdle += day.semiIdle
    app.key += day.key
    app.clicks += day.lmb + day.rmb
  }

  const walk = (node, appName) => {
    for (const day of node.days) addDay(touch(dateKey(decodeDate(day.nday))), day, appName)
    for (const child of node.children) walk(child, appName ?? child.name)
  }

  walk(root, null)

  return [...byDate.values()]
    .filter((r) => r.seconds > 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-keepDays)
    .map((r) => {
      const activeMinutes = round1(r.seconds / 60)
      const semiMinutes = round1(r.semiIdle / 60)
      const clicks = r.lmb + r.rmb
      const apps = [...r.apps.values()]
        .filter((a) => a.seconds > 0)
        .sort((a, b) => b.seconds - a.seconds)
        .slice(0, topApps)
        .map((a) => ({
          name: cleanAppName(a.name),
          minutes: round1(a.seconds / 60),
          semiMinutes: round1(a.semiIdle / 60),
          keys: a.key,
          clicks: a.clicks,
        }))
      return {
        date: r.date,
        week: WEEK[new Date(`${r.date}T00:00:00`).getDay()] || '',
        activeMinutes,
        semiMinutes,
        firstUse: Number.isFinite(r.firstMinute) ? clock(r.firstMinute) : '',
        lastUse: r.lastMinute >= 0 ? clock(r.lastMinute) : '',
        keys: r.key,
        clicks,
        scroll: r.scr,
        apps,
        summary:
          `电脑活跃 ${fmtDuration(activeMinutes)}` +
          (semiMinutes ? `，其中 ${fmtDuration(semiMinutes)} 处于半空闲` : '') +
          `；键盘 ${r.key} 次、鼠标点击 ${clicks} 次。`,
      }
    })
}
