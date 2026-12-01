import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { TaskPriority, LearningCategory, ThoughtCategory, ProjectStatus, ExperimentStatus, LifeEventType, AIModelStatus } from '@/types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/* ---------- 日期工具 ---------- */

export function toDateStr(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayStr(): string {
  return toDateStr(new Date())
}

export function daysAgo(n: number): string {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return toDateStr(d)
}

export function addDays(iso: string, n: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return toDateStr(d)
}

export function fmtDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso.length > 10 ? iso : iso + 'T00:00:00')
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`
}

export function fmtDateShort(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso.length > 10 ? iso : iso + 'T00:00:00')
  return `${d.getMonth() + 1}/${d.getDate()}`
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function relativeTime(iso: string): string {
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} 小时前`
  const day = Math.floor(hour / 24)
  if (day < 7) return `${day} 天前`
  if (day < 30) return `${Math.floor(day / 7)} 周前`
  return fmtDateShort(toDateStr(d))
}

/** 本周周一日期 */
export function weekStartStr(offsetWeeks = 0): string {
  const d = new Date()
  const day = d.getDay() === 0 ? 7 : d.getDay()
  d.setDate(d.getDate() - day + 1 + offsetWeeks * 7)
  return toDateStr(d)
}

export function isOverdue(due?: string, done = false): boolean {
  if (!due || done) return false
  return due < todayStr()
}

/* ---------- 元数据映射 ---------- */

export const priorityMeta: Record<TaskPriority, { label: string; dot: string; badge: string }> = {
  high: { label: '高', dot: 'bg-red-500', badge: 'bg-red-500/10 text-red-600 dark:text-red-400' },
  medium: { label: '中', dot: 'bg-amber-500', badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  low: { label: '低', dot: 'bg-sky-500', badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
}

export const projectStatusMeta: Record<ProjectStatus, { label: string; badge: string }> = {
  planning: { label: '规划中', badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  active: { label: '进行中', badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  done: { label: '已完成', badge: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400' },
}

export const experimentStatusMeta: Record<ExperimentStatus, { label: string; badge: string }> = {
  planned: { label: '计划中', badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400' },
  running: { label: '运行中', badge: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  done: { label: '已完成', badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  failed: { label: '未达预期', badge: 'bg-red-500/10 text-red-600 dark:text-red-400' },
}

export const lifeEventTypeMeta: Record<LifeEventType, { label: string }> = {
  event: { label: '人生事件' },
  decision: { label: '决策复盘' },
  summary: { label: '阶段总结' },
}

/**
 * AI 履历档位。
 * 三档刻意用「用量」而不是「能力」来分：能力强但一年开两次的，
 * 也不该和每天都在用的挤在同一层里。
 */
export const aiModelStatusMeta: Record<
  AIModelStatus,
  { label: string; badge: string; dot: string; hint: string }
> = {
  primary: {
    label: '主力在用',
    badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    hint: '每天都会打开的',
  },
  tried: {
    label: '试过用过',
    badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    dot: 'bg-sky-500',
    hint: '跑通过，但不是日常主力',
  },
  evaluated: {
    label: '评估过未主力',
    badge: 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400',
    dot: 'bg-zinc-400',
    hint: '看过、比过，没进工作流',
  },
}

/** 履历展示顺序：主力 → 试过 → 评估 */
export const aiModelStatusOrder: AIModelStatus[] = ['primary', 'tried', 'evaluated']

/** 分类 → 色点（克制的小圆点风格，避免花哨） */
const catDotMap: Record<string, string> = {
  Philosophy: 'bg-violet-500',
  Psychology: 'bg-rose-500',
  Technology: 'bg-cyan-500',
  Economics: 'bg-amber-500',
  'Personal Thoughts': 'bg-emerald-500',
  Other: 'bg-zinc-400',
  'Artificial Intelligence': 'bg-violet-500',
  'Computer Science': 'bg-cyan-500',
}

export function catDot(cat: string): string {
  return catDotMap[cat] ?? 'bg-zinc-400'
}

export const thoughtCategories: ThoughtCategory[] = [
  'Philosophy', 'Psychology', 'Technology', 'Economics', 'Personal Thoughts', 'Other',
]

export const learningCategories: LearningCategory[] = [
  'Philosophy', 'Psychology', 'Economics', 'Artificial Intelligence', 'Computer Science',
]

/** 简单计算课程进度：有知识点按掌握比例，否则用手动值 */
export function courseProgress(c: { progress: number; points: { mastered: boolean }[] }): number {
  if (c.points.length > 0) {
    const mastered = c.points.filter((p) => p.mastered).length
    return Math.round((mastered / c.points.length) * 100)
  }
  return c.progress
}

/** 学习连续天数（允许今天没学但昨天学了，从今天或昨天起向前数） */
export function learningStreak(records: { date: string }[]): number {
  const days = new Set(records.map((r) => r.date))
  const t = todayStr()
  let cursor = days.has(t) ? t : days.has(addDays(t, -1)) ? addDays(t, -1) : null
  if (!cursor) return 0
  let streak = 0
  while (days.has(cursor)) {
    streak++
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function minutesOfDay(records: { date: string; minutes: number }[], date: string): number {
  return records.filter((r) => r.date === date).reduce((s, r) => s + r.minutes, 0)
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export function excerpt(text: string, len = 90): string {
  const t = text.replace(/[#*`>\-]/g, '').replace(/\s+/g, ' ').trim()
  return t.length > len ? t.slice(0, len) + '…' : t
}

/** 标题里的二级分类前缀，如「知识·xxx」「战略·xxx」「长期记忆·xxx」「B1｜xxx」 */
const TITLE_PREFIX = /^([^\s·・｜|]{1,8})\s*[·・｜|]\s*(\S.*)$/

/**
 * 把「二级分类前缀」从标题里拆出来。
 *
 * 导入的笔记标题常写成「知识·生活情景观察：下山被情侣回头看」这种形式，
 * 前缀本身和卡片上的分类徽章重复；直接整串当标题渲染，会出现「知识」两个
 * 大字顶在最前面的观感。拆出来后前缀降级成小标签，标题只留真正的内容。
 *
 * 只在分隔符前是短词（≤8 字、无空格）时才拆，避免把「不是·而是」这类
 * 正常断句误判。
 */
export function splitTitlePrefix(raw: string): { prefix: string; title: string } {
  const m = TITLE_PREFIX.exec(raw.trim())
  if (!m) return { prefix: '', title: raw }
  return { prefix: m[1], title: m[2].trim() }
}

