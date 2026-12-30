import { useMemo, useState } from 'react'
import {
  AlertCircle, ArrowUpRight, BookMarked, Bot, Check, ChevronRight, ClipboardList,
  Flag, FolderKanban, Pencil, Plus, Sparkles, Target, Trash2, Video, Wrench,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore, type Page } from '@/store/app'
import { useDiyStore, type CardKey } from '@/store/diy'
import { toast } from '@/store/toast'
import {
  Badge, Button, Card, CardBody, CardHeader, CardTitle, Empty,
  PageHeader, Progress,
} from '@/components/ui/primitives'
import { Popconfirm } from '@/components/ui/popconfirm'
import { BlurFade } from '@/components/magic/blur-fade'
import { MagicCard } from '@/components/magic/magic-card'
import { NumberTicker } from '@/components/magic/number-ticker'
import { TaskDialog } from '@/components/dialogs/TaskDialog'
import { TaskListDialog } from '@/components/dialogs/TaskListDialog'
import { GoalDialog } from '@/components/dialogs/GoalDialog'
import { ProjectDialog } from '@/components/dialogs/ProjectDialog'
import type { Goal, Project, Task } from '@/types'
import { douyinDays } from '@/lib/douyin'
import { gxgPages } from '@/lib/gxg'
import {
  cn, fmtDateShort, isOverdue, priorityMeta,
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
  const aiModels = useDataStore((s) => s.aiModels)
  const experiments = useDataStore((s) => s.experiments)
  const prompts = useDataStore((s) => s.prompts)
  const books = useDataStore((s) => s.books)
  const updateItem = useDataStore((s) => s.updateItem)
  const removeItem = useDataStore((s) => s.removeItem)
  const addItem = useDataStore((s) => s.addItem)
  const setPage = useAppStore((s) => s.setPage)
  const setQuickOpen = useAppStore((s) => s.setQuickOpen)

  // 首页卡片 DIY：显隐 + 排序（用 CSS order，不改卡片内部逻辑）
  const cardOrder = useDiyStore((s) => s.cardOrder)
  const cardHidden = useDiyStore((s) => s.cardHidden)
  const cardStyle = (key: CardKey): React.CSSProperties => ({
    order: Math.max(0, cardOrder.indexOf(key)),
    display: cardHidden.includes(key) ? 'none' : undefined,
  })

  const today = todayStr()
  const [scope, setScope] = useState<'today' | 'overdue' | 'all'>('today')

  // 编辑态：undefined = 没开；null = 新建；对象 = 编辑
  const [taskDialog, setTaskDialog] = useState<Task | null | undefined>(undefined)
  const [taskListOpen, setTaskListOpen] = useState(false)
  const [goalDialog, setGoalDialog] = useState<Goal | null | undefined>(undefined)
  const [projectDialog, setProjectDialog] = useState<Project | null | undefined>(undefined)

  const board = useMemo(() => {
    const active = tasks.filter((t) => !t.done)
    const overdue = sortTasks(active.filter((t) => isOverdue(t.dueDate)))
    const dueToday = sortTasks(active.filter((t) => t.dueDate === today))
    const unscheduled = sortTasks(active.filter((t) => !t.dueDate))
    return {
      active,
      overdue,
      dueToday,
      unscheduled,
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

  const linkedBooks = books.filter((b) => !!b.url).length
  const latestDouyin = douyinDays[0]

  const go = (page: Page) => setPage(page)

  const completeTask = (task: Task) => {
    updateItem('tasks', task.id, { done: true })
    toast(`已完成：${task.title}`, 'success', {
      label: '撤销',
      onClick: () => updateItem('tasks', task.id, { done: false }),
    })
  }

  const deleteTask = (task: Task) => {
    removeItem('tasks', task.id)
    toast(`已删除：${task.title}`, 'info', {
      label: '撤销',
      onClick: () => addItem('tasks', task),
    })
  }

  const scopeTabs = [
    { key: 'today' as const, label: '今天', count: board.todayScope.length },
    { key: 'overdue' as const, label: '逾期', count: board.overdue.length },
    { key: 'all' as const, label: '全部', count: board.active.length },
  ]

  const modules = [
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
      hint: '相术 · 四柱 · 星历',
    },
    {
      page: 'bookcase' as Page,
      label: '藏书阁',
      icon: <BookMarked className="h-4 w-4" />,
      tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      metric: `${books.length} 本书`,
      hint: `${linkedBooks} 个阅读入口`,
    },
    {
      page: 'tools' as Page,
      label: '工具箱',
      icon: <Wrench className="h-4 w-4" />,
      tone: 'bg-[#5a6b2a]/10 text-[#5a6b2a] dark:text-[#a8bf6a]',
      metric: '文本 · 站点',
      hint: '本地计算，结果可复制下载',
    },
  ]

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${greeting()}，${profile.name}`}
        subtitle={`${dateLabel()} · ${profile.tagline}`}
        action={
          <Button onClick={() => setQuickOpen(true)}>
            <Plus className="h-4 w-4" />
            添加任务
          </Button>
        }
      />

      {/* 今日执行 + 焦点 */}
      <BlurFade style={cardStyle('tasks')} delay={0}>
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
                    <Button size="sm" variant="secondary" onClick={() => setTaskDialog(null)}><Plus className="h-3.5 w-3.5" />新建任务</Button>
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
                      className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-fg/[0.035]"
                    >
                      <button
                        onClick={() => completeTask(task)}
                        className="focus-ring flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line/25 text-transparent transition hover:border-accent hover:bg-accent/10 hover:text-accent"
                        title="标记完成（可撤销）"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setTaskDialog(task)}
                        className="focus-ring min-w-0 flex-1 rounded text-left"
                        title="点击编辑"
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
                      <div className="flex shrink-0 gap-0.5 opacity-60 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          onClick={() => setTaskDialog(task)}
                          className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                          title="编辑"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <Popconfirm message={`确定删除任务「${task.title}」吗？`} onConfirm={() => deleteTask(task)}>
                          <button
                            className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                            title="删除"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </Popconfirm>
                      </div>
                    </div>
                  )
                })}
                {visibleTasks.length > 7 && (
                  <button
                    onClick={() => setTaskListOpen(true)}
                    className="focus-ring w-full rounded-lg px-3 py-1 text-left text-[10px] text-muted/60 transition-colors hover:bg-fg/5 hover:text-fg"
                  >
                    还有 {visibleTasks.length - 7} 项，点开全部任务
                  </button>
                )}
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/10 px-2 pt-3">
              <span className="text-[10px] text-muted/65">
                勾选完成可撤销 · 点标题编辑 · 行尾可删除
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setTaskListOpen(true)}
                  className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                >
                  查看全部任务 <ArrowUpRight className="h-3 w-3" />
                </button>
              </div>
            </div>
          </CardBody>
        </Card>

        <MagicCard className="flex min-w-0 rounded-[var(--radius-container)]">
        <Card className="flex flex-1 flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4 text-accent" />
              今日焦点
            </CardTitle>
            <button
              onClick={() => setGoalDialog(focusGoal ?? null)}
              className="focus-ring rounded-lg p-1 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
              title={focusGoal ? '编辑目标' : '新建目标'}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </CardHeader>
          <CardBody className="flex flex-1 flex-col">
            {focusGoal ? (
              <>
                <button
                  onClick={() => setGoalDialog(focusGoal)}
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
                    <span className="font-mono"><NumberTicker value={focusGoal.progress} />%</span>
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

                {focusGoals.length > 1 && (
                  <div className="mt-auto pt-5">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-muted/65">其他在推进</div>
                    <div className="mt-1 divide-y divide-line/10">
                      {focusGoals.slice(1, 4).map((g) => (
                        <button
                          key={g.id}
                          onClick={() => setGoalDialog(g)}
                          className="focus-ring group flex w-full items-center gap-2 rounded-lg px-1 py-2 text-left"
                        >
                          <span className="min-w-0 flex-1 truncate text-xs text-fg/80 transition-colors group-hover:text-accent">
                            {g.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-muted">{g.progress}%</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <Empty
                icon={<Target className="h-5 w-5" />}
                title="还没有进行中的目标"
                description="给未来一个可推进的方向"
                className="flex-1 py-6"
                action={<Button size="sm" variant="secondary" onClick={() => setGoalDialog(null)}>设定目标</Button>}
              />
            )}
          </CardBody>
        </Card>
        </MagicCard>
      </div>
      </BlurFade>

      {/* 持续推进 */}
      <BlurFade style={cardStyle('ongoing')} delay={0.06}>
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">持续推进</h2>
          <p className="mt-0.5 text-[11px] text-muted">只保留正在发生的事 —— 点任意一条即可编辑或删除</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="flex items-center gap-2">
                <Target className="h-4 w-4 text-accent" />
                长期目标
              </CardTitle>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted">{activeGoals.length} 个进行中</span>
                <button
                  onClick={() => setGoalDialog(null)}
                  className="focus-ring rounded-lg p-1 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                  title="新建目标"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </CardHeader>
            <CardBody className="pt-2">
              {focusGoals.length === 0 ? (
                <div className="flex items-center justify-between gap-2 py-4">
                  <p className="text-xs text-muted">还没有进行中的目标。</p>
                  <Button size="sm" variant="secondary" onClick={() => setGoalDialog(null)}>
                    <Plus className="h-3.5 w-3.5" />新建
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-line/10">
                  {focusGoals.slice(0, 3).map((goal) => (
                    <div key={goal.id} className="group flex items-center gap-1 rounded-lg px-1 transition-colors hover:bg-fg/[0.03]">
                      <button
                        onClick={() => setGoalDialog(goal)}
                        className="focus-ring flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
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
                      <div className="flex shrink-0 gap-0.5 opacity-60 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          onClick={() => setGoalDialog(goal)}
                          className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                          title="编辑"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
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
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-muted">{activeProjects.length} 个进行中</span>
                <button
                  onClick={() => setProjectDialog(null)}
                  className="focus-ring rounded-lg p-1 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                  title="新建项目"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </CardHeader>
            <CardBody className="pt-2">
              {activeProjects.length === 0 ? (
                <div className="flex items-center justify-between gap-2 py-4">
                  <p className="text-xs text-muted">还没有进行中的项目。</p>
                  <Button size="sm" variant="secondary" onClick={() => setProjectDialog(null)}>
                    <Plus className="h-3.5 w-3.5" />新建
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-line/10">
                  {activeProjects.slice(0, 3).map((project) => (
                    <div key={project.id} className="group flex items-center gap-1 rounded-lg px-1 transition-colors hover:bg-fg/[0.03]">
                      <button
                        onClick={() => setProjectDialog(project)}
                        className="focus-ring flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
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
                      <div className="flex shrink-0 gap-0.5 opacity-60 transition group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          onClick={() => setProjectDialog(project)}
                          className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                          title="编辑"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardBody>
          </Card>
        </div>
      </section>
      </BlurFade>

      {/* 模块入口 */}
      <BlurFade style={cardStyle('spaces')} delay={0.12}>
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">空间</h2>
          <p className="mt-0.5 text-[11px] text-muted">从总览直接进入正在使用的模块</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {modules.map((module, i) => (
            <button
              key={module.page}
              onClick={() => go(module.page)}
              className={cn(
                'focus-ring group flex min-h-[112px] flex-col justify-between rounded-2xl border border-line/10 bg-card/55 p-3.5 text-left shadow-sm transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-accent/25 hover:bg-card/80',
                // 奇数个模块在 2 列布局下会缺一格，最后一张跨列补齐；
                // 跨列时改成横向排布，避免宽卡里出现大片空白
                i === modules.length - 1 && 'col-span-2 max-sm:min-h-0 max-sm:flex-row max-sm:items-center max-sm:gap-3 sm:col-span-1',
              )}
            >
              <span className={cn('flex h-8 w-8 items-center justify-center rounded-xl', module.tone)}>
                {module.icon}
              </span>
              <span className="mt-3 block max-sm:mt-0">
                <span className="block text-xs font-semibold">{module.label}</span>
                <span className="mt-0.5 block text-[11px] text-fg/75">{module.metric}</span>
                <span className="mt-0.5 block truncate text-[10px] text-muted/70">{module.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </section>
      </BlurFade>

      {taskDialog !== undefined && (
        <TaskDialog task={taskDialog} onClose={() => setTaskDialog(undefined)} />
      )}
      <TaskListDialog open={taskListOpen} onClose={() => setTaskListOpen(false)} />
      {goalDialog !== undefined && (
        <GoalDialog goal={goalDialog} onClose={() => setGoalDialog(undefined)} />
      )}
      {projectDialog !== undefined && (
        <ProjectDialog project={projectDialog} onClose={() => setProjectDialog(undefined)} />
      )}
    </div>
  )
}
