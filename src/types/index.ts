export type ID = string

/* ---------- 用户与设置 ---------- */
export interface UserProfile {
  name: string
  tagline: string
  avatarInitials: string
  /** 头像图片（data URI）：预设 SVG 或上传后压缩的 JPEG；空则显示文字缩写 */
  avatarUrl?: string
}

export interface Settings {
  /** 每日学习目标（分钟），默认 20 */
  dailyLearningGoal: number
}

/* ---------- Mind Space ---------- */
export type ThoughtCategory =
  | 'Philosophy'
  | 'Psychology'
  | 'Technology'
  | 'Economics'
  | 'Personal Thoughts'
  | 'Other'

/** 观点演变：历史版本记录 */
export interface ThoughtRevision {
  id: ID
  content: string
  savedAt: string
}

export interface Thought {
  id: ID
  title: string
  content: string
  category: ThoughtCategory
  tags: string[]
  favorite: boolean
  createdAt: string
  updatedAt: string
  revisions: ThoughtRevision[]
}

/* ---------- Self Space ---------- */
export interface JournalEntry {
  id: ID
  title: string
  content: string
  date: string
  createdAt: string
  /**
   * 来源标记。
   * 'archive' = 从每日归档自动补进来的摘要；'seed' = 内置示例；
   * 缺省 = 用户自己写的日记。
   * 同一天用户写过日记时，归档不会覆盖，只在两者都缺时才补。
   */
  source?: 'archive' | 'seed'
}

export interface MoodRecord {
  id: ID
  date: string
  /** 1-5 */
  mood: number
  /** 1-5 */
  energy: number
  tags: string[]
  note: string
}

export type LifeEventType = 'event' | 'decision' | 'summary'

export interface LifeEvent {
  id: ID
  type: LifeEventType
  title: string
  description: string
  /** YYYY-MM-DD */
  date: string
  /** 决策复盘：实际结果 */
  outcome?: string
  /** 决策复盘：经验教训 */
  lesson?: string
}

/* ---------- Learning ---------- */
export type LearningCategory =
  | 'Philosophy'
  | 'Psychology'
  | 'Economics'
  | 'Artificial Intelligence'
  | 'Computer Science'

export interface KnowledgePoint {
  id: ID
  content: string
  mastered: boolean
  /** 可选详情：从术语表导入的条目在这里放层级、解释、应用与关联 */
  detail?: string
  /** 层级分组（如 L1 模型底座），用于多级导航；老数据从 detail 回填 */
  layer?: string
  /** 练习统计：答对 / 累计作答 */
  quizStats?: { correct: number; total: number }
}

export interface LearningCourse {
  id: ID
  title: string
  category: LearningCategory
  description: string
  /** 0-100，无知识点时手动维护 */
  progress: number
  points: KnowledgePoint[]
  createdAt: string
  updatedAt: string
}

export interface LearningRecord {
  id: ID
  date: string
  minutes: number
  courseId?: ID
  note: string
}

export interface Mistake {
  id: ID
  courseId?: ID
  question: string
  answer: string
  /** 已复习掌握 */
  mastered: boolean
  createdAt: string
}

/* ---------- Life Space ---------- */
export type TaskPriority = 'high' | 'medium' | 'low'

export interface Task {
  id: ID
  title: string
  note: string
  priority: TaskPriority
  /** YYYY-MM-DD */
  dueDate?: string
  done: boolean
  projectId?: ID
  createdAt: string
}

export type ProjectStatus = 'planning' | 'active' | 'done'

export interface Project {
  id: ID
  title: string
  description: string
  status: ProjectStatus
  progress: number
  createdAt: string
  updatedAt: string
}

export interface Milestone {
  id: ID
  title: string
  done: boolean
}

export interface Goal {
  id: ID
  title: string
  description: string
  progress: number
  targetDate?: string
  milestones: Milestone[]
  createdAt: string
}

/* ---------- AI Studio ---------- */
export interface AIModelConfig {
  baseUrl?: string
  modelName?: string
  note?: string
}

/**
 * 履历档位
 * primary   主力在用 —— 每天都会打开
 * tried     试过用过 —— 跑通过，但不是日常主力
 * evaluated 评估过未主力 —— 看过、比过，没进工作流
 */
export type AIModelStatus = 'primary' | 'tried' | 'evaluated'

/**
 * 「使用过的 AI」履历条目。
 *
 * ⚠️ store/data.ts 的 normalizeData 是逐字段重建对象的，
 * 这里新增任何字段都必须同步补进它的 aiModels 映射，
 * 否则刷新或导入后会被静默丢弃。
 */
export interface AIModel {
  id: ID
  name: string
  vendor: string
  /** 简介：这是什么形态的产品 */
  description: string
  /** 我的用法：拿它做什么 */
  usage: string
  /** 使用流程：有序步骤，一项一步 */
  flow: string[]
  /** 踩坑心得：一项一个坑 */
  pitfalls: string[]
  /** 履历档位 */
  status: AIModelStatus
  tags: string[]
  local: boolean
  /** 接入方式，只放地址/模型名/备注，永不存 Key */
  config?: AIModelConfig
  /** DIY 自定义字段：字段名 -> 用户填的值（字段定义存在独立 store） */
  extra?: Record<string, string>
  /** 最近编辑时间 ISO，用于排序与搜索索引 */
  updatedAt: string
}

export interface AgentWorkflow {
  id: ID
  name: string
  description: string
  useCase: string
  steps: string[]
  /** 出处：借鉴自哪个开源项目的流程编排，缺省表示自建 */
  source?: string
}

export interface PromptTemplate {
  id: ID
  title: string
  tags: string[]
  content: string
  createdAt: string
  updatedAt: string
  /** 出处：若来自开源提示词库，这里记录仓库与协议 */
  source?: string
}

export type ExperimentStatus = 'planned' | 'running' | 'done' | 'failed'

export interface Experiment {
  id: ID
  title: string
  date: string
  model: string
  hypothesis: string
  result: string
  status: ExperimentStatus
}

/* ---------- Life: 周复盘 ---------- */
export interface WeeklyReview {
  id: ID
  /** 周一日期 YYYY-MM-DD */
  weekStart: string
  highlights: string
  reflections: string
  nextWeek: string
}

/* ---------- 藏书阁 ---------- */
export interface Book {
  id: ID
  title: string
  author: string
  category: string
  /** 阅读入口链接（公版全文 / 正版渠道 / 站内跳转） */
  url: string
  /** 来源平台名，如「微信读书」「维基文库」「NEXUS站内」 */
  source: string
  /** 「为何读」一句话解读 */
  note: string
  verified: boolean
  /** 站内已有全文，点击跳页签而非开外链 */
  internal?: boolean
  /** DIY 自定义字段：字段名 -> 用户填的值（字段定义存在独立 store） */
  extra?: Record<string, string>
}

/* ---------- 数据整体结构（导入/导出校验依据） ---------- */
export interface NexusData {
  version: number
  profile: UserProfile
  settings: Settings
  thoughts: Thought[]
  journals: JournalEntry[]
  /**
   * 被用户手动移除的归档日期。
   * 归档日记每次打开页面都会尝试补齐，但删掉就该真的删掉——
   * 否则清一次它又长回来，像没删干净。
   */
  archiveJournalSkipped?: string[]
  moods: MoodRecord[]
  lifeEvents: LifeEvent[]
  courses: LearningCourse[]
  learningRecords: LearningRecord[]
  mistakes: Mistake[]
  tasks: Task[]
  projects: Project[]
  goals: Goal[]
  aiModels: AIModel[]
  /**
   * aiModels 是否已归用户所有：一旦为 true，即使数组为空也不再自动回填示例履历。
   * 解决「空数组压住种子导致页面空白」与「用户删空后又长回来」这一对矛盾。
   */
  aiModelsSeeded: boolean
  /** AI 履历已剔除「评估过未主力」档位（一次性迁移标记） */
  aiModelsPruned?: boolean
  /** 演示待办已剔除（一次性迁移标记）：以后永不从示例数据回填 */
  demoTasksPruned?: boolean
  /** 同 aiModelsSeeded：为 true 时 agents 为空也不再自动回填示例 */
  agentsSeeded: boolean
  /** 同 aiModelsSeeded：为 true 时 prompts 为空也不再自动回填示例 */
  promptsSeeded: boolean
  agents: AgentWorkflow[]
  prompts: PromptTemplate[]
  experiments: Experiment[]
  weeklyReviews: WeeklyReview[]
  /** 藏书阁书目：用户可增删改，删空后不再自动回填 */
  books: Book[]
  booksSeeded?: boolean
  /** 已经补进过书架的种子批次（见 book-seed 的 SEED_PATCHES），避免重复追加 */
  booksSeedPatch?: string
  /**
   * 已套用的隐私清洗规则版本。
   * 低于 src/lib/privacy.ts 里的 PRIVACY_VERSION 时，数据进 store 会整份重洗一遍
   * （真名换代号、涉他人负面细节泛化），洗完整站所有出口都是脱敏文本。
   */
  privacyVersion?: number
  /**
   * 已注入的术语表版本。低于 AI_TERMS_VERSION 时，把 ai-terms.json 里的 49 条
   * 术语填进空白的「AI基础名词」课程；只填一次，之后用户怎么改都不动。
   */
  aiTermsVersion?: number
}
