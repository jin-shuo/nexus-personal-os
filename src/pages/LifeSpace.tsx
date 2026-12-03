import { useEffect, useMemo, useState } from 'react'
import {
  Plus, Trash2, Pencil, ChevronLeft, ChevronRight, Calendar as CalendarIcon,
  Target, FolderKanban, ClipboardList, BookOpenCheck, Milestone, Check,
  Flag, GitCommitHorizontal, ArrowRight,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore, type ExecutionTab } from '@/store/app'
import { toast } from '@/store/toast'
import type { Task, TaskPriority, Project, ProjectStatus, Goal, WeeklyReview } from '@/types'
import {
  Card, CardBody, Button, Input, Textarea, Select, Label, Progress, Badge,
  Empty, Tabs, DotBadge, IconButton, PageHeader,
} from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import {
  cn, uid, todayStr, fmtDate, fmtDateShort, daysAgo, addDays, weekStartStr,
  priorityMeta, projectStatusMeta, isOverdue, clamp, lifeEventTypeMeta, catDot,
} from '@/lib/utils'

type Tab = ExecutionTab

export default function LifeSpace() {
  const [tab, setTab] = useState<Tab>('tasks')
  const requestedTab = useAppStore((s) => s.executionTabRequest)
  const requestTab = useAppStore((s) => s.requestExecutionTab)

  useEffect(() => {
    if (!requestedTab) return
    setTab(requestedTab)
    requestTab(null)
  }, [requestedTab, requestTab])

  return (
    <div className="space-y-5">
      <PageHeader
        title="执行台"
        subtitle="任务、目标与项目的完整管理入口 —— 总览负责聚焦，这里负责推进"
      />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'tasks', label: '任务' },
          { key: 'goals', label: '目标' },
          { key: 'projects', label: '项目' },
        ]}
      />
      {tab === 'tasks' && <TasksPanel />}
      {tab === 'goals' && <GoalsPanel />}
      {tab === 'projects' && <ProjectsPanel />}
    </div>
  )
}

/* ---------------- 任务 ---------------- */

type TaskFilter = 'today' | 'all' | 'overdue' | 'done'

function TasksPanel() {
  const tasks = useDataStore((s) => s.tasks)
  const projects = useDataStore((s) => s.projects)
  const updateItem = useDataStore((s) => s.updateItem)
  const [filter, setFilter] = useState<TaskFilter>('today')
  const [editing, setEditing] = useState<Task | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Task | null>(null)

  const today = todayStr()
  const filtered = useMemo(() => {
    let list = [...tasks]
    if (filter === 'today') list = list.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate)))
    else if (filter === 'all') list = list.filter((t) => !t.done)
    else if (filter === 'overdue') list = list.filter((t) => isOverdue(t.dueDate))
    else list = list.filter((t) => t.done)
    return list.sort((a, b) => {
      const order = { high: 0, medium: 1, low: 2 }
      const ad = a.dueDate ?? '9999'
      const bd = b.dueDate ?? '9999'
      return ad.localeCompare(bd) || order[a.priority] - order[b.priority]
    })
  }, [tasks, filter, today])

  const counts = useMemo(() => ({
    today: tasks.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate))).length,
    all: tasks.filter((t) => !t.done).length,
    overdue: tasks.filter((t) => isOverdue(t.dueDate)).length,
    done: tasks.filter((t) => t.done).length,
  }), [tasks, today])

  // 原来每渲染一行任务就 projects.find() 一次（O(n·m)），改为一次建表后 O(1) 查
  const projectTitleById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.title] as const)),
    [projects],
  )
  const projectName = (id?: string) => (id ? projectTitleById.get(id) : undefined)

  const filterTabs = useMemo<{ key: TaskFilter; label: string; count?: number }[]>(() => [
    { key: 'today', label: '今天', count: counts.today },
    { key: 'all', label: '全部', count: counts.all },
    { key: 'overdue', label: '逾期', count: counts.overdue },
    { key: 'done', label: '已完成', count: counts.done },
  ], [counts])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Tabs<TaskFilter> value={filter} onChange={setFilter} tabs={filterTabs} />
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建任务</Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<ClipboardList className="h-5 w-5" />}
            title={filter === 'done' ? '还没有完成的任务' : filter === 'overdue' ? '没有逾期任务，很棒' : filter === 'today' ? '今天没有待办' : '没有待办任务'}
            description="保持轻盈。需要的时候随时捕获"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建任务</Button>}
          />
        </Card>
      ) : (
        <Card>
          <CardBody className="divide-y divide-line/10 p-0 [&>div]:px-5 [&>div]:py-3">
            {filtered.map((t) => (
              <div key={t.id} className="group flex items-center gap-3">
                <button
                  onClick={() => updateItem('tasks', t.id, { done: !t.done })}
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
                    t.done
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'border-line/25 hover:border-accent hover:bg-accent/10 hover:text-accent',
                  )}
                  title={t.done ? '标记为未完成' : '完成'}
                >
                  {t.done && <Check className="h-3 w-3" />}
                </button>
                <span className={cn('h-2 w-2 shrink-0 rounded-full', priorityMeta[t.priority].dot)} title={`优先级：${priorityMeta[t.priority].label}`} />
                <div className="min-w-0 flex-1">
                  <button
                    onClick={() => setEditing(t)}
                    className={cn('focus-ring block max-w-full truncate rounded text-left text-sm transition-colors hover:text-accent', t.done && 'text-muted line-through')}
                  >
                    {t.title}
                  </button>
                  {t.note && <div className="truncate text-[11px] text-muted">{t.note}</div>}
                </div>
                {projectName(t.projectId) && <Badge className="hidden shrink-0 sm:inline-flex">{projectName(t.projectId)}</Badge>}
                {t.dueDate && (
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px]',
                      isOverdue(t.dueDate, t.done) ? 'bg-danger/10 text-danger' : t.dueDate === today ? 'bg-accent/10 text-accent' : 'text-muted',
                    )}
                  >
                    {fmtDateShort(t.dueDate)}
                  </span>
                )}
                <div className="flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <button onClick={() => setEditing(t)} className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg" title="编辑">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button onClick={() => setConfirmDelete(t)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="删除">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      )}

      {(editing || creating) && <TaskDialog task={editing} onClose={() => { setEditing(null); setCreating(false) }} />}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除任务「${confirmDelete?.title}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            useDataStore.getState().removeItem('tasks', confirmDelete.id)
            toast('任务已删除', 'info')
          }
        }}
      />
    </div>
  )
}

export function TaskDialog({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const projects = useDataStore((s) => s.projects)
  const [title, setTitle] = useState(task?.title ?? '')
  const [note, setNote] = useState(task?.note ?? '')
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'medium')
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '')
  const [projectId, setProjectId] = useState(task?.projectId ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    const payload = {
      title: title.trim(), note: note.trim(), priority,
      dueDate: dueDate || undefined, projectId: projectId || undefined,
    }
    if (task) {
      updateItem('tasks', task.id, payload)
      toast('任务已更新')
    } else {
      addItem('tasks', { id: uid(), ...payload, done: false, createdAt: new Date().toISOString() })
      toast('任务已创建')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={task ? '编辑任务' : '新建任务'}
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="要做什么？" autoFocus />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>优先级</Label>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
              <option value="high">高</option>
              <option value="medium">中</option>
              <option value="low">低</option>
            </Select>
          </div>
          <div>
            <Label>截止日期</Label>
            <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>关联项目（可选）</Label>
          <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">不关联</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </Select>
        </div>
        <div>
          <Label>备注</Label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="补充信息（可选）" className="min-h-[72px]" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- 目标 ---------------- */

function GoalsPanel() {
  const goals = useDataStore((s) => s.goals)
  const [creating, setCreating] = useState(false)
  const [detail, setDetail] = useState<Goal | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Goal | null>(null)

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建目标</Button>
      </div>

      {goals.length === 0 ? (
        <Card>
          <Empty
            icon={<Target className="h-5 w-5" />}
            title="还没有长期目标"
            description="以年为单位的方向感，来自此刻写下的第一行"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />设定第一个目标</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {goals.map((g) => (
            <Card key={g.id} hover onClick={() => setDetail(g)} className="group">
              <CardBody>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target className="h-4 w-4 shrink-0 text-accent" />
                    <h3 className="font-semibold group-hover:text-accent">{g.title}</h3>
                  </div>
                  <span className="font-mono text-sm text-muted">{g.progress}%</span>
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">{g.description}</p>
                <Progress value={g.progress} className="mt-3" />
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                  <span>
                    {g.milestones.filter((m) => m.done).length}/{g.milestones.length} 里程碑
                  </span>
                  {g.targetDate && <span className={cn(g.targetDate < todayStr() && g.progress < 100 && 'text-danger')}>目标 {fmtDateShort(g.targetDate)}</span>}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {(creating || detail) && (
        <GoalDialog
          goal={detail}
          mode={detail ? 'detail' : 'create'}
          onClose={() => { setCreating(false); setDetail(null) }}
          onDelete={() => { setConfirmDelete(detail); setDetail(null) }}
        />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除目标「${confirmDelete?.title}」及其里程碑吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            useDataStore.getState().removeItem('goals', confirmDelete.id)
            toast('目标已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function GoalDialog({
  goal, mode, onClose, onDelete,
}: { goal: Goal | null; mode: 'create' | 'detail'; onClose: () => void; onDelete?: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(goal?.title ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '')
  const [milestoneInput, setMilestoneInput] = useState('')
  const [error, setError] = useState('')
  const live = useDataStore((s) => (goal ? s.goals.find((g) => g.id === goal.id) : null)) ?? goal

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    addItem('goals', {
      id: uid(), title: title.trim(), description: description.trim(),
      progress: 0, targetDate: targetDate || undefined, milestones: [], createdAt: new Date().toISOString(),
    })
    toast('目标已创建')
    onClose()
  }

  const setProgress = (v: number) => {
    if (goal) updateItem('goals', goal.id, { progress: v })
  }
  const addMilestone = () => {
    if (!goal || !milestoneInput.trim()) return
    updateItem('goals', goal.id, { milestones: [...goal.milestones, { id: uid(), title: milestoneInput.trim(), done: false }] })
    setMilestoneInput('')
  }
  const toggleMilestone = (mid: string) => {
    if (!goal) return
    updateItem('goals', goal.id, { milestones: goal.milestones.map((m) => (m.id === mid ? { ...m, done: !m.done } : m)) })
  }
  const removeMilestone = (mid: string) => {
    if (!goal) return
    updateItem('goals', goal.id, { milestones: goal.milestones.filter((m) => m.id !== mid) })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'detail' ? live?.title : '新建长期目标'}
      description={mode === 'detail' && live ? live.description : '以月或年为单位的方向'}
      width="max-w-xl"
      footer={
        mode === 'detail' ? (
          <>
            <Button variant="danger" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" />删除</Button>
            <div className="flex-1" />
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>取消</Button>
            <Button onClick={save}>创建</Button>
          </>
        )
      }
    >
      {mode === 'detail' && live ? (
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="font-semibold">进度</span>
              <span className="font-mono text-muted">{live.progress}%</span>
            </div>
            <div className="flex items-center gap-3">
              <input type="range" min={0} max={100} step={5} value={live.progress} onChange={(e) => setProgress(Number(e.target.value))} />
            </div>
            <Progress value={live.progress} className="mt-2" />
          </div>
          {live.targetDate && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Flag className="h-3.5 w-3.5" />
              目标日期：{fmtDate(live.targetDate)}
            </div>
          )}
          <div>
            <div className="mb-2 text-xs font-semibold">里程碑（{live.milestones.filter((m) => m.done).length}/{live.milestones.length}）</div>
            <div className="space-y-1.5">
              {live.milestones.map((m) => (
                <div key={m.id} className="group flex items-center gap-2.5 rounded-xl border border-line/10 px-3 py-2">
                  <button onClick={() => toggleMilestone(m.id)} className="shrink-0 text-accent transition hover:scale-110" title={m.done ? '标记未完成' : '完成'}>
                    <span className={cn(
                      'flex h-5 w-5 items-center justify-center rounded-full border',
                      m.done ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'border-line/25',
                    )}>
                      {m.done && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                  <span className={cn('flex-1 text-xs', m.done && 'text-muted line-through')}>{m.title}</span>
                  <button onClick={() => removeMilestone(m.id)} className="shrink-0 rounded-lg p-1 text-muted/0 transition group-hover:text-muted hover:!text-danger">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {live.milestones.length === 0 && (
                <p className="rounded-xl bg-fg/5 px-3 py-2.5 text-[11px] text-muted">把大目标拆成可勾选的小步骤</p>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Input value={milestoneInput} onChange={(e) => setMilestoneInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addMilestone()} placeholder="添加里程碑，回车确认" />
              <Button variant="secondary" onClick={addMilestone} disabled={!milestoneInput.trim()}>添加</Button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div>
            <Label>标题 *</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="例如：两年内形成自己的知识体系" autoFocus />
          </div>
          <div>
            <Label>描述</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="这个目标为什么重要？" className="min-h-[72px]" />
          </div>
          <div>
            <Label>目标日期（可选）</Label>
            <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
          <p className="text-[11px] text-muted">创建后可在详情中添加里程碑并调整进度</p>
        </div>
      )}
    </Dialog>
  )
}

/* ---------------- 项目看板 ---------------- */

const STATUS_ORDER: ProjectStatus[] = ['planning', 'active', 'done']

function ProjectsPanel() {
  const projects = useDataStore((s) => s.projects)
  const updateItem = useDataStore((s) => s.updateItem)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Project | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Project | null>(null)

  // 原来在 STATUS_ORDER.map 里每次渲染都对 projects 做 3 次 filter+sort
  const columns = useMemo(
    () => STATUS_ORDER.map((status) => ({
      status,
      list: projects
        .filter((p) => p.status === status)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    })),
    [projects],
  )

  const move = (p: Project, dir: 1 | -1) => {
    const idx = STATUS_ORDER.indexOf(p.status)
    const next = clamp(idx + dir, 0, STATUS_ORDER.length - 1)
    if (next !== idx) {
      updateItem('projects', p.id, { status: STATUS_ORDER[next], updatedAt: new Date().toISOString() })
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建项目</Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {columns.map(({ status, list }) => (
          <div key={status} className="min-w-0">
              <div className="mb-2.5 flex items-center gap-2 px-1">
                <span className={cn('h-2 w-2 rounded-full', status === 'active' ? 'bg-emerald-500' : status === 'planning' ? 'bg-sky-500' : 'bg-zinc-400')} />
                <span className="text-xs font-semibold">{projectStatusMeta[status].label}</span>
                <span className="text-[10px] text-muted">{list.length}</span>
              </div>
              <div className="space-y-3">
                {list.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-line/20 px-4 py-8 text-center text-[11px] text-muted/70">
                    {status === 'planning' ? '想法开始的地方' : '暂无项目'}
                  </div>
                ) : (
                  list.map((p) => (
                    <Card key={p.id} hover onClick={() => setEditing(p)} className="group">
                      <CardBody className="py-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold leading-5 group-hover:text-accent">{p.title}</h3>
                          <div className="flex shrink-0 items-center gap-0.5">
                            <IconButton
                              className="h-7 w-7"
                              title="移到上一阶段"
                              disabled={status === 'planning'}
                              onClick={(e) => { e.stopPropagation(); move(p, -1) }}
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </IconButton>
                            <IconButton
                              className="h-7 w-7"
                              title="移到下一阶段"
                              disabled={status === 'done'}
                              onClick={(e) => { e.stopPropagation(); move(p, 1) }}
                            >
                              <ChevronRight className="h-4 w-4" />
                            </IconButton>
                          </div>
                        </div>
                        {p.description && <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted">{p.description}</p>}
                        <Progress value={p.progress} className="mt-2.5" />
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted/70">
                          <span className="font-mono">{p.progress}%</span>
                          <span>更新于 {fmtDateShort(p.updatedAt.slice(0, 10))}</span>
                        </div>
                      </CardBody>
                    </Card>
                  ))
                )}
              </div>
            </div>
        ))}
      </div>

      {(creating || editing) && <ProjectDialog project={editing} onClose={() => { setCreating(false); setEditing(null) }} />}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除项目「${confirmDelete?.title}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            useDataStore.getState().removeItem('projects', confirmDelete.id)
            toast('项目已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function ProjectDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(project?.title ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'planning')
  const [progress, setProgress] = useState(project?.progress ?? 0)
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    const now = new Date().toISOString()
    if (project) {
      updateItem('projects', project.id, { title: title.trim(), description: description.trim(), status, progress, updatedAt: now })
      toast('项目已更新')
    } else {
      addItem('projects', { id: uid(), title: title.trim(), description: description.trim(), status, progress, createdAt: now, updatedAt: now })
      toast('项目已创建')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={project ? '编辑项目' : '新建项目'}
      footer={
        <>
          {project && (
            <Button variant="danger" onClick={() => {
              useDataStore.getState().removeItem('projects', project.id)
              toast('项目已删除', 'info')
              onClose()
            }}>
              <Trash2 className="h-3.5 w-3.5" />删除
            </Button>
          )}
          <div className="flex-1" />
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button onClick={save}>保存</Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="项目名称" autoFocus />
        </div>
        <div>
          <Label>描述</Label>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="这个项目要完成什么？" className="min-h-[72px]" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>状态</Label>
            <Select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
              <option value="planning">规划中</option>
              <option value="active">进行中</option>
              <option value="done">已完成</option>
            </Select>
          </div>
          <div>
            <Label>进度：{progress}%</Label>
            <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="mt-3.5" />
          </div>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- 日历 ---------------- */

const WEEK_HEADERS = ['一', '二', '三', '四', '五', '六', '日']

function CalendarPanel() {
  const tasks = useDataStore((s) => s.tasks)
  const events = useDataStore((s) => s.lifeEvents)
  const journals = useDataStore((s) => s.journals)
  const records = useDataStore((s) => s.learningRecords)

  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [selected, setSelected] = useState(todayStr())

  const byDate = useMemo(() => {
    const map = new Map<string, { tasks: typeof tasks; events: typeof events; journals: typeof journals; minutes: number }>()
    const get = (d: string) => {
      if (!map.has(d)) map.set(d, { tasks: [], events: [], journals: [], minutes: 0 })
      return map.get(d)!
    }
    for (const t of tasks) if (t.dueDate) get(t.dueDate).tasks.push(t)
    for (const e of events) get(e.date).events.push(e)
    for (const j of journals) get(j.date).journals.push(j)
    for (const r of records) get(r.date).minutes += r.minutes
    return map
  }, [tasks, events, journals, records])

  // 月份网格（周一起始）
  const grid = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1)
    const startOffset = (first.getDay() === 0 ? 7 : first.getDay()) - 1
    const start = new Date(first)
    start.setDate(start.getDate() - startOffset)
    const cells: { date: string; inMonth: boolean }[] = []
    for (let i = 0; i < 42; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      cells.push({
        date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
        inMonth: d.getMonth() === cursor.m,
      })
    }
    return cells
  }, [cursor])

  const today = todayStr()
  const monthTitle = `${cursor.y} 年 ${cursor.m + 1} 月`
  const selectedData = byDate.get(selected)

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
      <Card>
        <CardBody>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CalendarIcon className="h-4 w-4 text-accent" />
              {monthTitle}
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost" size="sm"
                onClick={() => setCursor((c) => (c.m === 0 ? { y: c.y - 1, m: 11 } : { y: c.y, m: c.m - 1 }))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost" size="sm"
                onClick={() => {
                  const d = new Date()
                  setCursor({ y: d.getFullYear(), m: d.getMonth() })
                  setSelected(today)
                }}
              >
                今天
              </Button>
              <Button
                variant="ghost" size="sm"
                onClick={() => setCursor((c) => (c.m === 11 ? { y: c.y + 1, m: 0 } : { y: c.y, m: c.m + 1 }))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center">
            {WEEK_HEADERS.map((w) => (
              <div key={w} className="border border-transparent py-1 text-[10px] font-medium text-muted">{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {grid.map((cell) => {
              const data = byDate.get(cell.date)
              const hasTask = (data?.tasks.length ?? 0) > 0
              const hasEvent = (data?.events.length ?? 0) > 0
              const hasJournal = (data?.journals.length ?? 0) > 0
              const learned = (data?.minutes ?? 0) > 0
              const isToday = cell.date === today
              const isSelected = cell.date === selected
              return (
                <button
                  key={cell.date}
                  onClick={() => setSelected(cell.date)}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 rounded-xl border text-xs transition',
                    isSelected ? 'border-accent/50 bg-accent/10' : 'border-transparent hover:bg-fg/5',
                    !cell.inMonth && 'opacity-30',
                    !isSelected && isToday && 'border-accent/40',
                  )}
                >
                  <span className={cn(isToday && 'flex h-5 w-5 items-center justify-center rounded-full bg-accent font-semibold text-white')}>
                    {Number(cell.date.slice(-2))}
                  </span>
                  <span className="flex items-center gap-1">
                    {hasTask && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                    {hasEvent && <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />}
                    {hasJournal && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />}
                    {learned && <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-[10px] text-muted">
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-accent" />任务</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-violet-500" />事件</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />日记</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />学习</span>
          </div>
        </CardBody>
      </Card>

      {/* 当日详情 */}
      <Card className="h-fit">
        <CardBody>
          <div className="mb-3 text-sm font-semibold">{fmtDate(selected)}</div>
          {!selectedData || (selectedData.tasks.length === 0 && selectedData.events.length === 0 && selectedData.journals.length === 0 && selectedData.minutes === 0) ? (
            <p className="py-6 text-center text-xs text-muted">这一天没有记录</p>
          ) : (
            <div className="space-y-2.5">
              {selectedData.minutes > 0 && (
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  学习 {selectedData.minutes} 分钟
                </div>
              )}
              {selectedData.tasks.map((t) => (
                <div key={t.id} className="flex items-center gap-2.5 text-xs">
                  <span className={cn('h-2 w-2 shrink-0 rounded-full bg-accent')} />
                  <span className={cn('min-w-0 flex-1 truncate', t.done && 'text-muted line-through')}>{t.title}</span>
                  {isOverdue(t.dueDate, t.done) && <span className="shrink-0 text-[10px] text-danger">逾期</span>}
                </div>
              ))}
              {selectedData.events.map((e) => (
                <div key={e.id} className="flex items-center gap-2.5 text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                  <span className="min-w-0 flex-1 truncate">{e.title}</span>
                </div>
              ))}
              {selectedData.journals.map((j) => (
                <div key={j.id} className="flex items-center gap-2.5 text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                  <span className="min-w-0 flex-1 truncate">日记：{j.title}</span>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  )
}

/* ---------------- 周复盘 ---------------- */

function ReviewPanel() {
  const reviews = useDataStore((s) => s.weeklyReviews)
  const updateItem = useDataStore((s) => s.updateItem)
  const addItem = useDataStore((s) => s.addItem)
  const tasks = useDataStore((s) => s.tasks)
  const records = useDataStore((s) => s.learningRecords)

  const currentWeek = weekStartStr()
  const existing = reviews.find((r) => r.weekStart === currentWeek)
  const [highlights, setHighlights] = useState(existing?.highlights ?? '')
  const [reflections, setReflections] = useState(existing?.reflections ?? '')
  const [nextWeek, setNextWeek] = useState(existing?.nextWeek ?? '')

  const weekEnd = addDays(currentWeek, 6)
  const inWeek = (d: string) => d >= currentWeek && d <= weekEnd
  const doneTasks = tasks.filter((t) => t.done && inWeek(t.createdAt)).length
  const weekMinutes = records.filter((r) => inWeek(r.date)).reduce((s, r) => s + r.minutes, 0)

  const save = () => {
    if (existing) {
      updateItem('weeklyReviews', existing.id, { highlights, reflections, nextWeek })
      toast('周复盘已更新')
    } else {
      addItem('weeklyReviews', { id: uid(), weekStart: currentWeek, highlights, reflections, nextWeek })
      toast('周复盘已保存')
    }
  }

  const past = [...reviews]
    .filter((r) => r.weekStart !== currentWeek)
    .sort((a, b) => b.weekStart.localeCompare(a.weekStart))

  return (
    <div className="space-y-5">
      <Card>
        <CardBody className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <BookOpenCheck className="h-4 w-4 text-accent" />
              本周复盘 · {currentWeek} ~ {weekEnd}
            </div>
            <div className="flex gap-3 text-[11px] text-muted">
              <span>完成 {doneTasks} 个任务</span>
              <span>学习 {weekMinutes} 分钟</span>
            </div>
          </div>
          <div>
            <Label>三个亮点</Label>
            <Textarea value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder="这周做得好的三件事" />
          </div>
          <div>
            <Label>反思</Label>
            <Textarea value={reflections} onChange={(e) => setReflections(e.target.value)} placeholder="哪里可以做得更好？" />
          </div>
          <div>
            <Label>下周聚焦</Label>
            <Textarea value={nextWeek} onChange={(e) => setNextWeek(e.target.value)} placeholder="下周最重要的一件事" />
          </div>
          <div className="flex justify-end">
            <Button onClick={save}>{existing ? '更新复盘' : '保存复盘'}</Button>
          </div>
        </CardBody>
      </Card>

      {past.length > 0 && (
        <div className="space-y-4">
          <div className="text-xs font-semibold text-muted">历史复盘</div>
          {past.map((r) => (
            <Card key={r.id}>
              <CardBody>
                <div className="text-xs font-semibold text-accent">{r.weekStart} ~ {addDays(r.weekStart, 6)}</div>
                <ReviewField label="亮点" text={r.highlights} />
                <ReviewField label="反思" text={r.reflections} />
                <ReviewField label="下周" text={r.nextWeek} />
              </CardBody>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function ReviewField({ label, text }: { label: string; text: string }) {
  if (!text) return null
  return (
    <div className="mt-2 flex gap-2.5 text-xs leading-6">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="text-fg/80">{text}</span>
    </div>
  )
}

/* ---------------- 人生时间线 ---------------- */

function TimelinePanel() {
  const lifeEvents = useDataStore((s) => s.lifeEvents)
  const goals = useDataStore((s) => s.goals)

  const items = useMemo(() => {
    const list: { date: string; title: string; sub: string; kind: 'event' | 'goal' }[] = []
    for (const e of lifeEvents) {
      list.push({ date: e.date, title: e.title, sub: lifeEventTypeMeta[e.type].label, kind: 'event' })
    }
    for (const g of goals) {
      for (const m of g.milestones.filter((x) => x.done)) {
        list.push({ date: g.createdAt.slice(0, 10), title: m.title, sub: `目标：${g.title}`, kind: 'goal' })
      }
    }
    return list.sort((a, b) => b.date.localeCompare(a.date))
  }, [lifeEvents, goals])

  const byYear = useMemo(() => {
    const map = new Map<string, typeof items>()
    for (const it of items) {
      const y = it.date.slice(0, 4)
      if (!map.has(y)) map.set(y, [])
      map.get(y)!.push(it)
    }
    return [...map.entries()]
  }, [items])

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted">
        汇总人生事件与已完成的目标里程碑 · 详细编辑在
        <span className="mx-1 text-accent">Self Space · 时间线</span>
      </p>
      {items.length === 0 ? (
        <Card>
          <Empty icon={<Milestone className="h-5 w-5" />} title="时间线还是空的" description="去 Self Space 添加人生事件，或为目标完成里程碑" />
        </Card>
      ) : (
        <div className="space-y-6">
          {byYear.map(([year, list]) => (
            <div key={year} className="relative pl-14">
              <div className="absolute left-0 top-1 flex h-10 w-10 items-center justify-center rounded-xl bg-fg/5 font-mono text-xs font-semibold text-muted">
                {year}
              </div>
              <div className="absolute bottom-1 left-[47px] top-12 w-px bg-line/20" />
              <div className="space-y-3">
                {list.map((it, i) => (
                  <div key={`${it.title}-${i}`} className="relative">
                    <span className={cn(
                      'absolute -left-[9px] top-2 h-4 w-4 rounded-full border-2 border-bg',
                      it.kind === 'goal' ? 'bg-emerald-400/60' : 'bg-accent/25',
                    )} />
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[10px] text-muted">{it.date}</span>
                      <span className="text-sm font-medium">{it.title}</span>
                      <Badge>{it.sub}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
