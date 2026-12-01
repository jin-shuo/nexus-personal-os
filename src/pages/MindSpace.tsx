import { useMemo, useState } from 'react'
import {
  Plus, Search, Star, Trash2, Pencil, Lightbulb, Network,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { Thought, ThoughtCategory } from '@/types'
import {
  Card, CardBody, Button, Input, Textarea, Select, Label, DotBadge,
  IconButton, Empty,
} from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { Markdown } from '@/lib/markdown'
import { cn, uid, relativeTime, fmtDateTime, thoughtCategories, catDot, excerpt, splitTitlePrefix } from '@/lib/utils'

type Mode = 'view' | 'edit'

export default function MindSpace() {
  const thoughts = useDataStore((s) => s.thoughts)
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const removeItem = useDataStore((s) => s.removeItem)

  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | ThoughtCategory>('all')
  const [favOnly, setFavOnly] = useState(false)
  const [editing, setEditing] = useState<Thought | null>(null) // null = closed
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<Thought | null>(null)

  const allTags = useMemo(() => [...new Set(thoughts.flatMap((t) => t.tags))], [thoughts])
  const [tag, setTag] = useState<string>('all')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return thoughts
      .filter((t) => (category === 'all' ? true : t.category === category))
      .filter((t) => (favOnly ? t.favorite : true))
      .filter((t) => (tag === 'all' ? true : t.tags.includes(tag)))
      .filter((t) => !q || t.title.toLowerCase().includes(q) || t.content.toLowerCase().includes(q) || t.tags.some((x) => x.toLowerCase().includes(q)))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [thoughts, query, category, favOnly, tag])

  return (
    <div className="space-y-5">
      <PageHeader
        title="思想空间"
        subtitle="记录观点、灵感与认知的变化"
        action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建思想</Button>}
      />

      {/* 工具栏 */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索标题、内容、标签…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip active={category === 'all'} onClick={() => setCategory('all')}>全部分类</Chip>
          {thoughtCategories.map((c) => (
            <Chip key={c} active={category === c} onClick={() => setCategory(c)} dot={catDot(c)}>{c}</Chip>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {allTags.length > 0 && (
            <Select value={tag} onChange={(e) => setTag(e.target.value)} wrapperClassName="w-32">
              <option value="all">全部标签</option>
              {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
            </Select>
          )}
          <Chip active={favOnly} onClick={() => setFavOnly(!favOnly)} icon={<Star className="h-3 w-3" />}>
            {favOnly ? '已收藏' : '收藏'}
          </Chip>
        </div>
      </div>

      {/* 笔记网格 */}
      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<Lightbulb className="h-5 w-5" />}
            title={query || category !== 'all' || favOnly || tag !== 'all' ? '没有匹配的思想记录' : '让第一个想法落笔'}
            description={query || category !== 'all' ? '试试更换关键词或清除筛选条件' : '任何时刻的思考都值得记录——它会成为观点演变的起点'}
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建思想</Button>}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((t) => {
            /* 「知识·」「战略·」「B1｜」这类标题前缀在这里被拆出来，作为小标签先走，
               标题只渲染真正的内容部分，避免两个字的分类词以正文字号顶在最前面。 */
            const { prefix, title } = splitTitlePrefix(t.title)
            return (
            <Card key={t.id} hover onClick={() => setEditing(t)} className="group flex flex-col">
              <div className="flex items-start justify-between gap-2 px-4 pt-4">
                <div className="flex min-w-0 items-center gap-2">
                  <DotBadge dot={catDot(t.category)} label={t.category} />
                  {prefix && (
                    <span className="shrink-0 rounded-full border border-line/15 px-1.5 py-0.5 text-[10px] leading-none text-muted/75">
                      {prefix}
                    </span>
                  )}
                </div>
                <IconButton
                  className={cn('shrink-0 transition', t.favorite && 'text-amber-500 hover:text-amber-500')}
                  onClick={(e) => {
                    e.stopPropagation()
                    updateItem('thoughts', t.id, { favorite: !t.favorite })
                  }}
                  title={t.favorite ? '取消收藏' : '收藏'}
                >
                  <Star className={cn('h-4 w-4', t.favorite && 'fill-amber-400')} />
                </IconButton>
              </div>
              <div className="px-4 pt-2">
                <h3 className="font-semibold leading-6 group-hover:text-accent">{title}</h3>
                <p className="mt-1.5 line-clamp-3 text-xs leading-5 text-muted">{excerpt(t.content, 120)}</p>
              </div>
              <div className="mt-auto flex items-center justify-between gap-2 px-4 pb-3.5 pt-3">
                <div className="flex min-w-0 flex-wrap gap-1">
                  {t.tags.slice(0, 3).map((tg) => (
                    <span key={tg} className="truncate rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">#{tg}</span>
                  ))}
                </div>
                <span className="shrink-0 text-[10px] text-muted/70">{relativeTime(t.updatedAt)}</span>
              </div>
            </Card>
            )
          })}
        </div>
      )}

      {/* 知识图谱预留区 */}
      <Card className="border-dashed border-line/20 bg-transparent shadow-none">
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-fg/5 text-muted">
            <Network className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-medium text-fg/80">知识图谱（规划中）</div>
            <div className="mt-1 text-xs text-muted">未来版本将把思想之间的关联可视化为一张观点网络</div>
          </div>
        </div>
      </Card>

      {/* 详情 / 编辑 / 历史 */}
      {editing && (
        <ThoughtDialog
          thought={editing}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
          onDelete={() => { setConfirmDelete(editing); setEditing(null) }}
        />
      )}

      {/* 新建 */}
      {creating && (
        <ThoughtDialog
          thought={null}
          onClose={() => setCreating(false)}
          onSaved={() => setCreating(false)}
          onDelete={() => setCreating(false)}
        />
      )}

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除「${confirmDelete?.title}」吗？其全部历史版本也会一并删除。`}
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('thoughts', confirmDelete.id)
            toast('思想已删除', 'info')
          }
        }}
      />
    </div>
  )
}

/* ---------------- 页头 ---------------- */

function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  )
}

export { PageHeader }

/* ---------------- 筛选 Chip ---------------- */

function Chip({
  active, onClick, children, dot, icon,
}: { active?: boolean; onClick: () => void; children: React.ReactNode; dot?: string; icon?: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'focus-ring inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition',
        active
          ? 'border-accent/40 bg-accent/10 text-accent'
          : 'border-line/15 bg-card/50 text-muted hover:border-line/30 hover:text-fg',
      )}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />}
      {icon}
      {children}
    </button>
  )
}

/* ---------------- 思想详情/编辑弹窗 ---------------- */

function ThoughtDialog({
  thought, onClose, onSaved, onDelete,
}: {
  thought: Thought | null
  onClose: () => void
  onSaved: () => void
  onDelete: () => void
}) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)

  const [mode, setMode] = useState<Mode>(thought ? 'view' : 'edit')
  const [title, setTitle] = useState(thought?.title ?? '')
  const [content, setContent] = useState(thought?.content ?? '')
  const [category, setCategory] = useState<ThoughtCategory>(thought?.category ?? 'Personal Thoughts')
  const [tags, setTags] = useState(thought?.tags.join(', ') ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    if (!content.trim()) { setError('内容不能为空'); return }
    const now = new Date().toISOString()
    if (thought) {
      updateItem('thoughts', thought.id, {
        title: title.trim(),
        content: content.trim(),
        category,
        tags: tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
        updatedAt: now,
      })
      toast('已保存')
    } else {
      addItem('thoughts', {
        id: uid(),
        title: title.trim(),
        content: content.trim(),
        category,
        tags: tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
        favorite: false,
        createdAt: now,
        updatedAt: now,
        revisions: [],
      })
      toast('思想已记录')
    }
    onSaved()
  }

  const isView = mode === 'view'

  /* 标题自带的前缀（「知识·」「战略·」「B1｜」）不参与标题排版，降级进副标题 */
  const { prefix: titlePrefix, title: titleText } = splitTitlePrefix(thought?.title ?? '')
  const subtitle = isView
    ? [titlePrefix, thought?.category, `创建于 ${fmtDateTime(thought!.createdAt)}`].filter(Boolean).join(' · ')
    : undefined

  return (
    <Dialog
      open
      onClose={onClose}
      title={isView ? titleText : thought ? '编辑思想' : '新建思想'}
      description={subtitle}
      width="max-w-2xl"
      footer={
        isView ? (
          <>
            <Button variant="danger" onClick={onDelete}><Trash2 className="h-3.5 w-3.5" />删除</Button>
            <div className="flex-1" />
            <Button variant="secondary" onClick={() => setMode('edit')}><Pencil className="h-3.5 w-3.5" />编辑</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>取消</Button>
            <Button onClick={save}>保存</Button>
          </>
        )
      }
    >
      {/* 阅读模式 */}
      {mode === 'view' && thought && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <DotBadge dot={catDot(thought.category)} label={thought.category} />
            {thought.tags.map((t) => (
              <span key={t} className="rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">#{t}</span>
            ))}
            <div className="flex-1" />
            <IconButton
              className={thought.favorite ? 'text-amber-500' : ''}
              onClick={() => updateItem('thoughts', thought.id, { favorite: !thought.favorite })}
              title={thought.favorite ? '取消收藏' : '收藏'}
            >
              <Star className={cn('h-4 w-4', thought.favorite && 'fill-amber-400')} />
            </IconButton>
          </div>
          <Markdown text={thought.content} />
        </div>
      )}

      {/* 编辑模式 */}
      {mode === 'edit' && (
        <div className="space-y-3.5">
          <div>
            <Label>标题 *</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="一句话概括这个思想" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>分类</Label>
              <Select value={category} onChange={(e) => setCategory(e.target.value as ThoughtCategory)}>
                {thoughtCategories.map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </div>
            <div>
              <Label>标签（逗号分隔）</Label>
              <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="注意力, 自由" />
            </div>
          </div>
          <div>
            <Label>内容（支持 Markdown） *</Label>
            <Textarea
              value={content}
              onChange={(e) => { setContent(e.target.value); setError('') }}
              placeholder={'## 核心主张\n\n支持 **粗体**、*斜体*、列表、引用…'}
              className="min-h-[240px] font-mono text-xs leading-6"
            />
          </div>
          {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      )}
    </Dialog>
  )
}
