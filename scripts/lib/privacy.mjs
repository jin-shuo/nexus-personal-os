/**
 * 同步脚本共用的脱敏器。
 *
 * 规则唯一来源是 src/data/privacy-rules.json，与前端 src/lib/privacy.ts 共用。
 * 顺序必须是「整句 → 姓名」，和前端保持一致；长键优先，避免短名字吃掉长名字。
 */
import fs from 'node:fs'
import path from 'node:path'

export function loadPrivacyRules(root) {
  const file = path.join(root, 'src', 'data', 'privacy-rules.json')
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

export function makeScrubber(rules) {
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

  const buildReplacer = (pairs) => {
    if (!Array.isArray(pairs) || pairs.length === 0) return (text) => text
    const dict = new Map(pairs)
    const keys = [...dict.keys()].sort((a, b) => b.length - a.length)
    const re = new RegExp(keys.map(escapeRe).join('|'), 'g')
    return (text) => String(text ?? '').replace(re, (m) => dict.get(m) ?? m)
  }

  const segments = buildReplacer(rules?.segments)
  const names = buildReplacer(rules?.names)
  return (text) => names(segments(text))
}

/** 只清洗文本字段，数字/布尔/数组原样返回 */
export function scrubDeep(value, scrub) {
  if (typeof value === 'string') return scrub(value)
  if (Array.isArray(value)) return value.map((v) => scrubDeep(v, scrub))
  if (value && typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value)) out[k] = scrubDeep(v, scrub)
    return out
  }
  return value
}
