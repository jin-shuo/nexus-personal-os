import { useMemo, useState } from 'react'
import {
  AlertCircle, ArrowUpRight, BookMarked, Bot, Check,
  ChevronRight, ClipboardList, Fingerprint, Flag, FolderKanban,
  NotebookPen, Plus, Sparkles, Target, Video,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore, type ExecutionTab, type Page } from '@/store/app'
import { toast } from '@/store/toast'
import {
  Badge, Button, Card, CardBody, CardHeader, CardTitle, Empty,
  PageHeader, Progress,
} from '@/components/ui/primitives'
import { TaskDialog } from '@/pages/LifeSpace'
import type { Task } from '@/types'
import { douyinDays } from '@/lib/douyin'
import { gxgPages } from '@/lib/gxg'
import {
  cn, excerpt, fmtDateShort, isOverdue, priorityMeta,
  projectStatusMeta, relativeTime, todayStr,
} from '@/lib/utils'

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const PRIORITY_ORDER = { high: 0, medium: 1, low: 2 } as const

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

function dateLabel(): string {
  const d = new Date()
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日 · ${WEEKDAYS[d.getDay()]}`
}

function sortTasks(list: Task[]): Task[] {
  return [...list].sort((a, b) => {
    const ad = a.dueDate ?? '9999-12-31'
    const bd = b.dueDate ?? '9999-12-31'
    return ad.localeCompare(bd) || PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  })
}

export default function Overview() {
  const profile = useDataStore((s) => s.profile)
  const tasks = useDataStore((s) => s.tasks)
  const goals = useDataStore((s) => s.goals)
  const projects = useDataStore((s) => s.projects)
  const journals = useDataStore((s) => s.journals)
  const aiModels = useDataStore((s) => s.aiModels)
  const agents = useDataStore((s) => s.agents)
  const prompts = useDataStore((s) => s.prompts)
  const experiments = useDataStore((s) => s.experiments)
  const books = useDataStore((s) => s.books)
  const updateItem = useDataStore((s) => s.updateItem)
  const setPage = useAppStore((s) => s.setPage)
  const setQuickOpen = useAppStore((s) => s.setQuickOpen)
  const requestExecutionTab = useAppStore((s) => s.requestExecutionTab)

  const today = todayStr()
  const [scope, setScope] = useState<'today' | 'overdue' | 'all'>('today')
  const [editingTask, setEditingTask] = useState<Task | null>(null)

  const board = useMemo(() => {
    const active = tasks.filter((t) => !t.done)
    const overdue = sortTasks(active.filter((t) => isOverdue(t.dueDate)))
    const dueToday = sortTasks(active.filter((t) => t.dueDate === today))
    const unscheduled = sortTasks(active.filter((t) => !t.dueDate))
    const later = sortTasks(active.filter((t) => !!t.dueDate && t.dueDate > today))
    return {
      active,
      overdue,
      dueToday,
      unscheduled,
      later,
      todayScope: sortTasks([...overdue, ...dueToday]),
    }
  }, [tasks, today])

  const visibleTasks = useMemo(() => {
    if (scope === 'overdue') return board.overdue
    if (scope === 'all') return board.active
    return board.todayScope
  }, [board, scope])

  const activeGoals = useMemo(() => goals.filter((g) => g.progress < 100), [goals])
  const focusGoals = useMemo(
    () => [...activeGoals].sort((a, b) => {
      const ad = a.targetDate ?? '9999-12-31'
      const bd = b.targetDate ?? '9999-12-31'
      return ad.localeCompare(bd) || a.progress - b.progress
    }),
    [activeGoals],
  )
  const focusGoal = focusGoals[0]
  const nextMilestone = focusGoal?.milestones.find((m) => !m.done)

  const activeProjects = useMemo(
    () => projects
      .filter((p) => p.status !== 'done')
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [projects],
  )

  const latestJournal = useMemo(
    () => [...journals].sort((a, b) => b.date.localeCompare(a.date))[0],
    [journals],
  )

  const linkedBooks = books.filter((b) => !!b.url).length
  const latestDouyin = douyinDays[0]

  const go = (page: Page) => setPage(page)
  const goExecution = (tab: ExecutionTab) => {
    requestExecutionTab(tab)
    setPage('execution')
  }

  const completeTask = (task: Task) => {
    updateItem('tasks', task.id, { done: true })
    toast(`已完成：${task.title}`, 'success', {
      label: '撤销',
      onClick: () => updateItem('tasks', task.id, { done: false }),
    })
  }

  const scopeTabs = [
    { key: 'today' as const, label: '今天', count: board.todayScope.length },
    { key: 'overdue' as const, label: '逾期', count: board.overdue.length },
    { key: 'all' as const, label: '全部', count: board.active.length },
  ]

  const modules = [
    {
      page: 'execution' as Page,
      label: '执行台',
      icon: <ClipboardList className="h-4 w-4" />,
      tone: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      metric: `${board.active.length} 项待办`,
      hint: `${activeGoals.length} 个目标 · ${activeProjects.length} 个项目`,
    },
    {
      page: 'self' as Page,
      label: '自我空间',
      icon: <Fingerprint className="h-4 w-4" />,
      tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      metric: `${journals.length} 篇日记`,
      hint: latestJournal ? `最近 ${latestJournal.date}` : '写下今天',
    },
    {
      page: 'ai' as Page,
      label: 'AI 实验室',
      icon: <Bot className="h-4 w-4" />,
      tone: 'bg-accent/10 text-accent',
      metric: `${aiModels.length} 个 AI`,
      hint: `${experiments.length} 个实验 · ${prompts.length} 条 Prompt`,
    },
    {
      page: 'douyin' as Page,
      label: '抖音时间线',
      icon: <Video className="h-4 w-4" />,
      tone: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      metric: `${douyinDays.length} 天记录`,
      hint: latestDouyin ? `${latestDouyin.date} · ${latestDouyin.totalMinutes} 分钟` : '等待同步',
    },
    {
      page: 'gxg' as Page,
      label: '玄学知识库',
      icon: <Sparkles className="h-4 w-4" />,
      tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      metric: `${gxgPages.length} 个知识页`,
      hint: '相术 · 四柱 · 紫微',
    },
    {
      page: 'bookcase' as Page,
      label: '藏书阁',
      icon: <BookMarked className="h-4 w-4" />,
      tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      metric: `${books.length} 本书`,
      hint: `${linkedBooks} 个阅读入口`,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${greeting()}，${profile.name}`}
        subtitle={`${dateLabel()} · ${profile.tagline}`}
        action={
          <Button onClick={() => setQuickOpen(true)}>
            <Plus className="h-4 w-4" />
            快速记录
          </Button>
        }
      />

      {/* 今日执行 + 焦点 */}
      <div className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(280px,0.85fr)]">
        <Card className="flex flex-col overflow-hidden border-accent/15 xl:min-h-[430px]">
          <CardHeader className="flex-col gap-2.5 border-b border-line/10 pb-3.5 sm:flex-row sm:items-start">
            <div className="min-w-0">
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-accent" />
                今天
                <span className="font-mono text-[11px] font-normal text-muted">
                  {board.todayScope.length}
                </span>
              </CardTitle>
              <p className="mt-1 text-[11px] text-muted">
                逾期 {board.overdue.length} 项 · 今日到期 {board.dueToday.length} 项 · 未排期 {board.unscheduled.length} 项
              </p>
            </div>
            <div className="flex shrink-0 flex-nowrap gap-1 self-start rounded-xl bg-fg/5 p-1">
              {scopeTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setScope(tab.key)}
                  className={cn(
                    'focus-ring whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                    scope === tab.key ? 'bg-card text-fg shadow-sm' : 'text-muted hover:text-fg',
                  )}
                >
                  {tab.label}
                  <span className="ml-1 opacity-55">{tab.count}</span>
                </button>
              ))}
            </div>
          </CardHeader>

          <CardBody className="flex flex-1 flex-col p-2 sm:p-3">
            {visibleTasks.length === 0 ? (
              <Empty
                icon={<Check className="h-5 w-5" />}
                title={
                  scope === 'overdue'
                    ? '没有逾期任务'
                    : scope === 'today'
                      ? '今天没有到期任务'
                      : '没有待办任务'
                }
                description={
                  scope === 'overdue'
                    ? '节奏保持得不错'
                    : board.active.length > 0
                      ? `还有 ${board.active.length} 项在后续日期或未排期`
                      : '把今天最重要的一件事记下来'
                }
                className="flex-1 py-8"
                action={
                  board.active.length > 0 && scope !== 'all' ? (
                    <Button size="sm" variant="secondary" onClick={() => setScope('all')}>查看全部</Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setQuickOpen(true)}><Plus className="h-3.5 w-3.5" />新建任务</Button>
                  )
                }
              />
            ) : (
              <div className="space-y-1">
                {visibleTasks.slice(0, 7).map((task) => {
                  const overdue = isOverdue(task.dueDate)
                  const dueToday = task.dueDate === today
                  const dateText = !task.dueDate
                    ? '未排期'
                    : overdue
                      ? `逾期 ${fmtDateShort(task.dueDate)}`
                      : dueToday
                        ? '今天'
                        : fmtDateShort(task.dueDate)
                  return (
                    <div
                      key={task.id}
                      className="group flex items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-fg/[0.035]"
                    >
                      <button
                        onClick={() => completeTask(task)}
                        className="focus-ring flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line/25 text-transparent transition hover:border-accent hover:bg-accent/10 hover:text-accent"
                        title="标记完成"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setEditingTask(task)}
                        className="focus-ring min-w-0 flex-1 rounded text-left"
                      >
                        <span className="line-clamp-2 block text-sm leading-5 text-fg/90 transition-colors group-hover:text-accent">
                          {task.title}
                        </span>
                        {task.note && (
                          <span className="mt-0.5 block truncate text-[11px] text-muted/75">{task.note}</span>
                        )}
                      </button>
                      <Badge className={cn('hidden shrink-0 sm:inline-flex', priorityMeta[task.priority].badge)}>
                        {priorityMeta[task.priority].label}
                      </Badge>
                      <span
                        className={cn(
                          'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px]',
                          overdue
                            ? 'bg-danger/10 text-danger'
                            : dueToday
                              ? 'bg-accent/10 text-accent'
                              : 'bg-fg/[0.04] text-muted',
                        )}
                      >
                        {overdue && <AlertCircle className="h-3 w-3" />}
                        {dateText}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted/30 transition-transform group-hover:translate-x-0.5 group-hover:text-muted" />
                    </div>
                  )
                })}
                {visibleTasks.length > 7 && (
                  <p className="px-3 py-1 text-[10px] text-muted/60">还有 {visibleTasks.length - 7} 项，进入执行台查看</p>
                )}
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/10 px-2 pt-3">
              <span className="text-[10px] text-muted/65">
                勾选只负责完成，点击任务可查看与编辑
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => goExecution('tasks')}
                  className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                >
                  查看全部任务 <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </CardBody>
        </Card>

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-accent" />
                今日焦点
              </CardTitle>
              <button
                onClick={() => goExecution('goals')}
                className="focus-ring rounded-lg p-1 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                title="管理目标"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardBody className="flex flex-1 flex-col">
              {focusGoal ? (
                <>
                  <button
                    onClick={() => goExecution('goals')}
                    className="focus-ring group min-w-0 rounded-xl text-left"
                  >
                    <h3 className="line-clamp-2 text-base font-semibold leading-6 transition-colors group-hover:text-accent">
                      {focusGoal.title}
                    </h3>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Flag className="h-3 w-3" />
                        {focusGoal.targetDate ? `目标 ${fmtDateShort(focusGoal.targetDate)}` : '未设目标日期'}
                      </span>
                      <span className="font-mono">{focusGoal.progress}%</span>
                    </div>
                    <Progress value={focusGoal.progress} className="mt-2" />
                  </button>

                  <div className="mt-4 rounded-xl border border-line/10 bg-fg/[0.025] p-3">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-muted/65">下一步</div>
                    {nextMilestone ? (
                      <p className="mt-1.5 text-xs leading-5 text-fg/80">{nextMilestone.title}</p>
                    ) : (
                      <p className="mt-1.5 text-xs leading-5 text-muted">
                        {focusGoal.milestones.length === 0 ? '把目标拆成一个可执行的小步骤' : '里程碑已全部完成，可以推进进度'}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <Empty
                  icon={<Target className="h-5 w-5" />}
                  title="还没有进行中的目标"
                  description="给未来一个可推进的方向"
                  className="flex-1 py-6"
                  action={<Button size="sm" variant="secondary" onClick={() => goExecution('goals')}>设定目标</Button>}
                />
              )}
            </CardBody>
          </Card>

          <Card className="flex flex-col">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotebookPen className="h-4 w-4 text-accent" />
                最近记录
              </CardTitle>
              <button
                onClick={() => go('self')}
                className="focus-ring rounded-lg p-1 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                title="打开自我空间"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardBody className="flex flex-1 flex-col">
              {latestJournal ? (
                <button
                  onClick={() => go('self')}
                  className="focus-ring group min-w-0 flex-1 rounded-xl text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-muted">{latestJournal.date}</span>
                    {latestJournal.source === 'archive' && (
                      <span className="rounded-full bg-accent/10 px-1.5 py-px text-[9px] text-accent">归档</span>
                    )}
                  </div>
                  <h3 className="mt-1.5 line-clamp-1 text-sm font-semibold transition-colors group-hover:text-accent">
                    {latestJournal.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-3 text-[11px] leading-5 text-muted">
                    {excerpt(latestJournal.content, 150)}
                  </p>
                </button>
              ) : (
                <Empty
                  icon={<NotebookPen className="h-5 w-5" />}
                  title="还没有日记"
                  description="把今天写下来，留给未来的自己"
                  className="flex-1 py-6"
                  action={<Button size="sm" variant="secondary" onClick={() => setQuickOpen(true)}>写一篇</Button>}
                />
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* 持续推进 */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">持续推进</h2>
            <p className="mt-0.5 text-[11px] text-muted">只保留正在发生的事，避免目标与项目同时失焦</p>
          </div>
          <button
            onClick={() => goExecution('projects')}
            className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/5 hover:text-fg"
          >
            管理目标与项目 <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-accent" />
                长期目标
              </CardTitle>
              <span className="text-[10px] text-muted">{activeGoals.length} 个进行中</span>
            </CardHeader>
            <CardBody className="pt-2">
              {focusGoals.length === 0 ? (
                <p className="py-4 text-xs text-muted">还没有进行中的目标。</p>
              ) : (
                <div className="divide-y divide-line/10">
                  {focusGoals.slice(0, 3).map((goal) => (
                    <button
                      key={goal.id}
                      onClick={() => goExecution('goals')}
                      className="focus-ring group flex w-full items-center gap-3 rounded-lg px-1 py-2.5 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium transition-colors group-hover:text-accent">{goal.title}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-muted">
                          {goal.milestones.find((m) => !m.done)?.title ?? '暂无待完成里程碑'}
                        </span>
                      </span>
                      <span className="w-14 shrink-0">
                        <Progress value={goal.progress} />
                      </span>
                      <span className="w-8 shrink-0 text-right font-mono text-[10px] text-muted">{goal.progress}%</span>
                    </button>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-accent" />
                最近项目
              </CardTitle>
              <span className="text-[10px] text-muted">{activeProjects.length} 个进行中</span>
            </CardHeader>
            <CardBody className="pt-2">
              {activeProjects.length === 0 ? (
                <p className="py-4 text-xs text-muted">还没有进行中的项目。</p>
              ) : (
                <div className="divide-y divide-line/10">
                  {activeProjects.slice(0, 3).map((project) => (
                    <button
                      key={project.id}
                      onClick={() => goExecution('projects')}
                      className="focus-ring group flex w-full items-center gap-3 rounded-lg px-1 py-2.5 text-left"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium transition-colors group-hover:text-accent">{project.title}</span>
                        <span className="mt-0.5 block truncate text-[10px] text-muted">
                          更新于 {relativeTime(project.updatedAt)}
                        </span>
                      </span>
                      <Badge className={cn('shrink-0', projectStatusMeta[project.status].badge)}>
                        {projectStatusMeta[project.status].label}
                      </Badge>
                    </button>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </section>

      {/* 模块入口 */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">空间</h2>
          <p className="mt-0.5 text-[11px] text-muted">从总览直接进入正在使用的模块</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {modules.map((module) => (
            <button
              key={module.page}
              onClick={() => go(module.page)}
              className="focus-ring group flex min-h-[112px] flex-col justify-between rounded-2xl border border-line/10 bg-card/55 p-3.5 text-left shadow-sm transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/25 hover:bg-card/80"
            >
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', module.tone)}>
                {module.icon}
              </span>
              <span className="mt-3 block">
                <span className="block text-xs font-semibold">{module.label}</span>
                <span className="mt-0.5 block text-[11px] text-fg/75">{module.metric}</span>
                <span className="mt-0.5 block truncate text-[10px] text-muted/70">{module.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      {editingTask && <TaskDialog task={editingTask} onClose={() => setEditingTask(null)} />}
    </div>
  )
}
