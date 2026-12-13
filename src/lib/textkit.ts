/**
 * 本地文本工具内核（纯函数，零依赖）。
 *
 * 全部在渲染进程里算，不联网、不落盘 —— 工具箱要的是「点一下真出结果」，
 * 而不是再排一排站外链接。
 */

/* ---------------- 统计 ---------------- */

export interface TextStats {
  /** 含空格的字符数（按 Unicode 码点计，emoji 算 1 个） */
  chars: number
  /** 去掉所有空白后的字符数 */
  charsNoSpace: number
  /** 汉字个数 */
  han: number
  /** 英文单词数 */
  words: number
  lines: number
  nonEmptyLines: number
  /** 去重后的非空行数 */
  uniqueLines: number
  paragraphs: number
  /** 按每分钟 400 字估算的阅读时长（分钟，保留 1 位） */
  readingMinutes: number
}

const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g
const WORD_RE = /[A-Za-z]+(?:['’-][A-Za-z]+)*/g

export function textStats(input: string): TextStats {
  const s = input ?? ''
  const chars = [...s].length
  const charsNoSpace = [...s.replace(/\s/g, '')].length
  const han = (s.match(HAN_RE) ?? []).length
  const words = (s.match(WORD_RE) ?? []).length
  const allLines = s.split(/\r?\n/)
  const nonEmpty = allLines.map((l) => l.trim()).filter(Boolean)
  const paragraphs = s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).length
  const readingMinutes = Math.round(((han + words) / 400) * 10) / 10
  return {
    chars,
    charsNoSpace,
    han,
    words,
    lines: allLines.length,
    nonEmptyLines: nonEmpty.length,
    uniqueLines: new Set(nonEmpty).size,
    paragraphs,
    readingMinutes,
  }
}

/* ---------------- 清洗 ---------------- */

export interface CleanOptions {
  /** 去掉每行首尾空白 */
  trimLines: boolean
  /** 丢掉空行 */
  dropEmpty: boolean
  /** 丢掉重复行（保留首次出现） */
  dedupe: boolean
  /** 按字符序排序（中文按码点，不按拼音） */
  sortLines: boolean
  /** 合并行内连续空白为一个空格 */
  collapseSpaces: boolean
}

export const DEFAULT_CLEAN: CleanOptions = {
  trimLines: true,
  dropEmpty: true,
  dedupe: true,
  sortLines: false,
  collapseSpaces: false,
}

export function cleanText(input: string, opts: CleanOptions): string {
  let lines = (input ?? '').split(/\r?\n/)
  if (opts.collapseSpaces) lines = lines.map((l) => l.replace(/[ \t\u3000]+/g, ' '))
  if (opts.trimLines) lines = lines.map((l) => l.trim())
  if (opts.dropEmpty) lines = lines.filter((l) => l !== '')
  if (opts.dedupe) {
    const seen = new Set<string>()
    lines = lines.filter((l) => (seen.has(l) ? false : (seen.add(l), true)))
  }
  if (opts.sortLines) lines = [...lines].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  return lines.join('\n')
}

/* ---------------- JSON ---------------- */

export type JsonResult = { ok: true; out: string } | { ok: false; error: string }

/** 把 V8 的 "at position N" 换算成行列，报错给到行号才有用 */
function jsonErrorDetail(err: unknown, src: string): string {
  const msg = err instanceof Error ? err.message : String(err)
  const m = msg.match(/position (\d+)/)
  if (!m) return msg
  const pos = Number(m[1])
  const before = src.slice(0, pos)
  const line = before.split(/\n/).length
  const col = pos - before.lastIndexOf('\n')
  return `${msg}（第 ${line} 行第 ${col} 列）`
}

export function formatJson(input: string, mode: 'pretty' | 'minify', indent = 2): JsonResult {
  const src = input ?? ''
  if (!src.trim()) return { ok: false, error: '内容为空' }
  try {
    const value = JSON.parse(src)
    const out = mode === 'pretty' ? JSON.stringify(value, null, indent) : JSON.stringify(value)
    return { ok: true, out }
  } catch (err) {
    return { ok: false, error: jsonErrorDetail(err, src) }
  }
}

/* ---------------- Base64 ---------------- */

export function base64Encode(input: string): string {
  const bytes = new TextEncoder().encode(input ?? '')
  let bin = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  }
  return btoa(bin)
}

export function base64Decode(input: string): JsonResult {
  const src = (input ?? '').replace(/\s/g, '')
  if (!src) return { ok: false, error: '内容为空' }
  if (!/^[A-Za-z0-9+/_-]*={0,2}$/.test(src)) return { ok: false, error: '不是合法的 Base64 字符' }
  try {
    const normalized = src.replace(/-/g, '+').replace(/_/g, '/')
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4))
    const bin = atob(normalized + pad)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return { ok: true, out: new TextDecoder('utf-8', { fatal: false }).decode(bytes) }
  } catch {
    return { ok: false, error: '解码失败：内容不是有效的 Base64' }
  }
}

/* ---------------- 输出 ---------------- */

export function downloadText(filename: string, text: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  // 立刻 revoke 会让部分 Chromium 版本的下载取不到数据，等一帧后再释放
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    /* 走下面的兜底 */
  }
  try {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  } catch {
    return false
  }
}
