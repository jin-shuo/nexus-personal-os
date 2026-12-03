import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { createPortal } from 'react-dom'
import {
  NotebookPen,
  Bot, Sparkles, FlaskConical, Search, CornerDownLeft, Cpu, Video,
  ClipboardList, Target, FolderKanban,
} from 'lucide-react'
import { useAppStore, type ExecutionTab, type Page } from '@/store/app'
import { useDataStore } from '@/store/data'
import { excerpt, fmtDateShort, relativeTime } from '@/lib/utils'
import { douyinDays } from '@/lib/douyin'
import { gxgPages } from '@/lib/gxg'
import { Dialog } from '@/components/ui/dialog'

interface SearchEntry {
  id: string
  type: string
  icon: React.ReactNode
  title: string
  sub: string
  page: Page
  executionTab?: ExecutionTab
  updatedAt: string
}

function buildIndex(): SearchEntry[] {
  const d = useDataStore.getState()
  const entries: SearchEntry[] = []
  for (const j of d.journals) {
    entries.push({
      id: `journal-${j.id}`, type: '日记', icon: <NotebookPen className="h-4 w-4" />,
      title: j.title, sub: excerpt(j.content, 60), page: 'self', updatedAt: j.createdAt,
    })
  }
  // 执行台：任务、目标、项目重新进入搜索索引
  for (const t of d.tasks) {
    if (t.done) continue
    entries.push({
      id: `task-${t.id}`, type: '任务', icon: <ClipboardList className="h-4 w-4" />,
      title: t.title, sub: [t.dueDate ? `截止 ${t.dueDate}` : '未排期', t.note].filter(Boolean).join(' · '),
      page: 'execution', executionTab: 'tasks', updatedAt: t.createdAt,
    })
  }
  for (const g of d.goals) {
    if (g.progress >= 100) continue
    entries.push({
      id: `goal-${g.id}`, type: '目标', icon: <Target className="h-4 w-4" />,
      title: g.title, sub: `${g.progress}% · ${g.description || '长期目标'}`,
      page: 'execution', executionTab: 'goals', updatedAt: g.createdAt,
    })
  }
  for (const p of d.projects) {
    entries.push({
      id: `project-${p.id}`, type: '项目', icon: <FolderKanban className="h-4 w-4" />,
      title: p.title, sub: `${p.progress}% · ${p.description || '项目'}`,
      page: 'execution', executionTab: 'projects', updatedAt: p.updatedAt,
    })
  }
  for (const p of d.prompts) {
    entries.push({
      id: `prompt-${p.id}`, type: 'Prompt', icon: <Sparkles className="h-4 w-4" />,
      title: p.title, sub: p.tags.join(' · '), page: 'ai', updatedAt: p.updatedAt,
    })
  }
  for (const e of d.experiments) {
    entries.push({
      id: `exp-${e.id}`, type: '实验', icon: <FlaskConical className="h-4 w-4" />,
      title: e.title, sub: e.model, page: 'ai', updatedAt: e.date,
    })
  }
  // AI 履历：搜「端砚」「errno」这类关键词能直接命中
  for (const m of d.aiModels) {
    entries.push({
      id: `aimodel-${m.id}`, type: 'AI 履历', icon: <Cpu className="h-4 w-4" />,
      title: m.name, sub: excerpt(m.description, 60), page: 'ai', updatedAt: m.updatedAt,
    })
  }
  // 工作流没有时间戳，用空串让它排在时间条目之后
  for (const a of d.agents) {
    entries.push({
      id: `agent-${a.id}`, type: '工作流', icon: <Bot className="h-4 w-4" />,
      title: a.name, sub: a.useCase || `${a.steps.length} 步`, page: 'ai', updatedAt: '',
    })
  }
  // 抖音每日汇总：搜日期或评级可直接跳到时间线总览
  for (const day of douyinDays) {
    entries.push({
      id: `douyin-${day.date}`, type: '抖音账本', icon: <Video className="h-4 w-4" />,
      title: `${day.date} · ${day.grade}`, sub: `${day.totalItems} 条 / ${day.totalMinutes} 分钟 / ${day.score} 分`,
      page: 'douyin', updatedAt: day.date,
    })
  }
  // 玄学知识库 7 个子页：总览 / 手相 / 面相 / 四柱 / 星盘 / 紫微 / 合参
  for (const p of gxgPages) {
    entries.push({
      id: `gxg-${p.key}`, type: '玄学知识库', icon: <Sparkles className="h-4 w-4" />,
      title: p.h1, sub: p.sections.map((s) => s.title).filter(Boolean).slice(0, 3).join(' · '),
      page: 'gxg', updatedAt: '',
    })
  }
  return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

// 稳定的空数组引用：results 频繁重算，返回新 [] 会让下游 memo 失效
const EMPTY_RESULTS: SearchEntry[] = []

export function GlobalSearch() {
  const open = useAppStore((s) => s.searchOpen)
  const setOpen = useAppStore((s) => s.setSearchOpen)
  const setPage = useAppStore((s) => s.setPage)
  const requestExecutionTab = useAppStore((s) => s.requestExecutionTab)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)

  // 订阅各集合的**引用**而不只是长度之和。
  // 原实现用 thoughts.length + tasks.length + journals.length 作为版本号，
  // 导致“改课程名 / 改项目进度 / 改目标 / 改时间线”都不会刷新索引（真实 bug）。
  // 执行台恢复后，tasks/projects/goals 也重新进入索引。
  const thoughts = useDataStore((s) => s.thoughts)
  const journals = useDataStore((s) => s.journals)
  const courses = useDataStore((s) => s.courses)
  const tasks = useDataStore((s) => s.tasks)
  const goals = useDataStore((s) => s.goals)
  const projects = useDataStore((s) => s.projects)
  const prompts = useDataStore((s) => s.prompts)
  const experiments = useDataStore((s) => s.experiments)
  const aiModels = useDataStore((s) => s.aiModels)
  const agents = useDataStore((s) => s.agents)

  const index = useMemo(
    () => buildIndex(),
    // buildIndex 内部从 getState() 取最新数据，这些引用仅作为“数据已变”的信号
    [thoughts, journals, courses, tasks, goals, projects, prompts, experiments, aiModels, agents],
  )

  // 用 deferred 值查询：输入框保持即时响应，重活降低优先级
  const deferredQuery = useDeferredValue(query)

  const results = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    if (!q) return EMPTY_RESULTS
    const out: SearchEntry[] = []
    // 索引已在 buildIndex 中按时间倒序排好，这里不再全量 sort
    for (const e of index) {
      if (e.title.toLowerCase().includes(q) || e.sub.toLowerCase().includes(q)) {
        out.push(e)
        if (out.length === 12) break // 取够 12 条就停，不做无意义全量扫描
      }
    }
    return out
  }, [deferredQuery, index])

  useEffect(() => {
    if (open) setQuery('')
  }, [open])

  const go = (entry: SearchEntry) => {
    if (entry.executionTab) requestExecutionTab(entry.executionTab)
    setPage(entry.page)
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[activeIdx]) {
      go(results[activeIdx])
    }
  }

  return createPortal(
    <Dialog open={open} onClose={() => setOpen(false)} width="max-w-xl" scroll={false} glass>
      <div className="-my-4 -mx-5">
        <div className="flex items-center gap-3 border-b border-line/10 px-5 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIdx(0) // 原来靠 useEffect([query]) 重置，等于每次按键多一次渲染
            }}
            onKeyDown={onKeyDown}
            placeholder="搜索任务、目标、日记、Prompt、玄学知识库…"
            className="flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-muted/70"
          />
          {/* 触屏设备没有 Esc 键，移动端隐藏这个提示，把宽度让给输入框 */}
          <kbd className="hidden shrink-0 rounded-md border border-line/15 bg-fg/5 px-1.5 py-0.5 font-mono text-[10px] text-muted sm:block">Esc</kbd>
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {query.trim() === '' ? (
            <div className="px-4 py-8 text-center text-xs text-muted">
              输入关键词，搜索 NEXUS 中的所有内容
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {['任务', '目标', '日记', 'Prompt', '玄学知识库'].map((t) => (
                  <span key={t} className="rounded-full bg-fg/5 px-2 py-0.5">{t}</span>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-muted">
              没有找到与「{query}」相关的内容
            </div>
          ) : (
            <AnimatePresence initial={false}>
              {results.map((r, i) => (
                <motion.button
                  key={r.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    i === activeIdx ? 'bg-accent/10' : 'hover:bg-fg/5'
                  }`}
                  onMouseEnter={() => setActiveIdx(i)}
                  onClick={() => go(r)}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    i === activeIdx ? 'bg-accent/15 text-accent' : 'bg-fg/5 text-muted'
                  }`}>
                    {r.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{r.title}</span>
                    <span className="block truncate text-[11px] text-muted">{r.sub}</span>
                  </span>
                  <span className="shrink-0 text-[10px] text-muted/70">
                    {r.type} · {relativeTime(r.updatedAt)}
                  </span>
                  {i === activeIdx && <CornerDownLeft className="h-3.5 w-3.5 shrink-0 text-accent" />}
                </motion.button>
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>
    </Dialog>,
    document.body,
  )
}
