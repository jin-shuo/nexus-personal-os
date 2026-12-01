import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ClipboardList, Check, ChevronRight, Lightbulb, GraduationCap, Target,
  FolderKanban, Bot, Plus, Sparkles, Flame, Clock as ClockIcon,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore } from '@/store/app'
import { toast } from '@/store/toast'
import {
  Card, CardBody, CardHeader, CardTitle, Button, Input, Progress,
  DotBadge, IconButton, Empty,
} from '@/components/ui/primitives'
import {
  cn, todayStr, daysAgo, relativeTime, priorityMeta, excerpt,
  courseProgress, learningStreak, minutesOfDay, projectStatusMeta, uid,
} from '@/lib/utils'

/* 进度环 */
function Ring({ value, max, size = 84 }: { value: number; max: number; size?: number }) {
  const r = (size - 10) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(value / max, 1) : 0
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={7} className="stroke-fg/10" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={7} strokeLinecap="round"
          className="stroke-accent"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c * (1 - pct) }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-semibold leading-none">{value}</span>
        <span className="mt-0.5 text-[10px] text-muted">/ {max} 分钟</span>
      </div>
    </div>
  )
}

/* 问候语 */
function greeting(): string {
  const h = new Date().getHours()
  if (h < 5) return '夜深了'
  if (h < 9) return '早上好'
  if (h < 12) return '上午好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  if (h < 23) return '晚上好'
  return '夜深了'
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/**
 * 独立时钟组件。
 * 之前 now 放在 Overview 根组件里，每秒 setState 会导致整页（8 张卡片、
 * 数百个节点，以及下面那串未 memo 的 filter/sort/全表扫描）全部重新计算。
 * 现在每秒只有这个组件内的一个 span 更新。
 */
function LiveClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let id: number
    // 对齐秒边界，避免 setInterval 长期漂移
    const tick = () => {
      setNow(new Date())
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000))
    }
    id = window.setTimeout(tick, 1000 - (Date.now() % 1000))
    return () => window.clearTimeout(id)
  }, [])
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
      <ClockIcon className="h-3.5 w-3.5" />
      {now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()} 日 {WEEKDAYS[now.getDay()]}
      <span className="font-mono tabular-nums text-fg/70">
        {now.toLocaleTimeString('zh-CN', { hour12: false })}
      </span>
    </div>
  )
}

export default function Overview() {
  const profile = useDataStore((s) => s.profile)
  const tasks = useDataStore((s) => s.tasks)
  const thoughts = useDataStore((s) => s.thoughts)
  const courses = useDataStore((s) => s.courses)
  const learningRecords = useDataStore((s) => s.learningRecords)
  const goals = useDataStore((s) => s.goals)
  const projects = useDataStore((s) => s.projects)
  // 不要写成 useDataStore((s) => ({ ... })) —— 选择器返回新对象，
  // Object.is 永远不相等，四个集合任一变化都会让整页重渲染。
  const aiModels = useDataStore((s) => s.aiModels)
  const agents = useDataStore((s) => s.agents)
  const prompts = useDataStore((s) => s.prompts)
  const experiments = useDataStore((s) => s.experiments)
  const settings = useDataStore((s) => s.settings)
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const setPage = useAppStore((s) => s.setPage)

  const today = todayStr()

  const todayTasks = useMemo(() => {
    const order = { high: 0, medium: 1, low: 2 } as const
    return tasks
      .filter((t) => !t.done && (t.dueDate === today || t.dueDate === undefined || t.priority === 'high'))
      .sort((a, b) =>
        (a.dueDate === today ? 0 : 1) - (b.dueDate === today ? 0 : 1) ||
        order[a.priority] - order[b.priority],
      )
      .slice(0, 5)
  }, [tasks, today])

  const recentThoughts = useMemo(
    () => [...thoughts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3),
    [thoughts],
  )
  const todayMinutes = useMemo(() => minutesOfDay(learningRecords, today), [learningRecords, today])
  const streak = useMemo(() => learningStreak(learningRecords), [learningRecords])
  const weekMinutes = useMemo(
    () => [6, 5, 4, 3, 2, 1, 0].map((d) => minutesOfDay(learningRecords, daysAgo(d))),
    [learningRecords],
  )
  const topGoals = useMemo(
    () => [...goals].sort((a, b) => b.progress - a.progress).slice(0, 3),
    [goals],
  )
  const recentProjects = useMemo(
    () => [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3),
    [projects],
  )

  /* 快速记录 */
  const [quickText, setQuickText] = useState('')
  const [quickType, setQuickType] = useState<'thought' | 'task'>('thought')
  const quickSubmit = () => {
    const text = quickText.trim()
    if (!text) return
    if (quickType === 'thought') {
      addItem('thoughts', {
        id: uid(), title: text, content: text, category: 'Personal Thoughts', tags: [],
        favorite: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), revisions: [],
      })
      toast('想法已记录')
    } else {
      addItem('tasks', {
        id: uid(), title: text, note: '', priority: 'medium', dueDate: today, done: false,
        createdAt: new Date().toISOString(),
      })
      toast('任务已添加')
    }
    setQuickText('')
  }

  return (
    <div className="space-y-5">
      {/* 问候区 */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between lg:p-6">
          <div className="min-w-0">
            <LiveClock />
            <h1 className="mt-2 text-2xl font-semibold tracking-tight lg:text-[28px]">
              {greeting()}，{profile.name}
            </h1>
            <p className="mt-1.5 text-sm text-muted">{profile.tagline}</p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="inline-flex shrink-0 rounded-xl bg-fg/5 p-1">
              {(['thought', 'task'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setQuickType(t)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                    quickType === t ? 'bg-card text-fg shadow-sm' : 'text-muted hover:text-fg',
                  )}
                >
                  {t === 'thought' ? '想法' : '任务'}
                </button>
              ))}
            </div>
            <div className="relative min-w-[180px] flex-1 sm:w-72 sm:flex-none">
              <Input
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && quickSubmit()}
                placeholder={quickType === 'thought' ? '捕获一个想法，回车保存…' : '添加今日任务，回车保存…'}
                className="pr-10"
              />
              <IconButton
                className="absolute right-1.5 top-1/2 -translate-y-1/2 hover:bg-accent/10 hover:text-accent"
                onClick={quickSubmit}
                title="保存"
              >
                <Plus className="h-4 w-4" />
              </IconButton>
            </div>
          </div>
        </div>
      </Card>

      {/* 卡片网格 */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {/* 今日重点 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-accent" />
              今日重点
            </CardTitle>
          </CardHeader>
          <CardBody>
            {todayTasks.length === 0 ? (
              <Empty
                icon={<Check className="h-5 w-5" />}
                title="今日无待办重点"
                description="保持轻盈，或从右上方快速创建一个任务"
                className="py-6"
              />
            ) : (
              <div className="space-y-1">
                {todayTasks.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => {
                      updateItem('tasks', t.id, { done: true })
                      toast('已完成：' + t.title)
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-fg/5"
                  >
                    <span className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
                      'border-line/25 group-hover:border-accent group-hover:bg-accent/10 group-hover:text-accent',
                    )}>
                      <Check className="h-3 w-3 opacity-0 transition group-hover:opacity-70" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{t.title}</span>
                      {t.dueDate === today && <span className="text-[10px] text-accent">今天</span>}
                    </span>
                    <span className={cn('h-2 w-2 shrink-0 rounded-full', priorityMeta[t.priority].dot)} />
                  </button>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* 最近思想 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-accent" />
              最近的思想
            </CardTitle>
            <button onClick={() => setPage('mind')} className="flex items-center text-[11px] text-muted hover:text-accent">
              思想空间 <ChevronRight className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardBody>
            {recentThoughts.length === 0 ? (
              <Empty icon={<Lightbulb className="h-5 w-5" />} title="还没有思想记录" description="任何灵光一现都值得被留下" className="py-6" />
            ) : (
              <div className="space-y-3">
                {recentThoughts.map((t) => (
                  <button key={t.id} onClick={() => setPage('mind')} className="group block w-full text-left">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium group-hover:text-accent">{t.title}</span>
                      {t.favorite && <Sparkles className="h-3 w-3 shrink-0 text-amber-500" />}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2">
                      <DotBadge dot="bg-emerald-500" label={t.category} />
                      <span className="text-[10px] text-muted/70">{relativeTime(t.updatedAt)}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* 今日学习 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-accent" />
              今日学习
            </CardTitle>
            <button onClick={() => setPage('learning')} className="flex items-center text-[11px] text-muted hover:text-accent">
              学习 <ChevronRight className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardBody>
            <div className="flex items-center gap-5">
              <Ring value={todayMinutes} max={settings.dailyLearningGoal} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm">
                  <Flame className={cn('h-4 w-4', streak > 0 ? 'text-amber-500' : 'text-muted/40')} />
                  连续学习 {streak} 天
                </div>
                <div className="mt-2 flex items-end gap-1">
                  {weekMinutes.map((m, i) => {
                    const max = Math.max(...weekMinutes, settings.dailyLearningGoal, 1)
                    return (
                      <div key={i} className="flex flex-1 flex-col items-center gap-1">
                        {/* 固定高度容器 + scaleY：height 动画每帧触发布局，
                            改用合成属性后只做变换，圆角也从 rounded-full 降到 2px 避免缩放变形 */}
                        <div className="flex h-11 w-2.5 items-end justify-center">
                          <div
                            className={cn(
                              'h-full w-full origin-bottom rounded-[2px] transition-transform duration-300',
                              m >= settings.dailyLearningGoal ? 'bg-accent' : 'bg-fg/20',
                            )}
                            style={{ transform: `scaleY(${Math.max(m / max, 0.07)})` }}
                            title={`${m} 分钟`}
                          />
                        </div>
                        <span className="text-[9px] text-muted/60">{['一', '二', '三', '四', '五', '六', '日'][i]}</span>
                      </div>
                    )
                  })}
                </div>
                <div className="mt-1 text-[10px] text-muted">近 7 天 · 蓝色 = 达成目标</div>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* 长期目标 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              长期目标
            </CardTitle>
          </CardHeader>
          <CardBody>
            {topGoals.length === 0 ? (
              <Empty icon={<Target className="h-5 w-5" />} title="还没有长期目标" description="给自己一个两年的时间尺度" className="py-6" />
            ) : (
              <div className="space-y-3.5">
                {topGoals.map((g) => (
                  <div key={g.id} className="block w-full text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm">{g.title}</span>
                      <span className="shrink-0 font-mono text-xs text-muted">{g.progress}%</span>
                    </div>
                    <Progress value={g.progress} className="mt-1.5" />
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* 最近项目 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FolderKanban className="h-4 w-4 text-accent" />
              最近项目
            </CardTitle>
          </CardHeader>
          <CardBody>
            {recentProjects.length === 0 ? (
              <Empty icon={<FolderKanban className="h-5 w-5" />} title="暂无项目" className="py-6" />
            ) : (
              <div className="space-y-3">
                {recentProjects.map((p) => (
                  <div key={p.id} className="group block w-full text-left">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm group-hover:text-accent">{p.title}</span>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium', projectStatusMeta[p.status].badge)}>
                        {projectStatusMeta[p.status].label}
                      </span>
                    </div>
                    <Progress value={p.progress} className="mt-1.5" />
                  </div>
                ))}
              </div>
            )}
          </CardBody>
        </Card>

        {/* AI 实验室 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-accent" />
              AI 实验室
            </CardTitle>
            <button onClick={() => setPage('ai')} className="flex items-center text-[11px] text-muted hover:text-accent">
              进入 <ChevronRight className="h-3 w-3" />
            </button>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { n: aiModels.length, l: 'AI 履历' },
                { n: agents.length, l: 'Agent' },
                { n: prompts.length, l: 'Prompt' },
                { n: experiments.length, l: '实验' },
              ].map((s) => (
                <div key={s.l} className="rounded-xl bg-fg/5 py-2.5">
                  <div className="text-lg font-semibold">{s.n}</div>
                  <div className="text-[10px] text-muted">{s.l}</div>
                </div>
              ))}
            </div>
            <Button variant="secondary" size="sm" className="mt-3.5 w-full" onClick={() => setPage('ai')}>
              <Bot className="h-3.5 w-3.5" />
              打开 AI 实验室
            </Button>
          </CardBody>
        </Card>
      </div>

      {/* 课程进度一览 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-accent" />
            进行中的课程
          </CardTitle>
          <button onClick={() => setPage('learning')} className="flex items-center text-[11px] text-muted hover:text-accent">
            全部课程 <ChevronRight className="h-3 w-3" />
          </button>
        </CardHeader>
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {courses.length === 0 ? (
            <Empty icon={<GraduationCap className="h-5 w-5" />} title="还没有课程" className="py-6 sm:col-span-2 lg:col-span-4" />
          ) : (
            courses.slice(0, 4).map((c) => {
              const pct = courseProgress(c)
              return (
                <button key={c.id} onClick={() => setPage('learning')} className="group text-left">
                  <div className="flex items-center justify-between gap-2">
                    <DotBadge dot="bg-violet-500" label={c.category} />
                    <span className="font-mono text-[10px] text-muted">{pct}%</span>
                  </div>
                  <div className="mt-1.5 truncate text-sm font-medium group-hover:text-accent">{c.title}</div>
                  <Progress value={pct} className="mt-1.5" />
                  <div className="mt-1 text-[10px] text-muted/70">
                    {c.points.length > 0 ? `${c.points.filter((p) => p.mastered).length}/${c.points.length} 知识点` : excerpt(c.description, 24)}
                  </div>
                </button>
              )
            })
          )}
        </CardBody>
      </Card>
    </div>
  )
}
