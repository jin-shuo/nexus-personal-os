import { useMemo, useState } from 'react'
import { Check, ClipboardList, Pencil, Plus, Trash2 } from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { Task } from '@/types'
import { Badge, Button, Empty, Tabs } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { TaskDialog } from './TaskDialog'
import { cn, fmtDateShort, isOverdue, priorityMeta, todayStr } from '@/lib/utils'

type TaskFilter = 'today' | 'all' | 'overdue' | 'done'

const ORDER = { high: 0, medium: 1, low: 2 } as const

/**
 * 全部任务（原执行台的任务页）。
 * 执行台整页下线后，这里承接「查看全部 / 已完成 / 逾期」以及增删改，
 * 总览卡片只保留今天的几条，避免两个页面各写一套任务逻辑。
 */
export function TaskListDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const tasks = useDataStore((s) => s.tasks)
  const projects = useDataStore((s) => s.projects)
  const updateItem = useDataStore((s) => s.updateItem)
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [editing, setEditing] = useState<Task | null>(null)
  const [creating, setCreating] = useState(false)

  const today = todayStr()

  const filtered = useMemo(() => {
    let list = [...tasks]
    if (filter === 'today') list = list.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate)))
    else if (filter === 'all') list = list.filter((t) => !t.done)
    else if (filter === 'overdue') list = list.filter((t) => isOverdue(t.dueDate))
    else list = list.filter((t) => t.done)
    return list.sort((a, b) => {
      const ad = a.dueDate ?? '9999'
      const bd = b.dueDate ?? '9999'
      return ad.localeCompare(bd) || ORDER[a.priority] - ORDER[b.priority]
    })
  }, [tasks, filter, today])

  const counts = useMemo(() => ({
    today: tasks.filter((t) => !t.done && (t.dueDate === today || isOverdue(t.dueDate))).length,
    all: tasks.filter((t) => !t.done).length,
    overdue: tasks.filter((t) => isOverdue(t.dueDate)).length,
    done: tasks.filter((t) => t.done).length,
  }), [tasks, today])

  const projectTitleById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.title] as const)),
    [projects],
  )

  const toggleDone = (t: Task) => {
    updateItem('tasks', t.id, { done: !t.done })
    if (!t.done) {
      toast(`已完成：${t.title}`, 'success', {
        label: '撤销',
        onClick: () => updateItem('tasks', t.id, { done: false }),
      })
    }
  }

  const remove = (t: Task) => {
    useDataStore.getState().removeItem('tasks', t.id)
    toast(`已删除：${t.title}`, 'info', {
      label: '撤销',
      onClick: () => useDataStore.getState().addItem('tasks', t),
    })
  }

  return (
    <>
      <Dialog open={open} onClose={onClose} title="全部任务" width="max-w-2xl">
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <Tabs<TaskFilter>
              value={filter}
              onChange={setFilter}
              tabs={[
                { key: 'all', label: '未完成', count: counts.all },
                { key: 'today', label: '今天', count: counts.today },
                { key: 'overdue', label: '逾期', count: counts.overdue },
                { key: 'done', label: '已完成', count: counts.done },
              ]}
            />
            <div className="ml-auto">
              <Button size="sm" onClick={() => setCreating(true)}>
                <Plus className="h-3.5 w-3.5" />
                新建
              </Button>
            </div>
          </div>

          {filtered.length === 0 ? (
            <Empty
              icon={<ClipboardList className="h-5 w-5" />}
              title={
                filter === 'done' ? '还没有完成的任务'
                  : filter === 'overdue' ? '没有逾期任务'
                    : filter === 'today' ? '今天没有待办' : '没有待办任务'
              }
              description="保持轻盈，需要的时候随时捕获"
              className="py-10"
              action={<Button size="sm" variant="secondary" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" />新建任务</Button>}
            />
          ) : (
            <div className="max-h-[52vh] divide-y divide-line/10 overflow-y-auto">
              {filtered.map((t) => (
                <div key={t.id} className="group flex items-center gap-2.5 py-2.5">
                  <button
                    onClick={() => toggleDone(t)}
                    className={cn(
                      'focus-ring flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
                      t.done
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'border-line/25 text-transparent hover:border-accent hover:bg-accent/10 hover:text-accent',
                    )}
                    title={t.done ? '标记为未完成' : '完成'}
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <span className={cn('h-2 w-2 shrink-0 rounded-full', priorityMeta[t.priority].dot)} title={`优先级：${priorityMeta[t.priority].label}`} />
                  <button
                    onClick={() => setEditing(t)}
                    className={cn(
                      'focus-ring min-w-0 flex-1 truncate rounded text-left text-sm transition-colors hover:text-accent',
                      t.done && 'text-muted line-through',
                    )}
                  >
                    {t.title}
                  </button>
                  {t.projectId && projectTitleById.get(t.projectId) && (
                    <Badge className="hidden shrink-0 sm:inline-flex">{projectTitleById.get(t.projectId)}</Badge>
                  )}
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
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      onClick={() => setEditing(t)}
                      className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                      title="编辑"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <Popconfirm message={`确定删除任务「${t.title}」吗？`} onConfirm={() => remove(t)}>
                      <button
                        className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                        title="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </Popconfirm>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-[10px] text-muted/65">删除会先弹确认，删掉后提示条上还能撤销；勾选完成同理。</p>
        </div>
      </Dialog>

      {(editing || creating) && (
        <TaskDialog task={editing} onClose={() => { setEditing(null); setCreating(false) }} />
      )}
    </>
  )
}
