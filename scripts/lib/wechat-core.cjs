/**
 * 微信聊天记录聚合：把每日自动化导出的原始文件压成「只含统计、不含消息原文」的快照。
 * 桌面版主进程与 scripts/sync-wechat.mjs 共用这一份逻辑，保证两端口径一致。
 *
 * 数据源（都是本机已有产出，不改不写）：
 *   1) %TEMP%\wx_daily\wechat_messages.json —— 每日归档自动导出的近 24 小时消息
 *   2) 每日总结归档与记忆\output\wx_digest_*.txt —— 每天按会话分组的摘要
 *   3) AI工具箱\微信记忆提取测试\只读方案\...\export\wechat_messages.json
 *      —— 全量历史（2026-09-18 起）逐条消息；只用来算群聊 / 人 / 日期分布
 *   4) 同目录 analysis\summary.json + deep\deep_insights.json —— 全量历史的聚合统计
 *
 * 粒度：所有维度都细到「群聊 / 单聊（人）× 日期」，但只输出名字 + 条数，
 * 消息正文、链接、系统通知内容一律不进快照。
 */
const fs = require('node:fs')
const path = require('node:path')
const os = require('node:os')

const DEFAULT_OUT_DIR =
  'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/每日总结归档与记忆/output'
const DEFAULT_ANALYSIS_DIR =
  'C:/Users/Administrator/Desktop/AI工作台/AI工具箱/微信记忆提取测试/只读方案/wechat-chatlog-decrypt-export-main'
const DEFAULT_TMP_FILE = path.join(os.tmpdir(), 'wx_daily', 'wechat_messages.json')

const TYPE_NAME = {
  1: '文字',
  3: '图片',
  34: '语音',
  43: '视频',
  47: '表情',
  49: '链接 / 小程序',
  50: '通话',
  10000: '系统提示',
}
const WEEKDAY = { Mon: '周一', Tue: '周二', Wed: '周三', Thu: '周四', Fri: '周五', Sat: '周六', Sun: '周日' }

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

/** 会话名 / 人名里可能带手机号或长串数字，展示前统一打码 */
function maskRoom(name) {
  return String(name || '未命名').replace(/1[3-9]\d{9}/g, '***').replace(/\d{7,}/g, '***')
}

/** 秒/毫秒时间戳 → UTC+8 的「YYYY-MM-DD HH:mm」 */
function fmtCST(ts) {
  const t = Number(ts)
  if (!Number.isFinite(t) || t <= 0) return ''
  const sec = t > 1e11 ? t / 1000 : t
  return new Date(sec * 1000 + 8 * 3600 * 1000).toISOString().replace('T', ' ').slice(0, 16)
}

/** 时间戳 → UTC+8 的「YYYY-MM-DD」和小时 / 分钟 */
function cstParts(ts) {
  const t = Number(ts)
  if (!Number.isFinite(t) || t <= 0) return null
  const sec = t > 1e11 ? t / 1000 : t
  const dt = new Date(sec * 1000 + 8 * 3600 * 1000)
  const hour = dt.getUTCHours()
  const minute = dt.getUTCMinutes()
  return {
    day: dt.toISOString().slice(0, 10),
    hour,
    minute,
    time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    sec,
  }
}

function topN(map, n = 12) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, count]) => ({ name, count }))
}

/** 导出的系统通知统一挂在 "6" 名下，不是真人，不能进「人」的榜单 */
function isSystemName(name) {
  const s = String(name ?? '').trim()
  return !s || s === '6' || s === '系统消息' || s === '未知'
}

function roomKind(isGroup) {
  return isGroup ? '群聊' : '单聊'
}

/** 把「会话 × 成员 × 日期」聚合成快照里的一个会话条目 */
function finishRoom(r, memberLimit = 8) {
  const days = Object.entries(r.days)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, count]) => ({ date, count }))
  const members = topN(r.members, memberLimit)
  return {
    name: r.name,
    kind: r.kind,
    count: r.count,
    self: r.self,
    members,
    memberCount: Object.keys(r.members).length,
    days,
    ...(r.first ? { first: r.first, last: r.last } : {}),
  }
}

/* ---------------- 原文清洗（只用于页面按需查看，不进快照文件） ---------------- */

const MAX_TEXT = 300

function decodeEntities(s) {
  return String(s)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&amp;/g, '&')
}

function stripTags(s) {
  return decodeEntities(String(s).replace(/<[^>]*>/g, ' '))
}

/**
 * 把一条消息的原始 content 洗成能直接读的文字：
 *   - 系统通知（10000 / sysmsg）返回空 → 不进原文
 *   - 链接 / 小程序 / 卡片 xml 提取标题与域名
 *   - 手机号打码，空白压缩，超长截断
 */
function cleanContent(raw, msgType) {
  const rawStr = String(raw ?? '')
  if (!rawStr) return { text: '', domain: '', url: '', chars: 0 }
  if (msgType === 10000 || /<sysmsg\b/i.test(rawStr)) return { text: '', domain: '', url: '', chars: 0 }
  let s = rawStr.replace(/^[0-9A-Za-z_@.\-]+@chatroom:\s*/, '')
  let url = ''
  if (/<appmsg\b|<msg\b/i.test(s)) {
    const tm = s.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)
    const um = s.match(/<url>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/url>/i)
    url = decodeEntities((um && um[1]) || '').trim()
    const title = decodeEntities((tm && tm[1]) || '').replace(/<!\[CDATA\[|\]\]>/g, '').trim()
    s = title || stripTags(s)
  } else {
    const um = s.match(/https?:\/\/[^\s]+/)
    if (um) url = um[0]
    s = stripTags(s)
  }
  s = s.replace(/\s+/g, ' ').trim()
  s = s.replace(/1[3-9]\d{9}/g, '***')
  let domain = ''
  if (url) { try { domain = new URL(url).hostname.replace(/^www\./, '') } catch { /* 非法链接忽略 */ } }
  const chars = s.length
  return { text: s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s, domain, url, chars }
}

function guessType(text) {
  const s = String(text || '').trim()
  if (/^\[图片/.test(s)) return 3
  if (/^\[视频/.test(s)) return 43
  if (/^\[语音/.test(s)) return 34
  if (/^\[表情/.test(s)) return 47
  if (/^\[卡片|^\[文件|^\[链接|^https?:\/\//.test(s)) return 49
  return 1
}

function parseDigestFile(file, kindIndex = {}, withMessages = false) {
  const text = fs.readFileSync(file, 'utf8')
  const m = path.basename(file).match(/^wx_digest_(\d{4}|\d{6}|\d{8})\.txt$/)
  if (!m) return null
  const d = m[1]
  const date = d.length === 8
    ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`
    : d.length === 6
      ? `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}`
      : `${fs.statSync(file).mtime.getFullYear()}-${d.slice(0, 2)}-${d.slice(2, 4)}`
  const hours = Array(24).fill(0)
  const rooms = {}
  let room = '未分组'
  let kind = '单聊'
  let count = 0
  let self = 0
  let groups = 0
  let directs = 0
  const msgs = []
  for (const line of text.split(/\r?\n/)) {
    // 两种摘要格式：A「### [群] 名称  (n 条)」；B「=== 名称 (n) ===」
    const rhA = line.match(/^### \[(群|私聊)\] (.+?)\s+\((\d+) 条\)/)
    const rhB = line.match(/^=== (.+) \((\d+)\) ===$/)
    if (rhA) {
      kind = rhA[1] === '群' ? '群聊' : '单聊'
      room = maskRoom(rhA[2])
      if (!rooms[room]) rooms[room] = { name: room, kind, count: 0, self: 0, members: {}, days: {}, _senders: new Set(), _group: kind === '群聊' }
      continue
    }
    if (rhB) {
      room = maskRoom(rhB[1])
      kind = kindIndex[room] || '单聊'
      if (!rooms[room]) rooms[room] = { name: room, kind, count: 0, self: 0, members: {}, days: {}, _senders: new Set(), _group: kind === '群聊' }
      continue
    }
    const lm = line.match(/^\s{2}(\d{2}):(\d{2})\s+\[([^\]]*)\]\s*(.*)$/)
    if (!lm) continue
    const h = Number(lm[1])
    if (h >= 0 && h < 24) hours[h]++
    const tag = lm[3] || ''
    const rest = lm[4] || ''
    let rawSender = ''
    let body = rest
    let isSystem = false
    if (tag.includes('|')) {
      // 格式 A：tag 是「账号|类型」，正文前缀「昵称: 内容」
      const cut = rest.indexOf(': ')
      rawSender = cut >= 0 ? rest.slice(0, cut).trim() : ''
      body = cut >= 0 ? rest.slice(cut + 2) : rest
      isSystem = /\|t10000\b/.test(tag) || rawSender === '6'
    } else {
      // 格式 B：tag 直接就是昵称
      rawSender = tag.trim()
      isSystem = rawSender === '6' || rawSender === '' || /@chatroom:/.test(rest)
    }
    const isSelf = tag.includes('|') ? rawSender === '我' : (rawSender === '我' || rawSender === 'Aurora')
    const sender = isSelf ? '我' : maskRoom(rawSender || '未知')
    if (!isSelf && !isSystem) {
      const cur = rooms[room]
      cur.members[sender] = (cur.members[sender] || 0) + 1
      cur._senders.add(sender)
    }
    const cur = rooms[room]
    cur.count++
    count++
    if (isSelf) { cur.self++; self++ }
    if (/@chatroom:/.test(rest) || /@chatroom:/.test(line)) cur._group = true
    if (cur.kind === '群聊') groups++
    else directs++
    cur.days[date] = (cur.days[date] || 0) + 1
    if (withMessages && !isSystem) {
      const tm = tag.match(/\|t(\d+)/)
      const mtype = tm ? Number(tm[1]) : guessType(body)
      if (mtype !== 10000) {
        const c = cleanContent(body, mtype)
        if (c.text || c.domain) {
          msgs.push({
            source: 'digest',
            day: date,
            time: `${lm[1]}:${lm[2]}`,
            room: cur.name,
            roomKind: cur.kind,
            sender,
            isSelf,
            type: TYPE_NAME[mtype] || `其他(${mtype})`,
            text: c.text,
            domain: c.domain,
            url: c.url,
            chars: c.chars,
          })
        }
      }
    }
  }
  // 格式 B 没有写群 / 私聊：靠 @chatroom、多人发言、历史里的群名来补判
  for (const r of Object.values(rooms)) {
    if (r._group || r._senders.size > 1) r.kind = '群聊'
    else if (kindIndex[r.name]) r.kind = kindIndex[r.name]
    else r.kind = '单聊'
    delete r._senders
    delete r._group
  }
  for (const m of msgs) {
    if (rooms[m.room]) m.roomKind = rooms[m.room].kind
  }
  const list = Object.values(rooms).map((r) => finishRoom(r, 8)).sort((a, b) => b.count - a.count)
  groups = list.filter((r) => r.kind === '群聊').reduce((s, r) => s + r.count, 0)
  directs = count - groups
  const top = list[0]
  return {
    date,
    count,
    rooms: list.length,
    topRoom: top?.name || '',
    groups,
    directs,
    self,
    hours,
    roomDetails: list,
    ...(withMessages ? { messages: msgs } : {}),
  }
}

/** 全量导出：按「会话 × 成员 × 日期」聚合成可下钻的结构 */
function aggregateFullExport(messages) {
  const roomMap = {}
  const peopleMap = {}
  const dayMap = {}
  let self = 0
  let minTs = 0
  let maxTs = 0
  for (const m of messages) {
    if (!m || typeof m !== 'object') continue
    const name = maskRoom(m.chat_room || m.conversation_id || m.talker)
    const kind = roomKind(!!(m.is_group_chat || m.conversation_type === 'group'))
    const key = `${kind}|${name}`
    const r = roomMap[key] || (roomMap[key] = { name, kind, count: 0, self: 0, members: {}, days: {}, first: '', last: '' })
    r.count++
    const p = cstParts(m.ts)
    if (p) {
      r.days[p.day] = (r.days[p.day] || 0) + 1
      const at = fmtCST(m.ts)
      if (!r.first || at < r.first) r.first = at
      if (!r.last || at > r.last) r.last = at
      if (!minTs || p.sec < minTs) minTs = p.sec
      if (!maxTs || p.sec > maxTs) maxTs = p.sec
      const d = dayMap[p.day] || (dayMap[p.day] = { date: p.day, count: 0, groups: 0, directs: 0 })
      d.count++
      if (kind === '群聊') d.groups++
      else d.directs++
    }
    if (m.is_self) { r.self++; self++; continue }
    if (isSystemName(m.sender) || String(m.sender_wxid || '') === '6') continue
    const who = maskRoom(m.sender)
    r.members[who] = (r.members[who] || 0) + 1
    const pe = peopleMap[who] || (peopleMap[who] = { name: who, count: 0, rooms: {} })
    pe.count++
    pe.rooms[name] = (pe.rooms[name] || 0) + 1
  }

  const rooms = Object.values(roomMap)
    .map((r) => finishRoom(r, 10))
    .sort((a, b) => b.count - a.count)

  const people = Object.values(peopleMap)
    .sort((a, b) => b.count - a.count)
    .slice(0, 60)
    .map((p) => ({
      name: p.name,
      count: p.count,
      rooms: topN(p.rooms, 4),
      roomCount: Object.keys(p.rooms).length,
    }))

  const days = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date))

  return {
    rooms,
    people,
    days,
    self,
    range: [fmtCST(minTs), fmtCST(maxTs)],
  }
}

/* ---------------- 原文查询（桌面版按需调用；不进快照文件、不落盘） ---------------- */

function rawToMessage(m, source) {
  if (!m || typeof m !== 'object') return null
  const p = cstParts(m.ts)
  if (!p) return null
  const mtype = Number(m.msg_type)
  if (mtype === 10000) return null
  const isSelf = !!m.is_self
  if (!isSelf && (isSystemName(m.sender) || String(m.sender_wxid || '') === '6')) return null
  const c = cleanContent(m.content, mtype)
  if (!c.text && !c.domain) return null
  return {
    source,
    day: p.day,
    time: p.time,
    room: maskRoom(m.chat_room || m.conversation_id || m.talker),
    roomKind: roomKind(!!(m.is_group_chat || m.conversation_type === 'group')),
    sender: isSelf ? '我' : maskRoom(m.sender || '未知'),
    isSelf,
    type: TYPE_NAME[mtype] || `其他(${mtype})`,
    text: c.text,
    domain: c.domain,
    url: c.url,
    chars: c.chars,
  }
}

/**
 * 按 日期 / 群聊 / 人 / 关键词 查原文。
 * source: digest（每日摘要）| recent（最近导出）| history（全量导出）| all（合并去重）
 * 只读本机已有文件；系统通知、拍一拍 xml 等噪音会先洗掉。
 */
function queryWechatMessages(opts = {}) {
  const source = ['digest', 'recent', 'history', 'all'].includes(opts.source) ? opts.source : 'all'
  const limit = Math.min(Math.max(Number(opts.limit) || 300, 1), 800)
  const offset = Math.max(Number(opts.offset) || 0, 0)
  const wantDate = String(opts.date || '').trim()
  const wantRoom = opts.room ? maskRoom(opts.room) : ''
  const wantSender = opts.sender ? (opts.sender === '我' ? '我' : maskRoom(opts.sender)) : ''
  const keyword = String(opts.keyword || '').trim().toLowerCase()
  const outDir = opts.outDir || DEFAULT_OUT_DIR
  const analysisDir = opts.analysisDir || DEFAULT_ANALYSIS_DIR
  const tmpFile = opts.tmpFile || DEFAULT_TMP_FILE

  // 全量导出：既当 history 原文源，也给每日摘要补「群聊 / 单聊」判断
  let exportFile = ''
  for (const sub of ['export', 'export-20261117', 'export_big']) {
    const f = path.join(analysisDir, sub, 'wechat_messages.json')
    if (fs.existsSync(f)) { exportFile = f; break }
  }
  const exportArr = exportFile ? readJson(exportFile, []) : []
  const kindIndex = {}
  if (Array.isArray(exportArr)) {
    for (const m of exportArr) {
      if (!m || typeof m !== 'object') continue
      const n = maskRoom(m.chat_room || m.conversation_id || m.talker)
      if (n) kindIndex[n] = roomKind(!!(m.is_group_chat || m.conversation_type === 'group'))
    }
  }

  const msgs = []
  const coveredDays = new Set()

  // 每日摘要（近两周）
  if (source === 'digest' || source === 'all') {
    if (fs.existsSync(outDir)) {
      const files = fs.readdirSync(outDir)
        .filter((x) => /^wx_digest_(\d{4}|\d{6}|\d{8})\.txt$/.test(x))
        .sort()
      for (const n of files) {
        try {
          const d = parseDigestFile(path.join(outDir, n), kindIndex, true)
          if (!d || !d.messages) continue
          for (const m of d.messages) { msgs.push(m); coveredDays.add(m.day) }
        } catch { /* 单个摘要损坏不影响其它 */ }
      }
    }
  }

  // 最近一次导出：合并模式下只补摘要没覆盖的日期，避免同一条消息出现两次
  if (source === 'recent' || source === 'all') {
    let recentFile = ''
    if (fs.existsSync(tmpFile)) recentFile = tmpFile
    else if (fs.existsSync(outDir)) {
      for (const d of fs.readdirSync(outDir).filter((n) => /^wx_daily_/.test(n)).sort().reverse()) {
        const f = path.join(outDir, d, 'wechat_messages.json')
        if (fs.existsSync(f)) { recentFile = f; break }
      }
    }
    if (recentFile) {
      for (const m of readJson(recentFile, [])) {
        const msg = rawToMessage(m, 'recent')
        if (!msg) continue
        if (source === 'all' && coveredDays.has(msg.day)) continue
        msgs.push(msg)
      }
    }
  }

  // 全量历史导出
  if (source === 'history' || source === 'all') {
    for (const m of Array.isArray(exportArr) ? exportArr : []) {
      const msg = rawToMessage(m, 'history')
      if (!msg) continue
      if (source === 'all' && coveredDays.has(msg.day)) continue
      msgs.push(msg)
    }
  }

  const matched = msgs.filter((m) => {
    if (wantDate && m.day !== wantDate) return false
    if (wantRoom && m.room !== wantRoom) return false
    if (wantSender && m.sender !== wantSender) return false
    if (keyword && !m.text.toLowerCase().includes(keyword)) return false
    return true
  })

  matched.sort((a, b) => (a.day === b.day ? a.time.localeCompare(b.time) : a.day.localeCompare(b.day)))

  return {
    ok: true,
    source,
    total: matched.length,
    offset,
    limit,
    hasMore: offset + limit < matched.length,
    messages: matched.slice(offset, offset + limit),
  }
}

function buildWechatSnapshot(opts = {}) {
  const outDir = opts.outDir || DEFAULT_OUT_DIR
  const analysisDir = opts.analysisDir || DEFAULT_ANALYSIS_DIR
  const tmpFile = opts.tmpFile || DEFAULT_TMP_FILE
  const generatedAt = fmtCST(Date.now())

  // 1) 最近一次导出的消息明细（只做聚合，消息原文不进快照）
  let messagesFile = ''
  let messages = []
  if (fs.existsSync(tmpFile)) {
    messagesFile = tmpFile
    messages = readJson(tmpFile, [])
  } else if (fs.existsSync(outDir)) {
    // 兜底：临时文件被清理时，找 output 下 wx_daily_* 里最新的导出
    const dirs = fs.readdirSync(outDir)
      .filter((n) => /^wx_daily_/.test(n))
      .sort()
      .reverse()
    for (const d of dirs) {
      const f = path.join(outDir, d, 'wechat_messages.json')
      if (fs.existsSync(f)) { messagesFile = f; messages = readJson(f, []); break }
    }
  }
  if (!Array.isArray(messages)) messages = []

  const recentRooms = {}
  const recentRoomDetail = {}
  const recentHours = Array(24).fill(0)
  const recentTypes = {}
  const recentDays = {}
  const recentSenders = {}
  let self = 0
  let minTs = 0
  let maxTs = 0
  for (const m of messages) {
    if (!m || typeof m !== 'object') continue
    const room = maskRoom(m.chat_room || m.conversation_id || m.talker)
    const kind = roomKind(!!(m.is_group_chat || m.conversation_type === 'group'))
    recentRooms[room] = (recentRooms[room] || 0) + 1
    const rk = `${kind}|${room}`
    const rr = recentRoomDetail[rk] || (recentRoomDetail[rk] = {
      name: room, kind, count: 0, self: 0, members: {}, days: {},
    })
    rr.count++
    const p = cstParts(m.ts)
    if (p) {
      const h = p.hour
      if (h >= 0 && h < 24) recentHours[h]++
      recentDays[p.day] = (recentDays[p.day] || 0) + 1
      rr.days[p.day] = (rr.days[p.day] || 0) + 1
      if (!minTs || p.sec < minTs) minTs = p.sec
      if (!maxTs || p.sec > maxTs) maxTs = p.sec
    }
    const typeName = TYPE_NAME[m.msg_type] || `其他(${m.msg_type ?? '?'})`
    recentTypes[typeName] = (recentTypes[typeName] || 0) + 1
    if (m.is_self) {
      self++
      rr.self++
      continue
    }
    if (isSystemName(m.sender) || String(m.sender_wxid || '') === '6') continue
    const who = maskRoom(m.sender)
    rr.members[who] = (rr.members[who] || 0) + 1
    recentSenders[who] = (recentSenders[who] || 0) + 1
  }
  const recentRoomDetails = Object.values(recentRoomDetail)
    .map((r) => finishRoom(r, 8))
    .sort((a, b) => b.count - a.count)

  const recent = {
    from: fmtCST(minTs),
    to: fmtCST(maxTs),
    total: messages.length,
    self,
    rooms: topN(recentRooms, 15),
    hours: recentHours,
    types: topN(recentTypes, 10),
    days: Object.entries(recentDays).sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, count]) => ({ date, count })),
    senders: topN(recentSenders, 15),
    roomDetails: recentRoomDetails,
  }

  // 2) 全量历史逐条导出：先算一遍，给每日摘要的旧格式补「群聊 / 单聊」判断
  const summary = readJson(path.join(analysisDir, 'analysis', 'summary.json'), null)
  const deep = readJson(path.join(analysisDir, 'deep', 'deep_insights.json'), null)
  let full = null
  for (const sub of ['export', 'export-20261117', 'export_big']) {
    const f = path.join(analysisDir, sub, 'wechat_messages.json')
    if (!fs.existsSync(f)) continue
    const arr = readJson(f, null)
    if (Array.isArray(arr) && arr.length) { full = aggregateFullExport(arr); break }
  }
  const kindIndex = {}
  for (const r of full?.rooms || []) kindIndex[r.name] = r.kind

  // 3) 每日摘要（形成近两周趋势；同时保留当天的会话 / 成员明细）
  let digests = []
  if (fs.existsSync(outDir)) {
    digests = fs.readdirSync(outDir)
      .filter((n) => /^wx_digest_(\d{4}|\d{6}|\d{8})\.txt$/.test(n))
      .map((n) => {
        try { return parseDigestFile(path.join(outDir, n), kindIndex) } catch { return null }
      })
      .filter((d) => d && d.count > 0)
      .sort((a, b) => a.date.localeCompare(b.date))
  }

  // 4) 全量历史聚合（Sep 18 起）
  let longTerm = null
  if (summary || full) {
    const hours = Array(24).fill(0)
    for (const [h, v] of Object.entries(summary?.hourly || {})) {
      const i = Number(h)
      if (i >= 0 && i < 24) hours[i] = Number(v) || 0
    }
    const types = summary
      ? Object.entries(summary.msg_type_distribution || {})
        .map(([k, count]) => ({ name: TYPE_NAME[Number(k)] || `其他(${k})`, count }))
        .sort((a, b) => b.count - a.count)
      : []
    const rooms = full?.rooms || []
    longTerm = {
      total: Number(summary?.total_messages) || full?.rooms.reduce((s, r) => s + r.count, 0) || 0,
      range: Array.isArray(summary?.time_range) && summary.time_range.length ? summary.time_range : (full?.range || []),
      conversations: Number(summary?.n_conversations) || rooms.length,
      groupConversations: Number(summary?.n_group_conversations) || rooms.filter((r) => r.kind === '群聊').length,
      selfRatio: Number(summary?.self_message_ratio) || (full ? full.self / Math.max(1, longTermTotal(full)) : 0),
      hours,
      hourBins: Object.entries(summary?.hour_bins || {}).map(([name, count]) => ({ name, count })),
      weekday: Object.entries(summary?.weekday || {}).map(([name, count]) => ({ name: WEEKDAY[name] || name, count })),
      types,
      keywords: Array.isArray(deep?.kw_all) ? deep.kw_all.slice(0, 24).map(([word, count]) => ({ word, count })) : [],
      domains: Array.isArray(deep?.top_domains) ? deep.top_domains.slice(0, 16).map(([name, count]) => ({ name, count })) : [],
      // 精细到群聊 / 人 / 日期的全量分布（来自逐条导出，只含名字 + 条数）
      groups: rooms.filter((r) => r.kind === '群聊').length,
      directs: rooms.filter((r) => r.kind === '单聊').length,
      self: full?.self || 0,
      rooms: rooms.slice(0, 60),
      people: full?.people || [],
      days: full?.days || [],
    }
  }

  return {
    ok: !!(messages.length || digests.length || longTerm),
    generatedAt,
    source: messagesFile,
    outDir,
    recent,
    digests,
    longTerm,
  }
}

function longTermTotal(full) {
  return full.rooms.reduce((s, r) => s + r.count, 0)
}

module.exports = {
  DEFAULT_OUT_DIR,
  DEFAULT_ANALYSIS_DIR,
  DEFAULT_TMP_FILE,
  buildWechatSnapshot,
  queryWechatMessages,
  maskRoom,
}
