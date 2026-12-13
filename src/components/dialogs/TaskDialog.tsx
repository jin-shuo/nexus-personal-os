import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { Task, TaskPriority } from '@/types'
import { Button, Input, Textarea, Select, Label } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { uid } from '@/lib/utils'

/**
 * 任务编辑器：新建与编辑共用一套表单。
 * 编辑态额外给「删除」（气泡二次确认 + 可撤销），避免在列表里误删后无从找回。
 */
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
    if (!title.trim()) {
      setError('标题不能为空')
      return
    }
    const payload = {
      title: title.trim(),
      note: note.trim(),
      priority,
      dueDate: dueDate || undefined,
      projectId: projectId || undefined,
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

  const remove = () => {
    if (!task) return
    const removed = task
    useDataStore.getState().removeItem('tasks', removed.id)
    onClose()
    toast(`已删除：${removed.title}`, 'info', {
      label: '撤销',
      onClick: () => useDataStore.getState().addItem('tasks', removed),
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={task ? '编辑任务' : '新建任务'}
      description={task ? '改完点保存才会写入' : undefined}
      footer={
        <>
          {task && (
            <Popconfirm message={`确定删除任务「${task.title}」吗？删除后可以在提示里撤销。`} onConfirm={remove}>
              <Button variant="danger">
                <Trash2 className="h-3.5 w-3.5" />
                删除
              </Button>
            </Popconfirm>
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
          <Input
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder="要做什么？"
            autoFocus
          />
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
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="补充信息（可选）"
            className="min-h-[72px]"
          />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
