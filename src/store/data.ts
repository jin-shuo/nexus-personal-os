import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type {
  NexusData, ID, Thought, JournalEntry, MoodRecord, LifeEvent,
  LearningCourse, LearningRecord, Mistake, Task, Project, Goal,
  AIModel, AgentWorkflow, PromptTemplate, Experiment, WeeklyReview, Book,
  UserProfile, Settings, AIModelConfig, AIModelStatus,
  ThoughtCategory, LearningCategory, LifeEventType, TaskPriority, ProjectStatus, ExperimentStatus,
} from '@/types'
import { createSeed, createDemoSeed, createSeedModels } from '@/data/seed'
import { createSeedAgents, createSeedPrompts } from '@/data/seed-ai'
import { createSeedBooks, SEED_PATCHES, CURRENT_SEED_PATCH } from '@/data/book-seed'
import aiTerms from '@/data/ai-terms.json'
import { uid } from '@/lib/utils'
import { PRIVACY_VERSION, scrubAll } from '@/lib/privacy'
import { COLLECTION_KEYS, checkBackupObject } from '@/lib/backup'
import { createDebouncedStorage } from './debouncedStorage'

const AI_TERMS_VERSION = 1

/** 把联网术语表填进空白的「AI基础名词」课程，只在版本落后时执行一次 */
function injectAiTerms(data: NexusData): NexusData {
  if ((data.aiTermsVersion ?? 0) >= AI_TERMS_VERSION) return data
  const courses = data.courses.map((c) => {
    // 只认自己的课，且已有知识点说明用户改过，绝不覆盖
    if (!c.title.includes('AI基础名词') || c.points.length > 0) return c
    return {
      ...c,
      points: aiTerms.map((t) => ({
        id: uid(),
        content: t.name,
        layer: t.layer,
        detail: [
          `【层级】${t.layer}`,
          `【别称】${t.alias}`,
          `【解释】${t.desc}`,
          `【应用】${t.usage}`,
          `【关联】${t.related}`,
        ].join('\n'),
        mastered: false,
      })),
      updatedAt: new Date().toISOString(),
    }
  })
  return { ...data, courses, aiTermsVersion: AI_TERMS_VERSION }
}

type Collections =
  | 'thoughts' | 'journals' | 'moods' | 'lifeEvents'
  | 'courses' | 'learningRecords' | 'mistakes'
  | 'tasks' | 'projects' | 'goals' | 'prompts'
  | 'experiments' | 'weeklyReviews' | 'aiModels' | 'agents' | 'books'

/** 集合字段清单与备份/导入校验共用一份（见 lib/backup），避免两处漂移 */
const REQUIRED_ARRAYS: Collections[] = [...COLLECTION_KEYS]

export interface DataState extends NexusData {
  setProfile: (p: Partial<UserProfile>) => void
  setSettings: (s: Partial<Settings>) => void
  addItem: <K extends Collections>(key: K, item: DataState[K][number]) => void
  updateItem: <K extends Collections>(key: K, id: ID, patch: Partial<DataState[K][number]>) => void
  removeItem: <K extends Collections>(key: K, id: ID) => void
  /** 用每日归档补齐缺失的日记，返回实际变更条数 */
  syncArchiveJournals: (items: { date: string; title: string; content: string }[]) => number
  updateModelConfig: (id: ID, config: AIModelConfig | undefined) => void
  /**
   * 删除一条 AI 履历。
   * 必须用这个而不是通用 removeItem：它会置 aiModelsSeeded，
   * 否则删空后每次刷新都会被示例数据重新填满，看起来像"删除失效"。
   */
  removeModel: (id: ID) => void
  /** 空态兜底：重新载入示例履历 */
  restoreExampleModels: () => void
  /** 空态兜底：重新载入示例 Prompt 库 */
  restoreExamplePrompts: () => void
  /** 空态兜底：重新载入示例 Agent 工作流 */
  restoreExampleAgents: () => void
  /** 校验并导入 JSON 数据，返回错误信息（成功返回 null） */
  importData: (raw: unknown) => string | null
  resetDemo: () => void
  clearAll: () => void
  /**
   * 连书架一起清空。
   * 用在「数据迁到桌面版后给网站清场」：网站不再保留任何个人内容，
   * 但 AI 实验室的示例履历/工作流/Prompt 属于系统内容，仍然保留。
   */
  clearAllHard: () => void
}

/** 校验导入数据的结构（规则见 lib/backup 的 checkBackupObject，与之共用） */
export function validateData(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return '文件内容不是有效的 JSON 对象'
  }
  return checkBackupObject(raw as Record<string, unknown>).error
}

/* ============================================================
 * 数据归一化（Normalization）
 * 导入的 JSON / localStorage 旧数据可能字段残缺、枚举值不合法
 * （例如用中文代替英文常量、profile 缺少 avatarInitials）。
 * 这些"脏数据"会让页面在渲染时访问 undefined 属性而抛错，
 * 进而导致整棵 React 树崩溃 → 全站白屏。
 * 这里在数据进入 store 前统一清洗：补全必填字段、纠正枚举、
 * 保证数组/日期/数字类型正确。清洗只"补缺"，不改合法值。
 * ============================================================ */

const LIFE_EVENT_TYPES: LifeEventType[] = ['event', 'decision', 'summary']
const THOUGHT_CATEGORY_VALUES: ThoughtCategory[] = [
  'Philosophy', 'Psychology', 'Technology', 'Economics', 'Personal Thoughts', 'Other',
]
const LEARNING_CATEGORY_VALUES: LearningCategory[] = [
  'Philosophy', 'Psychology', 'Economics', 'Artificial Intelligence', 'Computer Science',
]
const PROJECT_STATUS_VALUES: ProjectStatus[] = ['planning', 'active', 'done']
const TASK_PRIORITY_VALUES: TaskPriority[] = ['high', 'medium', 'low']
const EXPERIMENT_STATUS_VALUES: ExperimentStatus[] = ['planned', 'running', 'done', 'failed']
const AI_MODEL_STATUS_VALUES: AIModelStatus[] = ['primary', 'tried', 'evaluated']

/** 中文/口语别名 → 合法枚举值 */
const ENUM_ALIASES: Record<string, Record<string, string>> = {
  lifeEventType: {
    事件: 'event', 人生事件: 'event', 经历: 'event',
    决策: 'decision', 决策复盘: 'decision', 决定: 'decision',
    总结: 'summary', 阶段总结: 'summary', 复盘: 'summary',
  },
  thoughtCategory: {
    哲学: 'Philosophy', 思想: 'Philosophy', 深度思辨: 'Philosophy', 思辨: 'Philosophy', 认知: 'Philosophy',
    心理: 'Psychology', 心理学: 'Psychology', 人格: 'Psychology', 人格与价值观: 'Psychology', 自我: 'Psychology',
    技术: 'Technology', 科技: 'Technology', 知识与学习: 'Technology', 学习: 'Technology', AI: 'Technology', 人工智能: 'Technology',
    经济: 'Economics', 经济学: 'Economics', 商业: 'Economics', 理财: 'Economics',
    人生战略: 'Personal Thoughts', 个人: 'Personal Thoughts', 随想: 'Personal Thoughts', 生活: 'Personal Thoughts', 战略: 'Personal Thoughts',
    其他: 'Other',
  },
  learningCategory: {
    哲学: 'Philosophy', 心理: 'Psychology', 心理学: 'Psychology',
    经济: 'Economics', 经济学: 'Economics', 专业课: 'Economics', 商科: 'Economics', 市场营销: 'Economics',
    人工智能: 'Artificial Intelligence', AI: 'Artificial Intelligence',
    技术: 'Computer Science', 计算机: 'Computer Science', 编程: 'Computer Science', 编程与算法: 'Computer Science',
  },
  projectStatus: {
    规划中: 'planning', 计划中: 'planning', 规划: 'planning', 待启动: 'planning', 想法: 'planning',
    进行中: 'active', 活跃: 'active', 开发中: 'active', 写作中: 'active', 进行: 'active', 在研: 'active',
    已完成: 'done', 完成: 'done', 已上线: 'done', 已发布: 'done', 已交付: 'done', 结束: 'done',
  },
  taskPriority: {
    高: 'high', 紧急: 'high', 重要: 'high',
    中: 'medium', 普通: 'medium', 一般: 'medium',
    低: 'low', 次要: 'low', 不急: 'low',
  },
  experimentStatus: {
    计划中: 'planned', 规划中: 'planned', 待开始: 'planned',
    运行中: 'running', 进行中: 'running',
    已完成: 'done', 完成: 'done',
    未达预期: 'failed', 失败: 'failed',
  },
  aiModelStatus: {
    主力: 'primary', 主力在用: 'primary', 在用: 'primary', 常用: 'primary',
    日常主力: 'primary', 主用: 'primary', 每天用: 'primary',
    试过: 'tried', 用过: 'tried', 试过用过: 'tried', 体验过: 'tried',
    偶尔用: 'tried', 跑通过: 'tried', 备用: 'tried',
    评估: 'evaluated', 评估过: 'evaluated', 评估过未主力: 'evaluated',
    未主力: 'evaluated', 备选: 'evaluated', 观望: 'evaluated', 仅了解: 'evaluated',
  },
}

function coerceEnum<T extends string>(
  value: unknown,
  allowed: T[],
  aliases: Record<string, string> | undefined,
  fallback: T,
): T {
  if (typeof value === 'string') {
    const raw = value.trim()
    if ((allowed as string[]).includes(raw)) return raw as T
    if (aliases) {
      const hit = aliases[raw] ?? aliases[raw.toLowerCase()]
      if (hit && (allowed as string[]).includes(hit)) return hit as T
    }
  }
  return fallback
}

function str(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number') return String(v)
  return fallback
}

function num(v: unknown, fallback = 0, min = -Infinity, max = Infinity): number {
  let n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  if (!Number.isFinite(n)) n = fallback
  return Math.min(max, Math.max(min, n))
}

function bool(v: unknown, fallback = false): boolean {
  if (typeof v === 'boolean') return v
  if (v === 'true' || v === '1' || v === 1) return true
  if (v === 'false' || v === '0' || v === 0) return false
  return fallback
}

function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

function objArr(v: unknown): Record<string, unknown>[] {
  return Array.isArray(v)
    ? v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null)
    : []
}

/** DIY 自定义字段值：只收字符串键值对，空对象返回 undefined */
function extraStrMap(v: unknown): Record<string, string> | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return undefined
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v)) {
    if (typeof val === 'string') out[k] = val
  }
  return Object.keys(out).length ? out : undefined
}

/**
 * 多行文本 → 字符串数组。
 * 既接受数组（新版数据），也接受换行分隔的字符串（外部导入的 JSON 常见），
 * 并顺手剥掉行首的 "1." "-" "*" 这类手写序号，避免和 UI 自己的序号重复。
 */
function lineArr(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v.filter((x): x is string => typeof x === 'string').map((s) => s.trim()).filter(Boolean)
  }
  if (typeof v === 'string') {
    return v
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:\d+[.、)]|[-*·])\s*/, '').trim())
      .filter(Boolean)
  }
  return []
}

function makeId(v: unknown, hint: string): string {
  const s = str(v)
  return s || `${hint}-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

/** 把各种日期写法规范成 YYYY-MM-DD（无法解析则返回 fallback） */
function normalizeDate(v: unknown, fallback = ''): string {
  const s = str(v).trim()
  if (!s) return fallback
  if (/^\d{4}$/.test(s)) return `${s}-01-01`
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const t = new Date(s)
  if (!Number.isNaN(t.getTime())) {
    return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
  }
  return fallback
}

function todayDateStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * 把任意（可能残缺/脏的）数据清洗成合法的 NexusData。
 * base 作为兜底：某个集合整体缺失或不是数组时，回退到 base 的对应值。
 */
export function normalizeData(raw: unknown, base: NexusData): NexusData {
  const d = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const nowIso = new Date().toISOString()
  const today = todayDateStr()

  /* ---- profile：补上 avatarInitials（常见缺失点，直接导致 TopBar 崩溃） ---- */
  const rp = (typeof d.profile === 'object' && d.profile !== null ? d.profile : {}) as Record<string, unknown>
  const name = str(rp.name) || str(rp.nickname) || base.profile.name
  const initialsSource = str(rp.avatarInitials) || str(rp.avatar) || str(rp.nickname) || name
// 头像只接受图片 data URI 且限制体积，避免导入的普通文本被当图片渲染、或大图撑爆 localStorage
const rawAvatar = str(rp.avatarUrl)
const avatarUrl = rawAvatar.length <= 200_000
  && /^data:image\/(?:svg\+xml|jpeg|png|webp)[;,]/.test(rawAvatar) ? rawAvatar : ''
const profile: UserProfile = {
  name,
  tagline: str(rp.tagline, base.profile.tagline),
  avatarInitials: (initialsSource || 'U').slice(0, 2).toUpperCase(),
  ...(avatarUrl ? { avatarUrl } : {}),
}

  /* ---- settings ---- */
  const rs = (typeof d.settings === 'object' && d.settings !== null ? d.settings : {}) as Record<string, unknown>
  const settings: Settings = {
    dailyLearningGoal: Math.round(num(rs.dailyLearningGoal, base.settings.dailyLearningGoal || 20, 5, 480)),
  }

  /* ---- thoughts ---- */
  const thoughts: Thought[] = Array.isArray(d.thoughts)
    ? objArr(d.thoughts).map((t) => {
        const createdAt = str(t.createdAt, nowIso)
        return {
          id: makeId(t.id, 'thought'),
          title: str(t.title, '(未命名思想)'),
          content: str(t.content),
          category: coerceEnum(t.category, THOUGHT_CATEGORY_VALUES, ENUM_ALIASES.thoughtCategory, 'Other'),
          tags: strArr(t.tags),
          favorite: bool(t.favorite),
          createdAt,
          updatedAt: str(t.updatedAt, createdAt),
          revisions: objArr(t.revisions).map((r) => ({
            id: makeId(r.id, 'rev'),
            content: str(r.content),
            savedAt: str(r.savedAt, createdAt),
          })),
        }
      })
    : base.thoughts

  /* ---- journals ---- */
  const journals: JournalEntry[] = Array.isArray(d.journals)
    ? objArr(d.journals).map((j) => {
        const date = normalizeDate(j.date, today)
        return {
          id: makeId(j.id, 'journal'),
          title: str(j.title, '(未命名日记)'),
          content: str(j.content),
          date,
          createdAt: str(j.createdAt) || `${date}T00:00:00.000Z`,
          // 保留来源标记，否则从归档补进来的日记刷新后会与手写日记混为一谈
          ...(j.source === 'archive' || j.source === 'seed' ? { source: j.source } : {}),
        }
      })
    : base.journals

  /* ---- moods ---- */
  const moods: MoodRecord[] = Array.isArray(d.moods)
    ? objArr(d.moods).map((m) => ({
        id: makeId(m.id, 'mood'),
        date: normalizeDate(m.date, today),
        mood: Math.round(num(m.mood, 3, 1, 5)),
        energy: Math.round(num(m.energy, 3, 1, 5)),
        tags: strArr(m.tags),
        note: str(m.note),
      }))
    : base.moods

  /* ---- lifeEvents ---- */
  const lifeEvents: LifeEvent[] = Array.isArray(d.lifeEvents)
    ? objArr(d.lifeEvents).map((e) => {
        const outcome = str(e.outcome).trim()
        const lesson = str(e.lesson).trim()
        return {
          id: makeId(e.id, 'event'),
          type: coerceEnum(e.type, LIFE_EVENT_TYPES, ENUM_ALIASES.lifeEventType, 'event'),
          title: str(e.title, '(未命名事件)'),
          description: str(e.description) || str(e.note),
          date: normalizeDate(e.date, today),
          ...(outcome ? { outcome } : {}),
          ...(lesson ? { lesson } : {}),
        }
      })
    : base.lifeEvents

  /* ---- courses ---- */
  const courses: LearningCourse[] = Array.isArray(d.courses)
    ? objArr(d.courses).map((c) => {
        const createdAt = str(c.createdAt, nowIso)
        return {
          id: makeId(c.id, 'course'),
          title: str(c.title, '(未命名课程)'),
          category: coerceEnum(c.category, LEARNING_CATEGORY_VALUES, ENUM_ALIASES.learningCategory, 'Computer Science'),
          description: str(c.description),
          progress: Math.round(num(c.progress, 0, 0, 100)),
          points: objArr(c.points).map((p) => {
            const detail = str(p.detail)
            // 老数据没有 layer 字段：从 detail 的【层级】行回填，保证刷新后导航不塌回扁平列表
            const layer = str(p.layer) || (detail.match(/【层级】\s*([^\n]+)/)?.[1]?.trim() ?? '')
            const rawStats = p.quizStats && typeof p.quizStats === 'object' ? p.quizStats as Record<string, unknown> : null
            const stats = rawStats
              ? {
                  correct: Math.round(num(rawStats.correct, 0, 0, 100000)),
                  total: Math.round(num(rawStats.total, 0, 0, 100000)),
                }
              : undefined
            return {
              id: makeId(p.id, 'kp'),
              content: str(p.content),
              mastered: bool(p.mastered),
              ...(detail ? { detail } : {}),
              ...(layer ? { layer } : {}),
              ...(stats ? { quizStats: stats } : {}),
            }
          }),
          createdAt,
          updatedAt: str(c.updatedAt, createdAt),
        }
      })
    : base.courses

  /* ---- learningRecords ---- */
  const learningRecords: LearningRecord[] = Array.isArray(d.learningRecords)
    ? objArr(d.learningRecords).map((r) => {
        const courseId = str(r.courseId).trim()
        return {
          id: makeId(r.id, 'record'),
          date: normalizeDate(r.date, today),
          minutes: Math.max(0, Math.round(num(r.minutes, 0))),
          ...(courseId ? { courseId } : {}),
          note: str(r.note),
        }
      })
    : base.learningRecords

  /* ---- mistakes ---- */
  const mistakes: Mistake[] = Array.isArray(d.mistakes)
    ? objArr(d.mistakes).map((m) => {
        const courseId = str(m.courseId).trim()
        return {
          id: makeId(m.id, 'mistake'),
          ...(courseId ? { courseId } : {}),
          question: str(m.question),
          answer: str(m.answer),
          mastered: bool(m.mastered),
          createdAt: str(m.createdAt, nowIso),
        }
      })
    : base.mistakes

  /* ---- tasks ---- */
  const tasks: Task[] = Array.isArray(d.tasks)
    ? objArr(d.tasks).map((t) => {
        const due = normalizeDate(t.dueDate, '')
        const projectId = str(t.projectId).trim()
        return {
          id: makeId(t.id, 'task'),
          title: str(t.title, '(未命名任务)'),
          note: str(t.note),
          priority: coerceEnum(t.priority, TASK_PRIORITY_VALUES, ENUM_ALIASES.taskPriority, 'medium'),
          ...(due ? { dueDate: due } : {}),
          done: bool(t.done),
          ...(projectId ? { projectId } : {}),
          createdAt: str(t.createdAt, nowIso),
        }
      })
    : base.tasks

  /* ---- projects：status 中文会导致 projectStatusMeta[status].badge 崩溃 ---- */
  const projects: Project[] = Array.isArray(d.projects)
    ? objArr(d.projects).map((p) => {
        const createdAt = str(p.createdAt, nowIso)
        return {
          id: makeId(p.id, 'project'),
          title: str(p.title, '(未命名项目)'),
          description: str(p.description),
          status: coerceEnum(p.status, PROJECT_STATUS_VALUES, ENUM_ALIASES.projectStatus, 'planning'),
          progress: Math.round(num(p.progress, 0, 0, 100)),
          createdAt,
          updatedAt: str(p.updatedAt, createdAt),
        }
      })
    : base.projects

  /* ---- goals：milestones 必须为数组，否则目标卡片崩溃 ---- */
  const goals: Goal[] = Array.isArray(d.goals)
    ? objArr(d.goals).map((g) => {
        const targetDate = normalizeDate(g.targetDate, '')
        return {
          id: makeId(g.id, 'goal'),
          title: str(g.title, '(未命名目标)'),
          description: str(g.description),
          progress: Math.round(num(g.progress, 0, 0, 100)),
          ...(targetDate ? { targetDate } : {}),
          milestones: objArr(g.milestones).map((m) => ({
            id: makeId(m.id, 'ms'),
            title: str(m.title),
            done: bool(m.done),
          })),
          createdAt: str(g.createdAt, nowIso),
        }
      })
    : base.goals

  /* ---- aiModels：使用过的 AI 履历 ----
   * 回填规则（解决"空数组压住种子导致页面空白"）：
   *   1. 字段整体缺失      → 回填示例（旧版本 / 残缺导入）
   *   2. 空数组 + 未被接管 → 回填示例（本次白屏的直接修复）
   *   3. 空数组 + 已接管   → 保持为空（用户主动删空，不能再长回来）
   * 第 3 条靠 aiModelsSeeded 这个标记位实现：一旦用户自己新增/删除过，
   * 这个集合就归用户所有，示例数据不再插手。
   */
  const rawModels = Array.isArray(d.aiModels) ? objArr(d.aiModels) : null
  const modelsTouched = bool(d.aiModelsSeeded)
  const shouldSeedModels = !rawModels || (rawModels.length === 0 && !modelsTouched)
  // 一次性迁移：剔除「评估过未主力」档位。用户已明确只要主力+试过的，
  // 用标记位保证只做一次——之后用户若手动新增 evaluated 记录也不会被反复抹掉。
  const modelsPruned = bool(d.aiModelsPruned)
  const pruneEvaluated = (list: AIModel[]) => modelsPruned ? list : list.filter((m) => m.status !== 'evaluated')

  const aiModels: AIModel[] = pruneEvaluated(shouldSeedModels
    ? base.aiModels
    : (rawModels ?? []).map((m) => {
        const cfg = typeof m.config === 'object' && m.config !== null ? (m.config as Record<string, unknown>) : null
        return {
          id: makeId(m.id, 'model'),
          name: str(m.name, '(未命名 AI)'),
          vendor: str(m.vendor),
          description: str(m.description) || str(m.summary) || str(m.intro),
          usage: str(m.usage) || str(m.myUsage) || str(m.useCase),
          flow: lineArr(m.flow ?? m.steps),
          pitfalls: lineArr(m.pitfalls ?? m.pitfall ?? m.lessons),
          status: coerceEnum(m.status, AI_MODEL_STATUS_VALUES, ENUM_ALIASES.aiModelStatus, 'tried'),
          tags: strArr(m.tags),
          local: bool(m.local),
          updatedAt: str(m.updatedAt, nowIso),
          ...(extraStrMap(m.extra) ? { extra: extraStrMap(m.extra)! } : {}),
          ...(cfg
            ? {
                config: {
                  ...(typeof cfg.baseUrl === 'string' ? { baseUrl: cfg.baseUrl } : {}),
                  ...(typeof cfg.modelName === 'string' ? { modelName: cfg.modelName } : {}),
                  ...(typeof cfg.note === 'string' ? { note: cfg.note } : {}),
                },
              }
            : {}),
        }
      }))

  /* ---- agents ----
   * 与 aiModels 同一套三态回填规则（见上方注释）：
   *   字段缺失 → 回填；空数组 + 未接管 → 回填；空数组 + 已接管 → 保持空
   */
  const rawAgents = Array.isArray(d.agents) ? objArr(d.agents) : null
  const agentsTouched = bool(d.agentsSeeded)
  const shouldSeedAgents = !rawAgents || (rawAgents.length === 0 && !agentsTouched)

  const agents: AgentWorkflow[] = shouldSeedAgents
    ? base.agents
    : (rawAgents ?? []).map((a) => ({
        id: makeId(a.id, 'agent'),
        name: str(a.name, '(未命名工作流)'),
        description: str(a.description),
        useCase: str(a.useCase),
        steps: lineArr(a.steps),
        ...(typeof a.source === 'string' && a.source ? { source: a.source } : {}),
      }))

  /* ---- prompts ---- */
  const rawPrompts = Array.isArray(d.prompts) ? objArr(d.prompts) : null
  const promptsTouched = bool(d.promptsSeeded)
  const shouldSeedPrompts = !rawPrompts || (rawPrompts.length === 0 && !promptsTouched)

  const prompts: PromptTemplate[] = shouldSeedPrompts
    ? base.prompts
    : (rawPrompts ?? []).map((p) => {
        const createdAt = str(p.createdAt, nowIso)
        return {
          id: makeId(p.id, 'prompt'),
          title: str(p.title, '(未命名 Prompt)'),
          tags: strArr(p.tags),
          content: str(p.content),
          createdAt,
          updatedAt: str(p.updatedAt, createdAt),
          ...(typeof p.source === 'string' && p.source ? { source: p.source } : {}),
        }
      })

  /* ---- experiments ---- */
  const experiments: Experiment[] = Array.isArray(d.experiments)
    ? objArr(d.experiments).map((e) => ({
        id: makeId(e.id, 'exp'),
        title: str(e.title, '(未命名实验)'),
        date: normalizeDate(e.date, today),
        model: str(e.model),
        hypothesis: str(e.hypothesis),
        result: str(e.result),
        status: coerceEnum(e.status, EXPERIMENT_STATUS_VALUES, ENUM_ALIASES.experimentStatus, 'planned'),
      }))
    : base.experiments

  /* ---- weeklyReviews ---- */
  const weeklyReviews: WeeklyReview[] = Array.isArray(d.weeklyReviews)
    ? objArr(d.weeklyReviews).map((r) => ({
        id: makeId(r.id, 'review'),
        weekStart: normalizeDate(r.weekStart, today),
        highlights: str(r.highlights),
        reflections: str(r.reflections),
        nextWeek: str(r.nextWeek),
      }))
    : base.weeklyReviews

  /* ---- 藏书阁 ----
   * booksSeeded 区分「从没建过书架」与「用户自己删空了」。
   * 字段缺失 / 空数组且未接管 → 用 base.books（档案 40 本）播种；
   * 一旦接管，空数组就是用户的选择，不再回填。 */
  const rawBooks = Array.isArray(d.books) ? objArr(d.books) : null
  const booksTouched = bool(d.booksSeeded)
  const shouldSeedBooks = !rawBooks || (rawBooks.length === 0 && !booksTouched)
  const books: Book[] = shouldSeedBooks
    ? base.books
    : (rawBooks ?? []).map((b) => ({
        id: makeId(b.id, 'book'),
        title: str(b.title, '未命名书籍'),
        author: str(b.author),
        category: str(b.category, '其他'),
        url: str(b.url),
        source: str(b.source),
        note: str(b.note),
        verified: bool(b.verified),
        ...(b.internal === true ? { internal: true } : {}),
        ...(extraStrMap(b.extra) ? { extra: extraStrMap(b.extra)! } : {}),
      }))

  /* 已接管的书架不会重新播种，所以后来新增的批次要单独补。
   * 只补批次里登记过的书名，用户自己删掉的旧书不会被复活。 */
  const appliedPatch = str(d.booksSeedPatch)
  const pendingTitles = shouldSeedBooks
    ? []
    : SEED_PATCHES.filter((p) => p.id > appliedPatch).flatMap((p) => p.titles)
  const mergedBooks: Book[] = pendingTitles.length
    ? (() => {
        const have = new Set(books.map((b) => b.title))
        return [...books, ...base.books.filter((b) => pendingTitles.includes(b.title) && !have.has(b.title))]
      })()
    : books

  const result: NexusData = {
    version: 1,
    profile,
    settings,
    thoughts,
    journals,
    // 用户删过的归档日期：不在补齐时复活
    // 注意用 lineArr 而非 objArr —— 这是字符串数组，objArr 只收对象会全被过滤掉
    archiveJournalSkipped: Array.isArray(d.archiveJournalSkipped)
      ? lineArr(d.archiveJournalSkipped).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x))
      : [],
    moods,
    lifeEvents,
    courses,
    learningRecords,
    mistakes,
    tasks,
    projects,
    goals,
    aiModels,
    aiModelsSeeded: shouldSeedModels ? true : modelsTouched,
    aiModelsPruned: true,
    agentsSeeded: shouldSeedAgents ? true : agentsTouched,
    promptsSeeded: shouldSeedPrompts ? true : promptsTouched,
    agents,
    prompts,
    experiments,
    weeklyReviews,
    books: mergedBooks,
    booksSeeded: shouldSeedBooks ? true : booksTouched,
    booksSeedPatch: CURRENT_SEED_PATCH,
    privacyVersion: num(d.privacyVersion, 0),
    // 术语注入标记跟着一起走，否则每次导入旧备份都会把术语表重新灌进空课程。
    // 从 store 备份来的数据带这个字段；没有（老备份）就沿用当前值。
    aiTermsVersion: num(d.aiTermsVersion, base.aiTermsVersion ?? 0),
  }

  /* ---- 隐私清洗 ----
   * 只在规则版本落后时整份洗一次：姓名换代号、涉他人的负面细节泛化。
   * 放在这里而不是渲染层，是因为全站有十几处文本出口（标题、摘要、Markdown、
   * 全局搜索、导出），逐个包一层一定会漏。洗完写回 persist，之后就都是干净数据。
   *
   * 原始完整档案仍在 README / Obsidian，站点这份是脱敏视图。 */
  const withTerms = injectAiTerms(result)
  if ((withTerms.privacyVersion ?? 0) >= PRIVACY_VERSION) return withTerms
  return { ...scrubAll(withTerms), privacyVersion: PRIVACY_VERSION }
}

function emptyCollections() {
  return {
    thoughts: [] as Thought[],
    journals: [] as JournalEntry[],
    moods: [] as MoodRecord[],
    lifeEvents: [] as LifeEvent[],
    courses: [] as LearningCourse[],
    learningRecords: [] as LearningRecord[],
    mistakes: [] as Mistake[],
    tasks: [] as Task[],
    projects: [] as Project[],
    goals: [] as Goal[],
    prompts: [] as PromptTemplate[],
    experiments: [] as Experiment[],
    weeklyReviews: [] as WeeklyReview[],
    books: [] as Book[],
  }
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      ...createSeed(),

      setProfile: (p) => set((s) => ({ profile: { ...s.profile, ...p } })),
      setSettings: (v) => set((s) => ({ settings: { ...s.settings, ...v } })),

      addItem: (key, item) =>
        set((s) => ({
          [key]: [item, ...(s[key] as unknown[])],
          // 用户一旦自己收录过，这个集合就归他所有，空数组不再自动播种
          ...(key === 'aiModels' ? { aiModelsSeeded: true } : {}),
          ...(key === 'agents' ? { agentsSeeded: true } : {}),
          ...(key === 'prompts' ? { promptsSeeded: true } : {}),
          ...(key === 'books' ? { booksSeeded: true } : {}),
        }) as Partial<DataState>),

      updateItem: (key, id, patch) =>
        set((s) => ({
          [key]: (s[key] as { id: ID }[]).map((i) => (i.id === id ? { ...i, ...patch } : i)),
        }) as Partial<DataState>),

      removeItem: (key, id) =>
        set((s) => {
          const target = (s[key] as { id: ID; source?: string; date?: string }[]).find((i) => i.id === id)
          const next = {
            [key]: (s[key] as { id: ID }[]).filter((i) => i.id !== id),
            // 删除同样是"接管"：否则删光后刷新，示例数据又会自己长回来
            ...(key === 'agents' ? { agentsSeeded: true } : {}),
            ...(key === 'prompts' ? { promptsSeeded: true } : {}),
            ...(key === 'books' ? { booksSeeded: true } : {}),
            // 删掉一篇归档日记，就记下这个日期，之后不再自动补回来
            ...(key === 'journals' && target?.source === 'archive' && target.date
              ? { archiveJournalSkipped: [...(s.archiveJournalSkipped || []), target.date] }
              : {}),
          } as Partial<DataState>
          return next
        }),

      /**
       * 用每日归档补齐缺失的日记。
       *
       * 规则（保护用户内容）：
       *   · 已有同日期的**用户手写**日记 → 一律跳过，不覆盖、不追加；
       *   · 已有同日期的**内置示例**（source='seed'）→ 用归档内容替换掉，
       *     否则示例会占着位置，真归档反而进不来；
       *   · 用户手动删过的归档日期 → 记进 archiveJournalSkipped，不再补回；
       *   · 只有归档里有、localStorage 里没有的日期才会补进来；
       *   · 补进来的条目标 source='archive'，与手写日记可区分。
       *
       * 幂等：补过一次后再调不会重复插入。
       */
      /**
       * 用每日归档补齐缺失的日记。
       *
       * 调用方应传入**全部**归档条目（而不是预先按日期筛过的子集）：
       * 「某天要不要动」只有 store 知道——它能区分用户手写（不碰）、
       * 内置示例（替换成真归档）、已删除（跳过）。
       *
       * 规则（保护用户内容）：
       *   · 已有同日期的**用户手写**日记 → 一律跳过，不覆盖、不追加；
       *   · 已有同日期的**内置示例**（source='seed'）→ 用归档内容替换掉，
       *     否则示例会占着位置，真归档反而进不来；
       *   · 用户手动删过的归档日期 → 记进 archiveJournalSkipped，不再补回；
       *   · 只有归档里有、localStorage 里没有的日期才会补进来；
       *   · 补进来的条目标 source='archive'，与手写日记可区分。
       *
       * 返回实际变更的条数（新增 + 替换）。幂等：重复调用不会重复插入。
       */
      syncArchiveJournals: (items) => {
        const skipped = new Set(get().archiveJournalSkipped || [])
        const byDate = new Map(get().journals.map((j) => [j.date, j]))

        const replaced: JournalEntry[] = []
        const added: JournalEntry[] = []

        for (const j of items) {
          if (skipped.has(j.date)) continue
          const exist = byDate.get(j.date)
          if (exist) {
            // 只替换内置示例；用户写的日记一概不碰
            if (exist.source !== 'seed') continue
            replaced.push({
              ...exist,
              title: j.title,
              content: j.content,
              source: 'archive',
            })
            continue
          }
          added.push({
            id: uid(),
            title: j.title,
            content: j.content,
            date: j.date,
            createdAt: `${j.date}T00:00:00.000Z`,
            source: 'archive',
          })
        }

        if (!replaced.length && !added.length) return 0
        const replacedIds = new Set(replaced.map((r) => r.id))
        set({
          journals: [
            ...get().journals.filter((j) => !replacedIds.has(j.id)),
            ...replaced,
            ...added,
          ],
        } as Partial<DataState>)
        return replaced.length + added.length
      },

      updateModelConfig: (id, config) =>
        set((s) => ({
          aiModels: s.aiModels.map((m) => (m.id === id ? { ...m, config } : m)),
          aiModelsSeeded: true,
        })),

      removeModel: (id) =>
        set((s) => ({
          aiModels: s.aiModels.filter((m) => m.id !== id),
          aiModelsSeeded: true,
        })),

      restoreExampleModels: () =>
        set({ aiModels: createSeedModels(), aiModelsSeeded: true }),

      restoreExamplePrompts: () => {
        // 用新 id 重播，避免与历史遗留的同 id 条目冲突
        const items = createSeedPrompts()
        set({ prompts: items, promptsSeeded: true })
      },

      restoreExampleAgents: () => {
        const items = createSeedAgents()
        set({ agents: items, agentsSeeded: true })
      },

      importData: (raw) => {
        const err = validateData(raw)
        if (err) return err
        // 关键修复：导入前统一归一化——补全字段、纠正枚举值，
        // 避免脏数据进入 store 后导致渲染异常白屏。
        const normalized = normalizeData(raw, get())
        set(normalized)
        return null
      },

      // 「恢复演示数据」是主动索取示例，走出厂空白之外的另一份种子
      resetDemo: () => set({ ...createDemoSeed() }),

      clearAll: () =>
        set((s) => ({
          ...emptyCollections(),
          // 保留 AI 实验室的内置内容：履历、工作流、Prompt 库属于系统静态知识，
          // 不是「个人记录」，清空个人数据时不该一并抹掉。
          // （此前 prompts 被 emptyCollections 清空却仍置 seeded，导致清空后
          //   Prompt 库永久为空且不会自动回填，只能手动点「载入示例」）
          aiModels: s.aiModels,
          agents: s.agents,
          prompts: s.prompts,
          // 书架是用户自建内容，清空个人数据时不抹掉
          books: s.books,
          // 同时标记"已接管"：否则被清空的数据在下次刷新时会把示例重新种回来
          aiModelsSeeded: true,
          agentsSeeded: true,
          promptsSeeded: true,
          booksSeeded: true,
        })),

      clearAllHard: () =>
        set((s) => ({
          ...emptyCollections(),
          // 系统内容保留（与 clearAll 一致）：它们是程序的示例数据，不是个人痕迹
          aiModels: s.aiModels,
          agents: s.agents,
          prompts: s.prompts,
          aiModelsSeeded: true,
          agentsSeeded: true,
          promptsSeeded: true,
          booksSeeded: true,
        })),
    }),
    {
      name: 'nexus-data',
      version: 1,
      // 延迟序列化 + 合并落盘：避免每次 set() 都 stringify 全量数据并同步写盘。
      // 注意：不要改动 name / version，否则等于换一个新存储桶，用户历史数据读不到。
      storage: createDebouncedStorage<DataState>(),
      // 从 localStorage 恢复时同样做归一化：历史遗留的脏数据会被自动修复，
      // 解决"导入后白屏、刷新后依旧白屏"的问题。
      merge: (persisted, current) => {
        const base = current as DataState
        return { ...base, ...normalizeData(persisted, base) }
      },
    },
  ),
)

/** 类型守卫：判定集合名（供全局搜索等使用） */
export function isEntityArray<K extends Collections>(key: K): boolean {
  return REQUIRED_ARRAYS.includes(key)
}
