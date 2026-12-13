import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Input, Textarea, Label } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { isValidUrl, normalizeUrl, type SiteLink } from '@/store/links'

export interface SiteDraft {
  name: string
  url: string
  group: string
  note: string
}

/** 站点的增改弹窗。URL 允许直接填域名，保存时补 https:// */
export function SiteLinkDialog({
  link, groups, onClose, onSave, onDelete,
}: {
  link: SiteLink | null
  groups: string[]
  onClose: () => void
  onSave: (draft: SiteDraft) => void
  onDelete?: () => void
}) {
  const [name, setName] = useState(link?.name ?? '')
  const [url, setUrl] = useState(link?.url ?? '')
  const [group, setGroup] = useState(link?.group ?? '')
  const [note, setNote] = useState(link?.note ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) { setError('名称不能为空'); return }
    if (!isValidUrl(url)) { setError('网址看起来不对，例如 https://example.com'); return }
    onSave({ name: name.trim(), url: normalizeUrl(url), group: group.trim(), note: note.trim() })
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={link ? '编辑站点' : '新建站点'}
      footer={
        <>
          {link && onDelete && (
            <Popconfirm message={`确定删除「${link.name}」吗？`} onConfirm={() => { onDelete(); onClose() }}>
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
          <Label>名称 *</Label>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="站点的叫法" autoFocus />
        </div>
        <div>
          <Label>网址 *</Label>
          <Input
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError('') }}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            placeholder="example.com 或 https://example.com"
          />
        </div>
        <div>
          <Label>分组</Label>
          <Input
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="例如：我做的工具"
            list="site-groups"
          />
          <datalist id="site-groups">
            {groups.map((g) => <option key={g} value={g} />)}
          </datalist>
        </div>
        <div>
          <Label>备注</Label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="一句话说明它干什么（可选）" className="min-h-[64px]" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
