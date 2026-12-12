import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAppStore } from '@/store/app'
import { useDataStore } from '@/store/data'
import { useToastStore, toast } from '@/store/toast'
import { Dialog } from '@/components/ui/dialog'
import { Button, Input, Textarea, Select, Label } from '@/components/ui/primitives'
import { uid, todayStr } from '@/lib/utils'

/**
 * 快速创建。
 *
 * 2026-12-03：日记随「自我空间」一起下线（日记只保留在记忆文档与 Obsidian），
 * 这里只剩任务。顶部按钮因此改叫「新建任务」，不再需要类型切换。
 */
export function QuickCreate() {
  const open = useAppStore((s) => s.quickOpen)
  const setOpen = useAppStore((s) => s.setQuickOpen)
  const setPage = useAppStore((s) => s.setPage)
  const addItem = useDataStore((s) => s.addItem)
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
    }
  }, [open])

  const submit = () => {
    if (!title.trim()) {
      setError('请填写标题')
      return
    }
    addItem('tasks', {
      id: uid(),
      title: title.trim(),
      note: content.trim(),
      priority,
      dueDate: dueToday ? todayStr() : undefined,
      done: false,
      createdAt: new Date().toISOString(),
    })
    toast('任务已添加')
    // 新建后回到总览，能立刻看到今天新增的任务
    setPage('overview')
    setOpen(false)
  }

  return createPortal(
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="新建任务"
      description="写下要推进的事，今天就让它出现在清单里"
      footer={
        <>
          <Button variant="secondary" onClick={() => setOpen(false)}>取消</Button>
          <Button onClick={submit}>创建 <span className="ml-1 text-[10px] opacity-70">⏎</span></Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input
            autoFocus
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="要做什么？"
          />
        </div>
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
        <div>
          <Label>备注</Label>
          <Textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="可选"
            className="min-h-[88px]"
          />
        </div>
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
          className={`card-surface pointer-events-auto flex w-max max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-2xl bg-card/95 px-4 py-2.5 text-sm shadow-lg ${
            t.type === 'error' ? 'text-danger' : t.type === 'info' ? 'text-fg' : 'text-fg'
          }`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.type === 'error' ? 'bg-danger' : 'bg-emerald-500'}`} />
          {/* 长文案（导入/导出条数）在窄屏会折行，给个 min-w-0 让文字自己换，别去挤右边的按钮 */}
          <span className="min-w-0">{t.message}</span>
          {t.action && (
            <button
              onClick={() => {
                t.action?.onClick()
                useToastStore.getState().dismiss(t.id)
              }}
              className="focus-ring ml-1 shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  )
}
