import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Lightbulb, ClipboardList, NotebookPen } from 'lucide-react'
import { useAppStore } from '@/store/app'
import { useDataStore } from '@/store/data'
import { useToastStore, toast } from '@/store/toast'
import { Dialog } from '@/components/ui/dialog'
import { Button, Input, Textarea, Select, Label } from '@/components/ui/primitives'
import { uid, todayStr, thoughtCategories } from '@/lib/utils'

type QuickType = 'thought' | 'task' | 'journal'

const TYPE_TABS: { key: QuickType; label: string; icon: React.ReactNode }[] = [
  { key: 'thought', label: '思想', icon: <Lightbulb className="h-3.5 w-3.5" /> },
  { key: 'task', label: '任务', icon: <ClipboardList className="h-3.5 w-3.5" /> },
  { key: 'journal', label: '日记', icon: <NotebookPen className="h-3.5 w-3.5" /> },
]

export function QuickCreate() {
  const open = useAppStore((s) => s.quickOpen)
  const setOpen = useAppStore((s) => s.setQuickOpen)
  const setPage = useAppStore((s) => s.setPage)
  const addItem = useDataStore((s) => s.addItem)
  const [type, setType] = useState<QuickType>('thought')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium')
  const [dueToday, setDueToday] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open) {
      setTitle('')
      setContent('')
      setPriority('medium')
      setDueToday(true)
      setError('')
      setType('thought')
    }
  }, [open])

  const submit = () => {
    if (!title.trim()) {
      setError('请填写标题')
      return
    }
    const now = new Date().toISOString()
    if (type === 'thought') {
      addItem('thoughts', {
        id: uid(),
        title: title.trim(),
        content: content.trim() || title.trim(),
        category: 'Personal Thoughts',
        tags: [],
        favorite: false,
        createdAt: now,
        updatedAt: now,
        revisions: [],
      })
      toast('已记录到思想空间')
      setPage('mind')
    } else if (type === 'task') {
      addItem('tasks', {
        id: uid(),
        title: title.trim(),
        note: content.trim(),
        priority,
        dueDate: dueToday ? todayStr() : undefined,
        done: false,
        createdAt: now,
      })
      toast('任务已添加')
      // 生活空间已下线，任务改到总览页查看
      setPage('overview')
    } else {
      addItem('journals', {
        id: uid(),
        title: title.trim(),
        content: content.trim(),
        date: todayStr(),
        createdAt: now,
      })
      toast('日记已保存')
      setPage('self')
    }
    setOpen(false)
  }

  return createPortal(
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="快速创建"
      description="记录一个念头，或是安排一件事"
      footer={
        <>
          <Button variant="secondary" onClick={() => setOpen(false)}>取消</Button>
          <Button onClick={submit}>创建 <span className="ml-1 text-[10px] opacity-70">⏎</span></Button>
        </>
      }
    >
      <div className="mb-4 inline-flex gap-1 rounded-xl bg-fg/5 p-1">
        {TYPE_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => { setType(t.key); setError('') }}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              type === t.key ? 'bg-card text-fg shadow-sm' : 'text-muted hover:text-fg'
            }`}
          >
            {t.icon}{t.label}
          </button>
        ))}
      </div>

      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input
            autoFocus
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && type !== 'journal' && submit()}
            placeholder={type === 'thought' ? '一句话概括这个想法…' : type === 'task' ? '要做什么？' : '今天的关键词…'}
          />
        </div>
        {type === 'task' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>优先级</Label>
              <Select value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)}>
                <option value="high">高</option>
                <option value="medium">中</option>
                <option value="low">低</option>
              </Select>
            </div>
            <div>
              <Label>截止日期</Label>
              <label className="focus-ring flex h-[42px] cursor-pointer items-center gap-2.5 rounded-xl border border-line/15 bg-card/60 px-3.5 text-sm text-fg/80">
                <input
                  type="checkbox"
                  checked={dueToday}
                  onChange={(e) => setDueToday(e.target.checked)}
                  className="h-4 w-4 accent-[rgb(var(--accent))]"
                />
                今天到期
              </label>
            </div>
          </div>
        )}
        <div>
          <Label>{type === 'task' ? '备注' : '内容'}</Label>
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={type === 'thought' ? '展开写（支持 Markdown）…' : type === 'journal' ? '今天发生了什么、感受如何…' : '可选'}
            className="min-h-[88px]"
          />
        </div>
        {type === 'thought' && (
          <p className="text-[11px] text-muted">保存后可在「思想空间」中调整分类与标签（默认：{thoughtCategories[4]}）</p>
        )}
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>,
    document.body,
  )
}

/* ---------------- Toast 渲染 ---------------- */

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  return createPortal(
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`card-surface pointer-events-auto flex items-center gap-2.5 rounded-full bg-card/95 px-4 py-2.5 text-sm shadow-lg ${
            t.type === 'error' ? 'text-danger' : t.type === 'info' ? 'text-fg' : 'text-fg'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${t.type === 'error' ? 'bg-danger' : 'bg-emerald-500'}`} />
          {t.message}
        </div>
      ))}
    </div>,
    document.body,
  )
}
