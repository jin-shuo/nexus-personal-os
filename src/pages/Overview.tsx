import { useEffect, useMemo, useState } from 'react'
import {
  ClipboardList, Check, ChevronRight, Target,
  FolderKanban, Bot, Plus, Clock as ClockIcon,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore } from '@/store/app'
import { toast } from '@/store/toast'
import {
  Card, CardBody, CardHeader, CardTitle, Button, Input, Progress,
  IconButton, Empty,
} from '@/components/ui/primitives'
import {
  cn, todayStr, priorityMeta, projectStatusMeta, uid,
} from '@/lib/utils'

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
  const quickSubmit = () => {
    const text = quickText.trim()
    if (!text) return
    addItem('tasks', {
      id: uid(), title: text, note: '', priority: 'medium', dueDate: today, done: false,
      createdAt: new Date().toISOString(),
    })
    toast('任务已添加')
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
            <div className="relative min-w-[180px] flex-1 sm:w-72 sm:flex-none">
              <Input
                value={quickText}
                onChange={(e) => setQuickText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && quickSubmit()}
                placeholder="添加今日任务，回车保存…"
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

    </div>
  )
}
