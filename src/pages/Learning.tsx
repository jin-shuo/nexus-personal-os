import { useEffect, useMemo, useState } from 'react'
import {
  Plus, Trash2, Pencil, GraduationCap, BookOpen, Check, Flame, Clock,
  CheckSquare, Square, XCircle, Target, BarChart3,
  ChevronRight, Search, RotateCcw, Lightbulb, ListTree, CheckCircle2,
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend,
} from 'recharts'
import { useDataStore } from '@/store/data'
import { useAppStore } from '@/store/app'
import { toast } from '@/store/toast'
import type { LearningCourse, LearningRecord, Mistake, LearningCategory, KnowledgePoint } from '@/types'
import aiTerms from '@/data/ai-terms.json'
import {
  Card, CardBody, Button, Input, Textarea, Select, Label, Progress, Badge,
  Empty, Tabs, DotBadge, IconButton,
} from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { PageHeader } from '@/pages/MindSpace'
import {
  cn, uid, todayStr, daysAgo, fmtDateShort, fmtDate, relativeTime, courseProgress,
  learningStreak, minutesOfDay, catDot, learningCategories, clamp, priorityMeta,
} from '@/lib/utils'

type Tab = 'courses' | 'records' | 'mistakes' | 'stats'

export default function Learning() {
  const [tab, setTab] = useState<Tab>('courses')
  const settings = useDataStore((s) => s.settings)
  const records = useDataStore((s) => s.learningRecords)
  const courses = useDataStore((s) => s.courses)

  const todayMinutes = useMemo(() => minutesOfDay(records, todayStr()), [records])
  const streak = useMemo(() => learningStreak(records), [records])
  const totalMinutes = useMemo(() => records.reduce((s, r) => s + r.minutes, 0), [records])

  return (
    <div className="space-y-5">
      <PageHeader
        title="学习"
        subtitle="课程、知识点、练习与统计"
      />

      {/* 概览统计 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card>
          <CardBody className="flex items-center gap-4 py-4">
            <div className="relative h-14 w-14 shrink-0">
              <svg viewBox="0 0 56 56" className="-rotate-90">
                <circle cx="28" cy="28" r="23" fill="none" strokeWidth="6" className="stroke-fg/10" />
                <circle
                  cx="28" cy="28" r="23" fill="none" strokeWidth="6" strokeLinecap="round"
                  className="stroke-accent"
                  strokeDasharray={2 * Math.PI * 23}
                  strokeDashoffset={2 * Math.PI * 23 * (1 - clamp(todayMinutes / settings.dailyLearningGoal, 0, 1))}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-[10px] leading-none">
                <span className="text-sm font-semibold">{todayMinutes}</span>
                <span className="text-muted">/ {settings.dailyLearningGoal}分</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">今日学习</div>
              <div className="mt-1 text-sm font-medium">
                {todayMinutes >= settings.dailyLearningGoal ? '✓ 目标达成' : '继续加油'}
              </div>
            </div>
          </CardBody>
        </Card>
        <StatTile icon={<Flame className="h-4 w-4" />} label="连续天数" value={`${streak} 天`} sub="每天一点，复利生长" />
        <StatTile icon={<Clock className="h-4 w-4" />} label="累计学习" value={`${Math.floor(totalMinutes / 60)} 小时`} sub={`共 ${totalMinutes} 分钟`} />
        <StatTile icon={<BookOpen className="h-4 w-4" />} label="进行中课程" value={`${courses.length} 门`} sub={`目标每日 ${settings.dailyLearningGoal} 分钟`} />
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'courses', label: '课程' },
          { key: 'records', label: '学习记录' },
          { key: 'mistakes', label: '错题本' },
          { key: 'stats', label: '统计' },
        ]}
      />

      {tab === 'courses' && <CoursesPanel />}
      {tab === 'records' && <RecordsPanel />}
      {tab === 'mistakes' && <MistakesPanel />}
      {tab === 'stats' && <StatsPanel />}
    </div>
  )
}

function StatTile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardBody className="py-4">
        <div className="flex items-center gap-2 text-muted">
          {icon}
          <span className="text-xs">{label}</span>
        </div>
        <div className="mt-2 text-xl font-semibold">{value}</div>
        {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
      </CardBody>
    </Card>
  )
}

/* ---------------- 课程 ---------------- */

function CoursesPanel() {
  const courses = useDataStore((s) => s.courses)
  const [creating, setCreating] = useState(false)
  const [detail, setDetail] = useState<LearningCourse | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<LearningCourse | null>(null)
  const [editing, setEditing] = useState<LearningCourse | null>(null)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建课程</Button>
      </div>

      {courses.length === 0 ? (
        <Card>
          <Empty
            icon={<GraduationCap className="h-5 w-5" />}
            title="还没有课程"
            description="哲学、心理学、经济学、AI、计算机——构建你自己的通识体系"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />创建第一门课</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((c) => {
            const pct = courseProgress(c)
            return (
              <Card key={c.id} hover onClick={() => setDetail(c)} className="group">
                <CardBody>
                  <div className="flex items-center justify-between gap-2">
                    <DotBadge dot={catDot(c.category)} label={c.category} />
                    <span className="font-mono text-xs text-muted">{pct}%</span>
                  </div>
                  <h3 className="mt-2 font-semibold leading-6 group-hover:text-accent">{c.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{c.description}</p>
                  <Progress value={pct} className="mt-3" />
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted/70">
                    <span>{c.points.length > 0 ? `${c.points.filter((p) => p.mastered).length} / ${c.points.length} 知识点` : '暂无知识点'}</span>
                    <span>{relativeTime(c.updatedAt)}</span>
                  </div>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      {(detail || editing) && !creating && (
        <CourseDialog
          course={detail ?? editing}
          mode={editing ? 'edit' : 'detail'}
          onClose={() => { setDetail(null); setEditing(null) }}
          onEdit={() => { setEditing(detail); setDetail(null) }}
          onDelete={() => { setConfirmDelete(detail ?? editing); setDetail(null); setEditing(null) }}
        />
      )}

      {creating && <CourseDialog course={null} mode="create" onClose={() => setCreating(false)} />}

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除课程「${confirmDelete?.title}」及其全部知识点吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            useDataStore.getState().removeItem('courses', confirmDelete.id)
            toast('课程已删除', 'info')
          }
        }}
      />
    </div>
  )
}

/* 知识点批量录入：换行、逗号、分号、顿号都能分隔 */
const POINT_SPLIT = /[\n\r,，;；、]+/
const MAX_POINT_LEN = 120

/**
 * 把一次输入拆成多条知识点。
 * 去重同时考虑已有内容和本批次内部，避免一次粘贴里自带重复项。
 */
function parsePointInput(raw: string, existing: string[]) {
  const seen = new Set(existing.map((s) => s.trim()))
  const items: string[] = []
  let duplicate = 0
  let tooLong = 0
  for (const chunk of raw.split(POINT_SPLIT)) {
    // 兼容从清单里直接粘过来的 "- xxx" / "1. xxx"
    const text = chunk.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, '').trim()
    if (!text) continue
    if (text.length > MAX_POINT_LEN) { tooLong++; continue }
    if (seen.has(text)) { duplicate++; continue }
    seen.add(text)
    items.push(text)
  }
  return { items, duplicate, tooLong }
}

/* ---------------- 知识点层级导航 ---------------- */

/** L1/L2… 排在前面，未分组和自定义层级排在后面 */
function layerOrder(name: string) {
  const m = name.match(/^L(\d+)/i)
  return m ? Number(m[1]) : 999
}

type PointGroup = { name: string; points: KnowledgePoint[] }

function groupPoints(points: KnowledgePoint[]): PointGroup[] {
  const map = new Map<string, KnowledgePoint[]>()
  for (const p of points) {
    const name = p.layer?.trim() || '未分组'
    if (!map.has(name)) map.set(name, [])
    map.get(name)!.push(p)
  }
  return [...map.entries()]
    .map(([name, items]) => ({ name, points: items }))
    .sort((a, b) => layerOrder(a.name) - layerOrder(b.name) || a.name.localeCompare(b.name, 'zh'))
}

/** 从 detail 的【标签】行取值；老数据、手输知识点也能拿到字段 */
function detailField(p: KnowledgePoint, label: string) {
  return p.detail?.match(new RegExp(`【${label}】\\s*([^\\n]+)`))?.[1]?.trim() ?? ''
}

/** 详情按【标签】拆成小卡片，比一坨纯文本好读 */
function PointDetail({ detail }: { detail?: string }) {
  if (!detail) return null
  return (
    <div className="space-y-1.5">
      {detail.split('\n').map((line, i) => {
        const text = line.trim()
        if (!text) return null
        const m = text.match(/^【(.+?)】\s*(.*)$/)
        if (!m) return <p key={i} className="text-xs leading-6 text-muted">{text}</p>
        return (
          <div key={i} className="rounded-xl bg-fg/5 px-3 py-2">
            <div className="text-[11px] font-semibold text-accent">{m[1]}</div>
            <div className="mt-0.5 text-xs leading-6 text-fg/80">{m[2]}</div>
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- 选择题练习 ---------------- */

type QuizQuestion = {
  kind: '释义匹配' | '应用辨析' | '层级归类'
  prompt: string
  options: string[]
  correct: number
  explanation: string
}

function shuffled<T>(items: T[]): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function makeOptions(correct: string, distractors: string[], maxLen = 76): { options: string[]; correct: number } {
  const clean = (s: string) => {
    const t = s.trim()
    return t.length > maxLen ? `${t.slice(0, maxLen)}…` : t
  }
  const shownCorrect = clean(correct)
  // 截断后去重，避免出现两个看起来一样的选项
  const uniq = [...new Set(distractors.map(clean).filter((s) => s && s !== shownCorrect))]
  const options = shuffled([shownCorrect, ...shuffled(uniq).slice(0, 3)])
  return { options, correct: options.indexOf(shownCorrect) }
}

/**
 * 围绕一个知识点出题：释义匹配 / 应用辨析 / 层级归类轮换。
 * 干扰项优先取同课程其他知识点，不足时用全局术语表补齐。
 */
function buildQuestion(point: KnowledgePoint, all: KnowledgePoint[], round: number): QuizQuestion | null {
  const term = aiTerms.find((t) => t.name === point.content)
  const siblings = all.filter((p) => p.id !== point.id)
  const layer = point.layer?.trim() || detailField(point, '层级')
  const alias = term?.alias || detailField(point, '别称')
  const desc = term?.desc || detailField(point, '解释')
  const usage = term?.usage || detailField(point, '应用') || desc
  const related = term?.related || detailField(point, '关联')

  const fieldOf = (p: KnowledgePoint, kind: 'name' | 'usage' | 'layer') => {
    if (kind === 'name') return p.content
    if (kind === 'layer') return p.layer?.trim() || detailField(p, '层级')
    return detailField(p, '应用') || detailField(p, '解释')
  }

  const kinds: QuizQuestion['kind'][] = ['释义匹配', '应用辨析', '层级归类']
  const start = round % kinds.length
  const order = [...kinds.slice(start), ...kinds.slice(0, start)]

  for (const kind of order) {
    if (kind === '释义匹配' && desc) {
      const pool = [...siblings.map((p) => fieldOf(p, 'name')), ...aiTerms.map((t) => t.name)]
      const { options, correct } = makeOptions(point.content, pool)
      return {
        kind,
        prompt: `下列哪个术语最符合这段描述？\n\n${desc.length > 160 ? `${desc.slice(0, 160)}…` : desc}`,
        options,
        correct,
        explanation: `${point.content}：${desc}${alias ? `\n别称：${alias}` : ''}`,
      }
    }
    if (kind === '应用辨析' && usage) {
      const pool = [...siblings.map((p) => fieldOf(p, 'usage')), ...aiTerms.map((t) => t.usage)]
      const { options, correct } = makeOptions(usage, pool)
      return {
        kind,
        prompt: `「${point.content}」的典型应用是？`,
        options,
        correct,
        explanation: `${point.content} 的典型应用：${usage}`,
      }
    }
    if (kind === '层级归类' && layer) {
      const pool = [...siblings.map((p) => fieldOf(p, 'layer')), ...aiTerms.map((t) => t.layer)]
      const { options, correct } = makeOptions(layer, pool, 28)
      return {
        kind,
        prompt: `「${point.content}」属于哪个层级？`,
        options,
        correct,
        explanation: `${point.content} 属于 ${layer}${alias ? `，别称 ${alias}` : ''}${related ? `。关联：${related}` : ''}`,
      }
    }
  }
  return null
}

function PointQuiz({
  point, all, onAnswered,
}: {
  point: KnowledgePoint
  all: KnowledgePoint[]
  onAnswered: (correct: boolean) => void
}) {
  const [question, setQuestion] = useState<QuizQuestion | null>(() => buildQuestion(point, all, point.quizStats?.total ?? 0))
  const [selected, setSelected] = useState<number | null>(null)
  const [submitted, setSubmitted] = useState(false)

  // 只在切换知识点时换题；答完保持反馈，直到点「下一题」
  useEffect(() => {
    setQuestion(buildQuestion(point, all, point.quizStats?.total ?? 0))
    setSelected(null)
    setSubmitted(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [point.id])

  const stats = point.quizStats
  const answered = stats?.total ?? 0
  const correctCount = stats?.correct ?? 0
  const accuracy = answered > 0 ? Math.min(100, Math.round((correctCount / answered) * 100)) : 0

  const next = () => {
    setQuestion(buildQuestion(point, all, point.quizStats?.total ?? 0))
    setSelected(null)
    setSubmitted(false)
  }

  const submit = () => {
    if (selected === null || !question || submitted) return
    onAnswered(selected === question.correct)
    setSubmitted(true)
  }

  return (
    <div className="rounded-xl border border-line/10 p-3.5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Target className="h-4 w-4 text-accent" />
        <span className="text-xs font-semibold">练习</span>
        {question && <Badge>{question.kind}</Badge>}
        <div className="flex-1" />
        <span className="font-mono text-[11px] text-muted">正确率 {answered ? `${accuracy}%` : '—'}</span>
        <span className="font-mono text-[10px] text-muted">{correctCount}/{answered}</span>
        <IconButton title="换一题" onClick={next}><RotateCcw className="h-3.5 w-3.5" /></IconButton>
      </div>
      {!question ? (
        <p className="rounded-xl bg-fg/5 px-3 py-4 text-center text-xs text-muted">该知识点信息不足，暂时无法生成练习题</p>
      ) : (
        <div className="space-y-2.5">
          <p className="whitespace-pre-wrap text-xs leading-6">{question.prompt}</p>
          <div className="space-y-1.5">
            {question.options.map((opt, i) => {
              const isCorrect = i === question.correct
              const picked = selected === i
              const showRight = submitted && isCorrect
              const showWrong = submitted && picked && !isCorrect
              return (
                <button
                  key={`${i}-${opt}`}
                  data-quiz-option={i}
                  disabled={submitted}
                  onClick={() => setSelected(i)}
                  className={cn(
                    'flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs leading-5 transition',
                    showRight && 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
                    showWrong && 'border-danger/50 bg-danger/10 text-danger',
                    !submitted && picked && 'border-accent/60 bg-accent/10',
                    !submitted && !picked && 'border-line/10 hover:bg-fg/5',
                    submitted && !showRight && !showWrong && 'border-line/10 opacity-60',
                  )}
                >
                  <span className={cn(
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold',
                    showRight ? 'border-emerald-500 bg-emerald-500 text-white' : showWrong ? 'border-danger bg-danger text-white' : 'border-line/30 text-muted',
                  )}>
                    {showRight ? <Check className="h-3 w-3" /> : showWrong ? <XCircle className="h-3 w-3" /> : String.fromCharCode(65 + i)}
                  </span>
                  <span className="min-w-0 flex-1 break-words">{opt}</span>
                </button>
              )
            })}
          </div>
          {submitted && (
            <div className={cn(
              'rounded-xl px-3 py-2 text-xs leading-6',
              selected === question.correct ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-danger/10 text-danger',
            )}>
              <div className="mb-1 flex items-center gap-1.5 font-semibold">
                {selected === question.correct ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                {selected === question.correct ? '回答正确' : `回答错误，正确答案是 ${String.fromCharCode(65 + question.correct)}`}
              </div>
              <div className="whitespace-pre-wrap opacity-90">
                <Lightbulb className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />
                解析：{question.explanation}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-0.5">
            {!submitted ? (
              <Button disabled={selected === null} onClick={submit}>提交答案</Button>
            ) : (
              <Button onClick={next}><RotateCcw className="h-3.5 w-3.5" />下一题</Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function CourseDialog({
  course, mode, onClose, onEdit, onDelete,
}: {
  course: LearningCourse | null
  mode: 'create' | 'edit' | 'detail'
  onClose: () => void
  onEdit?: () => void
  onDelete?: () => void
}) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(course?.title ?? '')
  const [category, setCategory] = useState<LearningCategory>(course?.category ?? 'Philosophy')
  const [description, setDescription] = useState(course?.description ?? '')
  const [progress, setProgress] = useState(course?.progress ?? 0)
  const [pointInput, setPointInput] = useState('')
  const [pointError, setPointError] = useState('')
  // 多级导航：当前选中的知识点、折叠的层级、搜索词
  const [selectedId, setSelectedId] = useState<string | null>(course?.points[0]?.id ?? null)
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set())
  const [navQuery, setNavQuery] = useState('')
  const [error, setError] = useState('')
  // 详情页滑块的本地草稿：拖动只改本地，松手才写库（避免每帧全量序列化）
  const [draftProgress, setDraftProgress] = useState<number | null>(null)

  const isForm = mode !== 'detail'
  // detail 模式下实时读取最新数据
  const live = useDataStore((s) => (course ? s.courses.find((c) => c.id === course.id) : null)) ?? course

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    const now = new Date().toISOString()
    if (course) {
      updateItem('courses', course.id, { title: title.trim(), category, description: description.trim(), progress })
      toast('课程已更新')
    } else {
      addItem('courses', { id: uid(), title: title.trim(), category, description: description.trim(), progress, points: [], createdAt: now, updatedAt: now })
      toast('课程已创建')
    }
    onClose()
  }

  const shownProgress = draftProgress ?? live?.progress ?? 0
  const commitProgress = () => {
    if (course && draftProgress !== null) {
      updateItem('courses', course.id, { progress: draftProgress, updatedAt: new Date().toISOString() })
      setDraftProgress(null)
    }
  }

  // 注意：course 是打开弹窗那一刻的快照，连续两次追加必须基于 store 实时值，
  // 否则第二次 patch 会把第一次新增的知识点整个覆盖掉。
  const pointBase = live?.points ?? course?.points ?? []
  const groups = useMemo(() => groupPoints(pointBase), [pointBase])
  const currentPoint = pointBase.find((p) => p.id === selectedId) ?? pointBase[0] ?? null
  const courseStats = pointBase.reduce(
    (acc, p) => ({
      correct: acc.correct + (p.quizStats?.correct ?? 0),
      total: acc.total + (p.quizStats?.total ?? 0),
    }),
    { correct: 0, total: 0 },
  )
  const courseAccuracy = courseStats.total ? Math.min(100, Math.round((courseStats.correct / courseStats.total) * 100)) : 0

  const addPoints = () => {
    if (!course) return
    const { items, duplicate, tooLong } = parsePointInput(pointInput, pointBase.map((p) => p.content))
    if (items.length === 0) {
      setPointError(
        tooLong > 0 ? `单条知识点不能超过 ${MAX_POINT_LEN} 字` :
        duplicate > 0 ? '这些知识点已经存在' :
        '请先输入知识点内容',
      )
      return
    }
    updateItem('courses', course.id, {
      points: [...pointBase, ...items.map((content) => ({ id: uid(), content, mastered: false }))],
      updatedAt: new Date().toISOString(),
    })
    setPointInput('')
    setPointError('')
    const skipped = [
      duplicate ? `跳过 ${duplicate} 条重复` : '',
      tooLong ? `跳过 ${tooLong} 条超长` : '',
    ].filter(Boolean).join('，')
    toast(skipped ? `已添加 ${items.length} 个知识点，${skipped}` : `已添加 ${items.length} 个知识点`)
  }

  const togglePoint = (pid: string) => {
    if (!course) return
    updateItem('courses', course.id, {
      points: pointBase.map((p) => (p.id === pid ? { ...p, mastered: !p.mastered } : p)),
      updatedAt: new Date().toISOString(),
    })
  }

  const removePoint = (pid: string) => {
    if (!course) return
    updateItem('courses', course.id, {
      points: pointBase.filter((p) => p.id !== pid),
      updatedAt: new Date().toISOString(),
    })
  }

  /** 练习判分写回知识点的 quizStats；同样基于 store 实时值 */
  const answerQuiz = (pid: string, correct: boolean) => {
    if (!course) return
    const target = pointBase.find((p) => p.id === pid)
    if (!target) return
    const prev = target.quizStats ?? { correct: 0, total: 0 }
    updateItem('courses', course.id, {
      points: pointBase.map((p) => p.id === pid
        ? { ...p, quizStats: { correct: prev.correct + (correct ? 1 : 0), total: prev.total + 1 } }
        : p),
      updatedAt: new Date().toISOString(),
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'detail' ? live?.title : mode === 'edit' ? '编辑课程' : '新建课程'}
      description={mode === 'detail' && live ? live.category : undefined}
      width={mode === 'detail' ? 'max-w-5xl' : 'max-w-xl'}
      // detail 模式改为左右两栏各自滚动，避免整体滚动 + 嵌套滚动叠加造成滑动黏滞
      scroll={mode !== 'detail'}
      footer={
        mode === 'detail' ? (
          <>
            <Button variant="danger" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" />删除</Button>
            <div className="flex-1" />
            <Button variant="secondary" onClick={onEdit}><Pencil className="h-3.5 w-3.5" />编辑</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>取消</Button>
            <Button onClick={save}>保存</Button>
          </>
        )
      }
    >
      {mode === 'detail' && live ? (
        <div className="flex h-[min(62vh,620px)] flex-col gap-3">
          <p className="shrink-0 text-xs leading-6 text-muted">{live.description}</p>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold">
              知识点（{live.points.filter((p) => p.mastered).length}/{live.points.length} 已掌握）
              {courseStats.total > 0 && (
                <span className="ml-2 font-normal text-muted">练习正确率 {courseAccuracy}%（{courseStats.total} 题）</span>
              )}
            </span>
            <span className="font-mono text-muted">{courseProgress(live)}%</span>
          </div>
          <Progress value={courseProgress(live)} className="shrink-0" />

          {live.points.length > 0 ? (
            <div className="flex min-h-0 flex-1 flex-col gap-3 md:flex-row">
              {/* 左侧：按层级折叠的导航树 + 搜索快速切换 */}
              <div className="flex max-h-[180px] w-full shrink-0 flex-col overflow-hidden rounded-xl border border-line/10 bg-fg/5 md:h-full md:max-h-none md:w-52">
                <div className="border-b border-line/10 p-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted/60" />
                    <input
                      value={navQuery}
                      onChange={(e) => setNavQuery(e.target.value)}
                      placeholder="搜索知识点"
                      className="focus-ring w-full rounded-lg border border-line/10 bg-card/60 py-1.5 pl-8 pr-2 text-xs placeholder:text-muted/60"
                    />
                  </div>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto p-1.5">
                  {groups.length === 0 ? (
                    <p className="px-2 py-3 text-center text-[11px] text-muted">暂无知识点</p>
                  ) : groups.map((g) => {
                    const q = navQuery.trim().toLowerCase()
                    const matched = g.points.filter((p) =>
                      !q || p.content.toLowerCase().includes(q)
                        || g.name.toLowerCase().includes(q)
                        || p.detail?.toLowerCase().includes(q))
                    if (matched.length === 0) return null
                    const collapsed = collapsedGroups.has(g.name)
                    return (
                      <div key={g.name} className="mb-0.5">
                        <button
                          onClick={() => setCollapsedGroups((prev) => {
                            const next = new Set(prev)
                            if (next.has(g.name)) next.delete(g.name)
                            else next.add(g.name)
                            return next
                          })}
                          className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[11px] font-semibold text-muted hover:bg-fg/5"
                        >
                          <ChevronRight className={cn('h-3.5 w-3.5 shrink-0 transition-transform', !collapsed && 'rotate-90')} />
                          <ListTree className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          <span className="min-w-0 flex-1 truncate">{g.name}</span>
                          <span className="font-mono text-[10px] opacity-60">{g.points.length}</span>
                        </button>
                        {!collapsed && (
                          <div className="ml-3 border-l border-line/10 pl-1">
                            {matched.map((p) => (
                              <button
                                key={p.id}
                                onClick={() => setSelectedId(p.id)}
                                className={cn(
                                  'group flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-xs transition',
                                  currentPoint?.id === p.id ? 'bg-accent/10 text-accent' : 'text-fg/80 hover:bg-fg/5',
                                )}
                              >
                                <span className={cn(
                                  'h-1.5 w-1.5 shrink-0 rounded-full',
                                  p.mastered ? 'bg-emerald-500' : p.quizStats?.total ? 'bg-accent/60' : 'bg-line/20',
                                )} />
                                <span className={cn('min-w-0 flex-1 truncate', p.mastered && 'opacity-60')}>{p.content}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* 右侧：当前知识点详情 + 选择题练习（独立滚动，不与左侧滚动链互相带动） */}
              <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
                {currentPoint ? (
                  <>
                    <div className="flex items-center gap-2">
                      <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">{currentPoint.content}</h3>
                      {currentPoint.layer && <Badge>{currentPoint.layer}</Badge>}
                      <button
                        onClick={() => togglePoint(currentPoint.id)}
                        className="shrink-0 rounded-lg p-1 text-muted transition hover:bg-fg/5 hover:text-accent"
                        title={currentPoint.mastered ? '标记为未掌握' : '标记为已掌握'}
                      >
                        {currentPoint.mastered ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                      </button>
                      <button
                        onClick={() => removePoint(currentPoint.id)}
                        className="shrink-0 rounded-lg p-1 text-muted transition hover:bg-fg/5 hover:!text-danger"
                        title="删除知识点"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {currentPoint.detail ? (
                      <PointDetail detail={currentPoint.detail} />
                    ) : (
                      <p className="rounded-xl bg-fg/5 px-3 py-3 text-xs text-muted">该知识点还没有详情</p>
                    )}
                    <PointQuiz
                      point={currentPoint}
                      all={pointBase}
                      onAnswered={(ok) => answerQuiz(currentPoint.id, ok)}
                    />
                  </>
                ) : (
                  <div className="flex min-h-[160px] items-center justify-center rounded-xl bg-fg/5 p-6 text-xs text-muted">
                    请从左侧选择一个知识点
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="shrink-0 rounded-xl bg-fg/5 p-3 text-center text-xs text-muted">
              还没有知识点，在下方添加后即可按层级浏览与练习
            </div>
          )}

          {/* 批量添加（保留原有换行/逗号/分号/顿号分隔） */}
          <div className="shrink-0 space-y-1.5 border-t border-line/10 pt-3">
            <Textarea
              value={pointInput}
              onChange={(e) => { setPointInput(e.target.value); setPointError('') }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return
                if (e.ctrlKey || e.metaKey) { e.preventDefault(); addPoints(); return }
                // 单行输入保留原来的「回车确认」，多行时回车照常换行
                if (!e.shiftKey && !POINT_SPLIT.test(pointInput)) { e.preventDefault(); addPoints() }
              }}
              placeholder="添加知识点：每行一条，也可用逗号 / 分号 / 顿号分隔"
              className="min-h-[64px]"
            />
            {pointError && <p className="text-xs text-danger">{pointError}</p>}
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] leading-5 text-muted">支持一次添加多条；单行回车即可添加</p>
              <Button variant="secondary" onClick={addPoints}>添加</Button>
            </div>
          </div>
          {live.points.length === 0 && (
            <div className="shrink-0 rounded-xl bg-fg/5 p-3">
              <Label>手动进度（有知识点后将自动按掌握比例计算）</Label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={shownProgress}
                  onChange={(e) => setDraftProgress(Number(e.target.value))}
                  onPointerUp={commitProgress}
                  onKeyUp={commitProgress}
                  onBlur={commitProgress}
                />
                <span className="w-12 shrink-0 text-right font-mono text-xs text-muted">{shownProgress}%</span>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3.5">
          <div>
            <Label>标题 *</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="例如：西方哲学史" />
          </div>
          <div>
            <Label>分类</Label>
            <Select value={category} onChange={(e) => setCategory(e.target.value as LearningCategory)}>
              {learningCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
          <div>
            <Label>描述</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="这门课的范围与目标" className="min-h-[72px]" />
          </div>
          {mode === 'edit' && course && course.points.length === 0 && (
            <div>
              <Label>进度：{progress}%</Label>
              <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} />
            </div>
          )}
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      )}
    </Dialog>
  )
}

/* ---------------- 学习记录 ---------------- */

function RecordsPanel() {
  const records = useDataStore((s) => s.learningRecords)
  const courses = useDataStore((s) => s.courses)
  const removeItem = useDataStore((s) => s.removeItem)
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<LearningRecord | null>(null)

  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date))
  const courseName = (id?: string) => courses.find((c) => c.id === id)?.title

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />记录学习</Button>
      </div>

      {sorted.length === 0 ? (
        <Card>
          <Empty
            icon={<Clock className="h-5 w-5" />}
            title="还没有学习记录"
            description="今天学了什么？多少分钟？记下来才能看见积累"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />记录今天的学习</Button>}
          />
        </Card>
      ) : (
        <Card>
          <CardBody className="divide-y divide-line/10 p-0 [&>div]:px-5 [&>div]:py-3">
            {sorted.slice(0, 50).map((r) => (
              <div key={r.id} className="group flex items-center gap-3">
                <span className="w-16 shrink-0 font-mono text-xs text-muted">{fmtDateShort(r.date)}</span>
                <span className="flex h-6 w-14 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[11px] font-semibold text-accent">
                  {r.minutes} 分钟
                </span>
                <span className="min-w-0 flex-1 truncate text-xs text-fg/80">
                  {courseName(r.courseId) && <Badge className="mr-1.5">{courseName(r.courseId)}</Badge>}
                  {r.note || '学习'}
                </span>
                <button
                  onClick={() => setConfirmDelete(r)}
                  className="shrink-0 rounded-lg p-1.5 text-muted/0 transition group-hover:text-muted hover:!text-danger"
                  title="删除"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {creating && <RecordDialog onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message="确定删除这条学习记录吗？"
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('learningRecords', confirmDelete.id)
            toast('记录已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function RecordDialog({ onClose }: { onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const courses = useDataStore((s) => s.courses)
  const [date, setDate] = useState(todayStr())
  const [minutes, setMinutes] = useState('25')
  const [courseId, setCourseId] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const save = () => {
    const m = parseInt(minutes, 10)
    if (!Number.isFinite(m) || m <= 0 || m > 1440) { setError('请输入 1-1440 之间的分钟数'); return }
    addItem('learningRecords', { id: uid(), date, minutes: m, courseId: courseId || undefined, note: note.trim() })
    toast(`已记录 ${m} 分钟学习`)
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title="记录学习"
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>日期</Label>
            <Input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>分钟数 *</Label>
            <Input type="number" min={1} max={1440} value={minutes} onChange={(e) => { setMinutes(e.target.value); setError('') }} placeholder="25" />
          </div>
        </div>
        <div>
          <Label>关联课程（可选）</Label>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">不关联</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </Select>
        </div>
        <div>
          <Label>备注</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="学了什么？一句话" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- 错题本 ---------------- */

function MistakesPanel() {
  const mistakes = useDataStore((s) => s.mistakes)
  const courses = useDataStore((s) => s.courses)
  const updateItem = useDataStore((s) => s.updateItem)
  const removeItem = useDataStore((s) => s.removeItem)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Mistake | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Mistake | null>(null)

  const courseName = (id?: string) => courses.find((c) => c.id === id)?.title

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="text-xs text-muted">
          {mistakes.filter((m) => !m.mastered).length} 题待复习 · {mistakes.filter((m) => m.mastered).length} 题已掌握
        </div>
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />添加错题</Button>
      </div>

      {mistakes.length === 0 ? (
        <Card>
          <Empty
            icon={<XCircle className="h-5 w-5" />}
            title="错题本是空的"
            description="错误是最精确的学习信号——把它们收集起来"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />添加第一题</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {mistakes.map((m) => (
            <Card key={m.id}>
              <CardBody className="py-3.5">
                <div className="flex items-start gap-3">
                  <button
                    onClick={() => updateItem('mistakes', m.id, { mastered: !m.mastered })}
                    className={cn(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
                      m.mastered ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'border-line/25 hover:border-emerald-500/60',
                    )}
                    title={m.mastered ? '标记为待复习' : '标记为已掌握'}
                  >
                    {m.mastered && <Check className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className={cn('text-sm font-medium leading-6', m.mastered && 'text-muted')}>
                      {m.question}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {courseName(m.courseId) && <Badge>{courseName(m.courseId)}</Badge>}
                      <span className="text-[10px] text-muted/70">{relativeTime(m.createdAt)}</span>
                    </div>
                    <details className="mt-2 group">
                      <summary className="cursor-pointer text-[11px] text-accent hover:underline">查看答案</summary>
                      <p className="mt-1.5 rounded-xl bg-fg/5 px-3 py-2 text-xs leading-relaxed text-fg/80">{m.answer}</p>
                    </details>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button onClick={() => setEditing(m)} className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg" title="编辑">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => setConfirmDelete(m)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="删除">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {(creating || editing) && <MistakeDialog mistake={editing} onClose={() => { setCreating(false); setEditing(null) }} />}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message="确定删除这条错题记录吗？"
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('mistakes', confirmDelete.id)
            toast('错题已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function MistakeDialog({ mistake, onClose }: { mistake: Mistake | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const courses = useDataStore((s) => s.courses)
  const [question, setQuestion] = useState(mistake?.question ?? '')
  const [answer, setAnswer] = useState(mistake?.answer ?? '')
  const [courseId, setCourseId] = useState(mistake?.courseId ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!question.trim()) { setError('问题描述不能为空'); return }
    if (!answer.trim()) { setError('答案不能为空'); return }
    if (mistake) {
      updateItem('mistakes', mistake.id, { question: question.trim(), answer: answer.trim(), courseId: courseId || undefined })
      toast('错题已更新')
    } else {
      addItem('mistakes', { id: uid(), question: question.trim(), answer: answer.trim(), courseId: courseId || undefined, mastered: false, createdAt: new Date().toISOString() })
      toast('错题已添加')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={mistake ? '编辑错题' : '添加错题'}
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div>
          <Label>问题 *</Label>
          <Textarea value={question} onChange={(e) => { setQuestion(e.target.value); setError('') }} placeholder="哪道题 / 哪个概念出了错？" className="min-h-[72px]" />
        </div>
        <div>
          <Label>正确答案 / 原理 *</Label>
          <Textarea value={answer} onChange={(e) => { setAnswer(e.target.value); setError('') }} placeholder="为什么错？正确的是什么？" className="min-h-[72px]" />
        </div>
        <div>
          <Label>关联课程（可选）</Label>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">不关联</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </Select>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- 统计 ---------------- */

function StatsPanel() {
  const records = useDataStore((s) => s.learningRecords)
  const courses = useDataStore((s) => s.courses)
  const settings = useDataStore((s) => s.settings)
  const theme = useAppStore((s) => s.theme)

  const tickColor = theme === 'dark' ? '#9CA3AF' : '#777D87'
  const gridColor = theme === 'dark' ? 'rgba(245,245,247,0.07)' : 'rgba(23,23,23,0.06)'

  const weekData = useMemo(
    () => [...Array(7)].map((_, i) => {
      const d = daysAgo(6 - i)
      return { date: fmtDateShort(d), minutes: minutesOfDay(records, d) }
    }),
    [records],
  )

  const goalHit = weekData.filter((d) => d.minutes >= settings.dailyLearningGoal).length

  const categoryData = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of courses) map.set(c.category, (map.get(c.category) ?? 0) + 1)
    return [...map.entries()].map(([name, value]) => ({ name, value }))
  }, [courses])

  const PIE_COLORS = ['#8b5cf6', '#f43f5e', '#f59e0b', '#06b6d4', '#10b981', '#a1a1aa']
  const totalMinutes = records.reduce((s, r) => s + r.minutes, 0)
  const avgPerDay = records.length > 0 ? Math.round(totalMinutes / new Set(records.map((r) => r.date)).size) : 0

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="lg:col-span-2">
        <CardBody>
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <BarChart3 className="h-4 w-4 text-accent" />
            最近 7 天学习时长
            <span className="ml-auto text-xs font-normal text-muted">{goalHit}/7 天达成目标</span>
          </div>
          {/* 空数据时不要画空坐标系：满屏刻度却一根柱子都没有，会被误认为图表坏了 */}
          {totalMinutes === 0 ? (
            <div className="flex h-56 items-center justify-center">
              <Empty
                icon={<BarChart3 className="h-5 w-5" />}
                title="还没有学习记录"
                description="记下今天学了什么、多少分钟，这里就会有柱子"
                className="py-8"
              />
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekData} margin={{ top: 6, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke={gridColor} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={{ stroke: gridColor }} />
                  <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: gridColor }}
                    contentStyle={{
                      borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
                      background: theme === 'dark' ? '#1C1F26' : '#fff', fontSize: 12,
                    }}
                    formatter={(v: number) => [`${v} 分钟`, '学习']}
                  />
                  <Bar dataKey="minutes" radius={[6, 6, 0, 0]} fill="rgb(var(--accent))" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted">
            <span>累计 <b className="text-fg">{Math.floor(totalMinutes / 60)}</b> 小时</span>
            <span>日均 <b className="text-fg">{avgPerDay}</b> 分钟</span>
            <span>目标 <b className="text-fg">{settings.dailyLearningGoal}</b> 分钟/天</span>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardBody>
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Target className="h-4 w-4 text-accent" />
            课程分类分布
          </div>
          {categoryData.length === 0 ? (
            <Empty icon={<Target className="h-5 w-5" />} title="还没有课程数据" className="py-10" />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={52} outerRadius={80} paddingAngle={3} strokeWidth={0}>
                    {categoryData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend wrapperStyle={{ fontSize: 11, color: tickColor }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
                      background: theme === 'dark' ? '#1C1F26' : '#fff', fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}
