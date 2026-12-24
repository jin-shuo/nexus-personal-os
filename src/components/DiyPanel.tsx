import { useState } from 'react'
import {
  SlidersHorizontal, Eye, EyeOff, ArrowUp, ArrowDown, Pencil, Check, X,
  Plus, Trash2, Puzzle, LayoutGrid, ListPlus, RotateCcw,
} from 'lucide-react'
import { Card, CardBody, Button, Input, Label, Textarea, Badge } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import {
  useDiyStore, DEFAULT_CARD_ORDER, type CardKey, type FieldTarget,
} from '@/store/diy'
import { NAV_ITEMS } from '@/components/layout/AppLayout'

type Tab = 'nav' | 'cards' | 'fields' | 'modules'

const CARD_LABEL: Record<CardKey, string> = {
  tasks: '今日执行 + 焦点',
  ongoing: '持续推进',
  spaces: '空间入口',
}

/** 设置页里的「界面 DIY」面板：四大自定义能力的控制台 */
export function DiyPanel() {
  const [tab, setTab] = useState<Tab>('nav')
  const tabs: { key: Tab; label: string; icon: React.ReactNode }[] = [
    { key: 'nav', label: '导航', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
    { key: 'cards', label: '首页卡片', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
    { key: 'fields', label: '字段', icon: <ListPlus className="h-3.5 w-3.5" /> },
    { key: 'modules', label: '我的模块', icon: <Puzzle className="h-3.5 w-3.5" /> },
  ]
  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <SlidersHorizontal className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold">界面 DIY</div>
            <div className="text-[11px] text-muted">导航、首页卡片、字段、自建模块 —— 都按你的习惯来</div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                'focus-ring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition',
                tab === t.key ? 'bg-accent/10 text-accent' : 'bg-fg/5 text-muted hover:text-fg',
              )}
            >
              {t.icon}{t.label}
            </button>
          ))}
        </div>

        {tab === 'nav' && <NavTab />}
        {tab === 'cards' && <CardsTab />}
        {tab === 'fields' && <FieldsTab />}
        {tab === 'modules' && <ModulesTab />}
      </CardBody>
    </Card>
  )
}

/* ---------------- 导航 ---------------- */
function NavTab() {
  const hidden = useDiyStore((s) => s.navHidden)
  const names = useDiyStore((s) => s.navNames)
  const order = useDiyStore((s) => s.navOrder)
  const modules = useDiyStore((s) => s.modules)
  const toggleNav = useDiyStore((s) => s.toggleNav)
  const renameNav = useDiyStore((s) => s.renameNav)
  const moveNav = useDiyStore((s) => s.moveNav)

  const all = [...NAV_ITEMS.map((n) => ({ key: n.key as string, label: n.label })), ...modules.map((m) => ({ key: m.key, label: m.label }))]
  const rank = (k: string) => { const i = order.indexOf(k); return i < 0 ? 999 : i }
  const sorted = all.slice().sort((a, b) => rank(a.key) - rank(b.key))

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">点击眼睛显示/隐藏，用箭头调顺序，点名字可改名。隐藏的模块数据不丢，随时能放回来。</p>
      {sorted.map((item, i) => {
        const isHidden = hidden.includes(item.key)
        return (
          <div key={item.key} className={cn('flex items-center gap-2 rounded-xl bg-fg/[0.03] px-2.5 py-2', isHidden && 'opacity-50')}>
            <button
              onClick={() => toggleNav(item.key)}
              title={isHidden ? '显示' : '隐藏'}
              className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg"
            >
              {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <NavName key={item.key} itemKey={item.key} label={item.label} customName={names[item.key]} onRename={renameNav} />
            <div className="ml-auto flex shrink-0 gap-0.5">
              <button onClick={() => moveNav(item.key, -1)} disabled={i === 0} title="上移" className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg disabled:opacity-30">
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button onClick={() => moveNav(item.key, 1)} disabled={i === sorted.length - 1} title="下移" className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg disabled:opacity-30">
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function NavName({ itemKey, label, customName, onRename }: {
  itemKey: string; label: string; customName?: string; onRename: (k: string, n: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(customName ?? label)
  if (editing) {
    return (
      <div className="flex min-w-0 flex-1 items-center gap-1">
        <Input
          autoFocus value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { onRename(itemKey, draft.trim() || label); setEditing(false) } if (e.key === 'Escape') setEditing(false) }}
          className="h-7 !text-xs"
        />
        <button onClick={() => { onRename(itemKey, draft.trim() || label); setEditing(false) }} className="focus-ring rounded p-1 text-accent"><Check className="h-3.5 w-3.5" /></button>
        <button onClick={() => setEditing(false)} className="focus-ring rounded p-1 text-muted"><X className="h-3.5 w-3.5" /></button>
      </div>
    )
  }
  return (
    <button onClick={() => { setDraft(customName ?? label); setEditing(true) }} className="focus-ring min-w-0 flex-1 truncate text-left text-xs text-fg/85 hover:text-accent" title="点击改名">
      {customName || label}{customName && <span className="ml-1.5 text-[10px] text-muted">（原名 {label}）</span>}
    </button>
  )
}

/* ---------------- 首页卡片 ---------------- */
function CardsTab() {
  const order = useDiyStore((s) => s.cardOrder)
  const hidden = useDiyStore((s) => s.cardHidden)
  const toggleCard = useDiyStore((s) => s.toggleCard)
  const moveCard = useDiyStore((s) => s.moveCard)

  const sorted = DEFAULT_CARD_ORDER.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b))
  return (
    <div className="space-y-2">
      <p className="text-[11px] text-muted">控制总览页三大区块的显示与上下顺序。标题栏始终在最上面。</p>
      {sorted.map((key, i) => {
        const isHidden = hidden.includes(key)
        return (
          <div key={key} className={cn('flex items-center gap-2 rounded-xl bg-fg/[0.03] px-2.5 py-2', isHidden && 'opacity-50')}>
            <button onClick={() => toggleCard(key)} className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg" title={isHidden ? '显示' : '隐藏'}>
              {isHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
            <span className="flex-1 text-xs text-fg/85">{CARD_LABEL[key]}</span>
            <div className="flex shrink-0 gap-0.5">
              <button onClick={() => moveCard(key, -1)} disabled={i === 0} className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button onClick={() => moveCard(key, 1)} disabled={i === sorted.length - 1} className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- 字段 ---------------- */
function FieldsTab() {
  const fields = useDiyStore((s) => s.fields)
  const addField = useDiyStore((s) => s.addField)
  const removeField = useDiyStore((s) => s.removeField)
  const renameField = useDiyStore((s) => s.renameField)
  const [target, setTarget] = useState<FieldTarget>('aiModels')
  const [name, setName] = useState('')

  const list = fields.filter((f) => f.target === target)
  const targetLabel: Record<FieldTarget, string> = { aiModels: 'AI 履历', books: '藏书' }
  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted">给 AI 履历或藏书加你自己的字段（例如「账号」「到期日」）。加完到对应的添加/编辑框里就能填。</p>
      <div className="flex flex-wrap gap-1.5">
        {(['aiModels', 'books'] as FieldTarget[]).map((t) => (
          <button key={t} onClick={() => setTarget(t)} className={cn('focus-ring rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition', target === t ? 'bg-accent/10 text-accent' : 'bg-fg/5 text-muted hover:text-fg')}>
            {targetLabel[t]}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) { addField(target, name); setName('') } }} placeholder="新字段名，例如：账号" className="h-9" />
        <Button size="sm" onClick={() => { if (name.trim()) { addField(target, name); setName('') } }}><Plus className="h-3.5 w-3.5" />加</Button>
      </div>
      {list.length === 0 ? (
        <p className="text-[11px] text-muted/70">还没有给{targetLabel[target]}加自定义字段。</p>
      ) : list.map((f) => (
        <FieldRow key={f.id} id={f.id} name={f.name} onRename={renameField} onRemove={removeField} />
      ))}
    </div>
  )
}

function FieldRow({ id, name, onRename, onRemove }: {
  id: string; name: string; onRename: (id: string, n: string) => void; onRemove: (id: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(name)
  return (
    <div className="flex items-center gap-2 rounded-xl bg-fg/[0.03] px-2.5 py-2">
      {editing ? (
        <>
          <Input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { onRename(id, draft.trim() || name); setEditing(false) } }} className="h-7 !text-xs" />
          <button onClick={() => { onRename(id, draft.trim() || name); setEditing(false) }} className="focus-ring rounded p-1 text-accent"><Check className="h-3.5 w-3.5" /></button>
        </>
      ) : (
        <button onClick={() => { setDraft(name); setEditing(true) }} className="focus-ring flex-1 truncate text-left text-xs text-fg/85 hover:text-accent" title="点击改名">{name}</button>
      )}
      <button onClick={() => onRemove(id)} className="focus-ring rounded-lg p-1.5 text-muted hover:text-danger" title="删除字段"><Trash2 className="h-3.5 w-3.5" /></button>
    </div>
  )
}

/* ---------------- 自定义模块 ---------------- */
function ModulesTab() {
  const modules = useDiyStore((s) => s.modules)
  const addModule = useDiyStore((s) => s.addModule)
  const updateModule = useDiyStore((s) => s.updateModule)
  const removeModule = useDiyStore((s) => s.removeModule)
  const [editing, setEditing] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [label, setLabel] = useState('')
  const [icon, setIcon] = useState('🧩')
  const [content, setContent] = useState('')

  const resetForm = () => { setLabel(''); setIcon('🧩'); setContent(''); setCreating(false); setEditing(null) }

  return (
    <div className="space-y-3">
      <p className="text-[11px] text-muted">自己加一个页签，写点笔记或资料进去。支持标题（#）、列表（-）、粗体（**文字**）和链接。</p>
      {!creating && !editing && (
        <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" />新建模块</Button>
      )}
      {(creating || editing) && (
        <ModuleForm
          initial={editing ? modules.find((m) => m.id === editing) : undefined}
          label={label} setLabel={setLabel} icon={icon} setIcon={setIcon} content={content} setContent={setContent}
          onSave={() => {
            if (!label.trim()) return
            if (editing) updateModule(editing, { label: label.trim(), icon: icon.trim() || '🧩', content })
            else addModule({ label: label.trim(), icon: icon.trim() || '🧩', content })
            resetForm()
          }}
          onCancel={resetForm}
        />
      )}
      {modules.map((m) => (
        <div key={m.id} className="flex items-center gap-2 rounded-xl bg-fg/[0.03] px-2.5 py-2">
          <span className="text-base leading-none">{m.icon}</span>
          <span className="min-w-0 flex-1 truncate text-xs text-fg/85">{m.label}</span>
          <Badge className="bg-fg/5 text-muted">{m.content.length} 字</Badge>
          <button onClick={() => { setEditing(m.id); setLabel(m.label); setIcon(m.icon); setContent(m.content) }} className="focus-ring rounded-lg p-1.5 text-muted hover:text-fg" title="编辑"><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={() => removeModule(m.id)} className="focus-ring rounded-lg p-1.5 text-muted hover:text-danger" title="删除"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ))}
      {modules.length === 0 && !creating && <p className="text-[11px] text-muted/70">还没有自建模块。</p>}
    </div>
  )
}

function ModuleForm({ initial, label, setLabel, icon, setIcon, content, setContent, onSave, onCancel }: {
  initial?: { label: string; icon: string; content: string }
  label: string; setLabel: (v: string) => void
  icon: string; setIcon: (v: string) => void
  content: string; setContent: (v: string) => void
  onSave: () => void; onCancel: () => void
}) {
  return (
    <div className="space-y-2.5 rounded-xl border border-line/10 p-3">
      <div className="grid grid-cols-[80px_1fr] gap-2">
        <div>
          <Label>图标</Label>
          <Input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="🧩" className="h-9 text-center" />
        </div>
        <div>
          <Label>名称</Label>
          <Input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} placeholder="例如：我的书单" className="h-9" />
        </div>
      </div>
      <div>
        <Label>内容（Markdown）</Label>
        <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder={'# 标题\n\n- 一条列表\n\n**重点**内容'} className="!min-h-[120px] resize-y font-mono !text-xs" />
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel}>取消</Button>
        <Button size="sm" onClick={onSave} disabled={!label.trim()}>保存</Button>
      </div>
    </div>
  )
}
