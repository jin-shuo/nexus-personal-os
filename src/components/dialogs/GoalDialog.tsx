import { useState } from 'react'
import { Check, Flag, Plus, Trash2 } from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { Goal } from '@/types'
import { Button, Input, Textarea, Label, Progress } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { cn, uid } from '@/lib/utils'

/**
 * 目标编辑器。
 *
 * 执行台下线后，目标的增删改都收进这个弹窗（总览的「今日焦点 / 长期目标」点开即是）。
 * 全部字段先落草稿、点保存才写库 —— 进度滑块和里程碑也在草稿里，
 * 这样「取消」是真的取消，不会出现拖了一半的进度已经进 storage 的情况。
 */
export function GoalDialog({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const live = useDataStore((s) => (goal ? s.goals.find((g) => g.id === goal.id) : undefined)) ?? goal

  const [title, setTitle] = useState(live?.title ?? '')
  const [description, setDescription] = useState(live?.description ?? '')
  const [targetDate, setTargetDate] = useState(live?.targetDate ?? '')
  const [progress, setProgress] = useState(live?.progress ?? 0)
  const [milestones, setMilestones] = useState(live?.milestones ?? [])
  const [milestoneInput, setMilestoneInput] = useState('')
  const [error, setError] = useState('')

  const addMilestone = () => {
    const t = milestoneInput.trim()
    if (!t) return
    setMilestones((list) => [...list, { id: uid(), title: t, done: false }])
    setMilestoneInput('')
  }

  const save = () => {
    if (!title.trim()) {
      setError('标题不能为空')
      return
    }
    const payload = {
      title: title.trim(),
      description: description.trim(),
      targetDate: targetDate || undefined,
      progress,
      milestones,
    }
    if (goal) {
      updateItem('goals', goal.id, payload)
      toast('目标已保存')
    } else {
      addItem('goals', { id: uid(), ...payload, createdAt: new Date().toISOString() })
      toast('目标已创建')
    }
    onClose()
  }

  const remove = () => {
    if (!goal) return
    const removed = goal
    useDataStore.getState().removeItem('goals', removed.id)
    onClose()
    toast(`已删除目标：${removed.title}`, 'info', {
      label: '撤销',
      onClick: () => useDataStore.getState().addItem('goals', removed),
    })
  }

  const doneCount = milestones.filter((m) => m.done).length

  return (
    <Dialog
      open
      onClose={onClose}
      title={goal ? '编辑目标' : '新建长期目标'}
      description={goal ? '改完点保存才会写入' : '以月或年为单位的方向'}
      width="max-w-xl"
      footer={
        <>
          {goal && (
            <Popconfirm message={`确定删除目标「${goal.title}」及其里程碑吗？`} onConfirm={remove}>
              <Button variant="danger">
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </Button>
            </Popconfirm>
          )}
          <div className="flex-1" />
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button onClick={save}>{goal ? '保存' : '创建'}</Button>
        </>
      }
    >
      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError('') }}
            placeholder="例如：两年内形成自己的知识体系"
            autoFocus
          />
        </div>
        <div>
          <Label>描述</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="这个目标为什么重要？"
            className="min-h-[72px]"
          />
        </div>
        <div>
          <Label>目标日期（可选）</Label>
          <Input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </div>

        {goal && (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold">进度</span>
                <span className="font-mono text-muted">{progress}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full"
                aria-label="目标进度"
              />
              <Progress value={progress} className="mt-2" />
            </div>

            <div>
              <div className="mb-2 text-xs font-semibold">里程碑（{doneCount}/{milestones.length}）</div>
              <div className="space-y-1.5">
                {milestones.map((m) => (
                  <div key={m.id} className="group flex items-center gap-2.5 rounded-xl border border-line/10 px-3 py-2">
                    <button
                      onClick={() => setMilestones((list) => list.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)))}
                      className="shrink-0 text-accent transition hover:scale-110"
                      title={m.done ? '标记未完成' : '完成'}
                    >
                      <span className={cn(
                        'flex h-5 w-5 items-center justify-center rounded-full border',
                        m.done ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'border-line/25',
                      )}>
                        {m.done && <Check className="h-3 w-3" />}
                      </span>
                    </button>
                    <span className={cn('flex-1 text-xs', m.done && 'text-muted line-through')}>{m.title}</span>
                    <button
                      onClick={() => setMilestones((list) => list.filter((x) => x.id !== m.id))}
                      className="shrink-0 rounded-lg p-1 text-muted/30 transition hover:bg-danger/10 hover:!text-danger"
                      title="删除里程碑"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {milestones.length === 0 && (
                  <p className="rounded-xl bg-fg/5 px-3 py-2.5 text-[11px] text-muted">把大目标拆成可勾选的小步骤</p>
                )}
              </div>
              <div className="mt-3 flex gap-2">
                <Input
                  value={milestoneInput}
                  onChange={(e) => setMilestoneInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addMilestone()
                    }
                  }}
                  placeholder="添加里程碑，回车确认"
                />
                <Button variant="secondary" onClick={addMilestone} disabled={!milestoneInput.trim()}>
                  <Plus className="h-3.5 w-3.5" />
                  添加
                </Button>
              </div>
            </div>
          </>
        )}

        {!goal && (
          <p className="flex items-center gap-1.5 text-[11px] text-muted">
            <Flag className="h-3 w-3" />
            创建后可再加里程碑、调进度
          </p>
        )}
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
