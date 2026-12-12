/**
 * 备份 / 恢复工具。
 *
 * 为什么单独抽出来：导出原先是在设置页里手写字段清单，加藏书阁之后那份清单
 * 没跟上——用户点「导出」以为备份完整，实际整张书架都没进文件；booksSeeded、
 * archiveJournalSkipped 这类"删过就别再长回来"的标记也一样漏掉，恢复后删掉的
 * 书和日记会复活。
 *
 * 现在改成从 store 状态整体抽取（只剔除函数型 action），以后加新集合自动进备份。
 * 这个模块同时也是桌面版（exe）数据迁移的地基：导出/导入不依赖浏览器下载行为时，
 * 换成 Electron 的文件对话框只要复用 buildBackup / parseBackup 这两个纯函数。
 */
import type { NexusData } from '@/types'

/** 备份文件的身份标识 */
export const BACKUP_APP = 'nexus-personal-os'
/** 当前备份格式版本；高于它的文件拒绝导入，防止高版本字段被低版本悄悄吞掉 */
export const BACKUP_VERSION = 1
/** 元信息键名；导入时剥掉，绝不写进 store */
export const META_KEY = '__meta'

/** 会进备份的集合字段（统计条数、导入校验都以这份为准） */
export const COLLECTION_KEYS = [
  'thoughts', 'journals', 'moods', 'lifeEvents',
  'courses', 'learningRecords', 'mistakes',
  'tasks', 'projects', 'goals',
  'aiModels', 'agents', 'prompts',
  'experiments', 'weeklyReviews', 'books',
] as const

export type CollectionKey = (typeof COLLECTION_KEYS)[number]

export interface BackupMeta {
  app: string
  exportedAt: string
  /** 各集合条数：导入时和文件对照，也让用户看得见"备份里到底有什么" */
  counts: Record<string, number>
}

/** 从 store 状态生成备份文本。剔除函数（action）与旧元信息 */
export function buildBackup(state: Record<string, unknown>): { json: string; meta: BackupMeta } {
  const data: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(state)) {
    if (typeof value === 'function') continue
    if (key === META_KEY) continue
    data[key] = value
  }
  if (typeof data.version !== 'number') data.version = BACKUP_VERSION

  const counts: Record<string, number> = {}
  for (const key of COLLECTION_KEYS) {
    const value = data[key]
    if (Array.isArray(value)) counts[key] = value.length
  }

  const meta: BackupMeta = {
    app: BACKUP_APP,
    exportedAt: new Date().toISOString(),
    counts,
  }

  // 元信息放最前，人打开文件一眼能看到"哪台机器、什么时候、多少条"
  return { json: JSON.stringify({ [META_KEY]: meta, ...data }, null, 2), meta }
}

export function sumCounts(counts: Record<string, number>): number {
  return Object.values(counts).reduce((a, b) => a + b, 0)
}

/** 文件名用的本地时间戳：用本地时间，避免晚上导出却标着第二天 */
export function fileStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

export interface BackupCheck {
  error: string | null
  counts: Record<string, number>
}

/**
 * 校验一个"备份形状的对象"。
 *
 * 刻意比老版宽松：**允许缺失集合**。藏书阁上线前导出的老备份没有 books 字段，
 * 严格校验会直接拒掉，等于用户的旧备份永远恢复不了。缺失的字段交给
 * normalizeData 补齐；存在但格式不对的仍然拒。
 *
 * 这个函数被两处共用：parseBackup（读文件）与 store 的 validateData（直接收对象），
 * 保证"导入"和"校验"永远同一套规则，不会再出现两处判断不一致。
 */
export function checkBackupObject(obj: Record<string, unknown>): BackupCheck {
  const counts: Record<string, number> = {}
  if (typeof obj.version !== 'number') {
    return { error: '缺少 version 字段，这可能不是 NEXUS 的备份文件', counts }
  }
  if (obj.version > BACKUP_VERSION) {
    return { error: `备份版本 ${obj.version} 高于当前支持的 ${BACKUP_VERSION}，请先升级程序`, counts }
  }

  const hasProfile = typeof obj.profile === 'object' && obj.profile !== null
  const hasSettings = typeof obj.settings === 'object' && obj.settings !== null
  const hasCollection = COLLECTION_KEYS.some((k) => Array.isArray(obj[k]))
  if (!hasProfile && !hasSettings && !hasCollection) {
    return { error: '看起来不是 NEXUS 备份：没有个人信息，也没有任何数据集合', counts }
  }

  for (const key of COLLECTION_KEYS) {
    if (!(key in obj)) continue
    const arr = obj[key]
    if (!Array.isArray(arr)) return { error: `字段 ${key} 不是数组`, counts }
    for (const item of arr) {
      if (typeof item !== 'object' || item === null || !('id' in (item as object))) {
        return { error: `${key} 中存在缺少 id 的条目`, counts }
      }
    }
    counts[key] = arr.length
  }
  return { error: null, counts }
}

export type ParseResult =
  | { ok: true; data: NexusData; meta: Partial<BackupMeta>; counts: Record<string, number> }
  | { ok: false; error: string }

/** 解析备份文本（读文件后的第一步） */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: '文件不是有效的 JSON' }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: '文件内容不是备份对象' }
  }

  const obj = raw as Record<string, unknown>
  const meta = (typeof obj[META_KEY] === 'object' && obj[META_KEY] !== null
    ? obj[META_KEY]
    : undefined) as Partial<BackupMeta> | undefined

  // 元信息只在读文件时存在，剥掉再交给 store，免得污染归一化
  const data: Record<string, unknown> = { ...obj }
  delete data[META_KEY]

  const check = checkBackupObject(data)
  if (check.error) return { ok: false, error: check.error }

  return { ok: true, data: data as unknown as NexusData, meta: meta ?? {}, counts: check.counts }
}

/* ---------------- 导入前的本地留档 ----------------
 * 导入是覆盖性操作，误点一个旧备份就可能把一周的记录抹掉。导入前把当前数据
 * 存进一个独立键（不进 persist、不参与归一化），随时可回滚。
 */

const PRE_IMPORT_KEY = 'nexus-pre-import'

export interface PreImportStash {
  at: string
  /** 导入前的备份 JSON 原文 */
  json: string
  /** 这次导入的是什么文件，回滚提示里说清楚 */
  fileName: string
}

/** 存导入前快照；容量不足返回 false（不阻断导入，但要提示） */
export function savePreImport(stash: PreImportStash): boolean {
  try {
    localStorage.setItem(PRE_IMPORT_KEY, JSON.stringify(stash))
    return true
  } catch {
    return false
  }
}

export function readPreImport(): PreImportStash | null {
  try {
    const raw = localStorage.getItem(PRE_IMPORT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PreImportStash
    if (typeof parsed?.json !== 'string') return null
    return parsed
  } catch {
    return null
  }
}

export function clearPreImport(): void {
  try {
    localStorage.removeItem(PRE_IMPORT_KEY)
  } catch {
    /* 忽略：清不掉也不影响主流程 */
  }
}
