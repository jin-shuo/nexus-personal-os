/**
 * 隐私清洗层
 *
 * 站点会长期展示每日归档与人生事件，其中不可避免地出现真实姓名，以及
 * 涉及他人的负面细节（谁背叛了谁、某位长辈的心理低谷、家庭内部冲突）。
 * 这一层在数据进入 store 时统一洗一遍，之后所有出口（列表标题、摘要、
 * Markdown 正文、全局搜索、导出）拿到的都是脱敏文本，不用逐处包一层。
 *
 * 为什么不在渲染层做：全站有十几处文本出口，逐个包 scrub 一定会漏；
 * 而且搜索、摘要、导出各有一条独立路径。数据层洗一次最省心。
 *
 * 原始完整档案仍在 README / Obsidian 里，站点这份只是脱敏视图。
 *
 * 规则分三层，必须按 短语 → 姓名 的顺序跑：
 *   1. SEGMENTS：整句级改写，原文里含姓名的长句，先整句换掉再去处理姓名，
 *      否则姓名先被替换会打断这些长句的匹配。
 *   2. NAMES：真名 → 角色化代号（老师 / 同学甲 / 前任 A / 妹妹）。
 *   3. 其余：不做（不留任何"某某"占位符，读起来要像正常中文）。
 */

import rules from '@/data/privacy-rules.json'

/** 整句级改写：涉及他人的负面细节，压成不指向具体人的表述 */
const SEGMENTS = rules.segments as [string, string][]

/** 真名 → 角色化代号。按长度降序匹配，避免短名吃掉长名 */
const NAMES = rules.names as [string, string][]

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function buildReplacer(pairs: [string, string][]) {
  if (!pairs.length) return (t: string) => t
  const dict = new Map(pairs)
  // 长串优先：只跑一遍，替换结果不会被后续规则二次命中（避免「本人」里的字再被换）
  const keys = [...dict.keys()].sort((a, b) => b.length - a.length)
  const re = new RegExp(keys.map(escapeRe).join('|'), 'g')
  return (t: string) => t.replace(re, (m) => dict.get(m) ?? m)
}

const scrubSegments = buildReplacer(SEGMENTS)
const scrubNames = buildReplacer(NAMES)

/** 单段文本脱敏 */
export function scrub(text: string): string {
  if (!text) return text
  // 不含任何待替换片段就提前返回：绝大部分文本走这条快路，避免两次正则扫描
  let out = scrubSegments(text)
  out = scrubNames(out)
  return out
}

/** 是否含需要脱敏的内容（给同步脚本筛选用） */
export function needsScrub(text: string): boolean {
  return scrub(text) !== text
}

/** 递归清洗任意数据结构里的字符串（id / 日期 / 枚举不含中文姓名，不需要额外白名单） */
function scrubDeep<T>(value: T, skipKeys: Set<string>): T {
  if (typeof value === 'string') return scrub(value) as unknown as T
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, skipKeys)) as unknown as T
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      // id 是随机串，不必扫描；标签颜色之类的短值也跳过，省点开销
      out[k] = skipKeys.has(k) ? v : scrubDeep(v, skipKeys)
    }
    return out as unknown as T
  }
  return value
}

const SKIP_KEYS = new Set(['id', 'color', 'icon', 'href', 'url'])

/**
 * 全量脱敏。返回新对象，不改入参。
 * 每篇日记重新跑一遍的成本约 1-3ms（10 万字量级），只在数据进 store 时跑一次。
 */
export function scrubAll<T>(data: T): T {
  const out = scrubDeep(data, SKIP_KEYS) as Record<string, unknown> & T
  const before = (data as Record<string, unknown> | null)?.profile as Record<string, unknown> | undefined
  const after = out?.profile as Record<string, unknown> | undefined
  // 头像缩写取自真名时会留下名字里的单字（如「烁」）。名字被换掉后同步换掉缩写。
  if (before && after && typeof before.name === 'string' && before.name !== after.name) {
    after.avatarInitials = String(after.name || '我').slice(0, 1).toUpperCase()
  }
  return out
}

/** 脱敏规则版本。改动规则时 +1，老数据会被再洗一次 */
export const PRIVACY_VERSION = 1
