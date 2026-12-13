import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { Project, ProjectStatus } from '@/types'
import { Button, Input, Textarea, Select, Label } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { uid } from '@/lib/utils'

/** 项目编辑器（新建 / 编辑 / 删除），从执行台搬到总览后仍然可用 */
export function ProjectDialog({ project, onClose }: { project: Project | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)

  const [title, setTitle] = useState(project?.title ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'planning')
  const [progress, setProgress] = useState(project?.progress ?? 0)
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) {
      setError('标题不能为空')
      return
    }
    const now = new Date().toISOString()
    const payload = {
      title: title.trim(),
      description: description.trim(),
      status,
      progress,
      updatedAt: now,
    }
    if (project) {
      updateItem('projects', project.id, payload)
      toast('项目已保存')
    } else {
      addItem('projects', { id: uid(), ...payload, createdAt: now })
      toast('项目已创建')
    }
    onClose()
  }

  const remove = () => {
    if (!project) return
    const removed = project
    useDataStore.getState().removeItem('projects', removed.id)
    onClose()
    toast(`已删除项目：${removed.title}`, 'info', {
      label: '撤销',
      onClick: () => useDataStore.getState().addItem('projects', removed),
    })
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={project ? '编辑项目' : '新建项目'}
      description={project ? '改完点保存才会写入' : undefined}
      footer={
        <>
          {project && (
            <Popconfirm message={`确定删除项目「${project.title}」吗？`} onConfirm={remove}>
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
            placeholder="项目名称"
            autoFocus
          />
        </div>
        <div>
          <Label>描述</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="这个项目要完成什么？"
            className="min-h-[72px]"
          />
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
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              onChange={(e) => setProgress(Number(e.target.value))}
              className="mt-3.5 w-full"
              aria-label="项目进度"
            />
          </div>
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
