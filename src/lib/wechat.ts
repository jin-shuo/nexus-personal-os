import bundled from '@/data/wechat/summary.json'

export type RoomKind = '群聊' | '单聊'

export interface RoomDetail {
  name: string
  kind: RoomKind
  count: number
  self: number
  members: { name: string; count: number }[]
  memberCount: number
  days: { date: string; count: number }[]
  first?: string
  last?: string
}

export interface PersonStat {
  name: string
  count: number
  rooms: { name: string; count: number }[]
  roomCount: number
}

/** 一条清洗后的消息原文（只在桌面版按需取，不写进打包快照） */
export interface WechatMessage {
  source: string
  day: string
  time: string
  room: string
  roomKind: RoomKind
  sender: string
  isSelf: boolean
  type: string
  text: string
  domain: string
  url: string
  chars: number
}

export interface WechatMessageQuery {
  source?: 'digest' | 'recent' | 'history' | 'all'
  date?: string
  room?: string
  sender?: string
  keyword?: string
  limit?: number
  offset?: number
}

export interface WechatMessageResult {
  ok: boolean
  error?: string
  total: number
  hasMore: boolean
  messages: WechatMessage[]
}

/** 只含统计的微信快照：不含消息原文，也不进 localStorage */
export interface WechatSnapshot {
  ok?: boolean
  generatedAt?: string
  source?: string
  outDir?: string
  error?: string
  recent: {
    from: string
    to: string
    total: number
    self: number
    rooms: { name: string; count: number }[]
    hours: number[]
    types: { name: string; count: number }[]
    days: { date: string; count: number }[]
    senders: { name: string; count: number }[]
    roomDetails: RoomDetail[]
  }
  digests: {
    date: string
    count: number
    rooms: number
    topRoom: string
    hours: number[]
    groups: number
    directs: number
    self: number
    roomDetails: RoomDetail[]
  }[]
  longTerm: {
    total: number
    range: string[]
    conversations: number
    groupConversations: number
    selfRatio: number
    hours: number[]
    hourBins: { name: string; count: number }[]
    weekday: { name: string; count: number }[]
    types: { name: string; count: number }[]
    keywords: { word: string; count: number }[]
    domains: { name: string; count: number }[]
    groups: number
    directs: number
    self: number
    rooms: RoomDetail[]
    people: PersonStat[]
    days: { date: string; count: number; groups: number; directs: number }[]
  } | null
}

const injected = (globalThis as { nexusDesktop?: { wechatBundle?: WechatSnapshot } })
  .nexusDesktop?.wechatBundle

/** 桌面版有本地预取就用它，网页版用打包时生成的脱敏快照 */
export const wechatFromLocal = !!(injected && injected.ok)
export const wechatInitial: WechatSnapshot = (wechatFromLocal ? injected! : bundled) as WechatSnapshot

export function reloadWechat(): Promise<WechatSnapshot> {
  const desktop = (globalThis as {
    nexusDesktop?: { reloadWechat?: () => Promise<WechatSnapshot> }
  }).nexusDesktop
  if (desktop?.reloadWechat) return desktop.reloadWechat()
  return Promise.resolve(wechatInitial)
}

/** 桌面版才能读本机原始聊天记录；网页版会返回 ok:false */
export const wechatMessagesAvailable = !!(globalThis as {
  nexusDesktop?: { wechatMessages?: unknown }
}).nexusDesktop?.wechatMessages

export async function fetchWechatMessages(q: WechatMessageQuery): Promise<WechatMessageResult> {
  const desktop = (globalThis as {
    nexusDesktop?: { wechatMessages?: (q: WechatMessageQuery) => Promise<WechatMessageResult> }
  }).nexusDesktop
  if (!desktop?.wechatMessages) {
    return { ok: false, error: '原文只在桌面版本机可读', total: 0, hasMore: false, messages: [] }
  }
  try {
    const res = await desktop.wechatMessages(q)
    return res && typeof res === 'object'
      ? res
      : { ok: false, error: '读取失败', total: 0, hasMore: false, messages: [] }
  } catch (e) {
    return { ok: false, error: (e as Error)?.message || '读取失败', total: 0, hasMore: false, messages: [] }
  }
}

/** 24 小时数组 → 时段分桶 */
export function hourBins(hours: number[]): { name: string; count: number }[] {
  const arr = Array.isArray(hours) ? hours : []
  const sum = (a: number, b: number) => arr.slice(a, b).reduce((s, v) => s + (Number(v) || 0), 0)
  return [
    { name: '凌晨 0–6 点', count: sum(0, 6) },
    { name: '早上 6–9 点', count: sum(6, 9) },
    { name: '上午 9–12 点', count: sum(9, 12) },
    { name: '午间 12–14 点', count: sum(12, 14) },
    { name: '下午 14–18 点', count: sum(14, 18) },
    { name: '晚上 18–22 点', count: sum(18, 22) },
    { name: '深夜 22–24 点', count: sum(22, 24) },
  ]
}
