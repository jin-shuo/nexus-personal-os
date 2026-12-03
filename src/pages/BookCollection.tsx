import { useMemo, useState } from 'react'
import {
  BookOpen, ExternalLink, Library, Sparkles, Quote, ChevronDown,
  Plus, Pencil, Trash2, BookMarked,
} from 'lucide-react'
import rawBooks from '@/data/books.json'
import { useDataStore } from '@/store/data'
import { useAppStore } from '@/store/app'
import { toast } from '@/store/toast'
import { Card, CardBody, CardHeader, CardTitle, Badge, Button, Input, Textarea, PageHeader, Empty } from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { cn, uid } from '@/lib/utils'
import type { Book } from '@/types'

/* 档案原文：三条结构判断与注脚属于档案的叙述，不随用户改书目而变 */
const archive = rawBooks as {
  meta: { title: string; subtitle: string; source: string; count: number; updated: string }
  insights: { n: number; title: string; text: string }[]
  footnote: string
  groups: { name: string; count: number; books: { title: string; author: string }[] }[]
}

const GROUP_ICON: Record<string, string> = {
  '心理学与自我疗愈': '🧠',
  '哲学': '🜃',
  '文学': '📖',
  '社交与实用': '🤝',
  '其他': '🧭',
  '后来读的 · 玄学延伸': '☯',
}

const CATEGORY_PRESETS = archive.groups.map((g) => g.name)

type FormState = {
  title: string
  author: string
  category: string
  url: string
  source: string
  note: string
}

const EMPTY_FORM: FormState = { title: '', author: '', category: CATEGORY_PRESETS[0], url: '', source: '', note: '' }

function BookCard({
  book, onEdit, onDelete, onInternal,
}: {
  book: Book
  onEdit: (b: Book) => void
  onDelete: (b: Book) => void
  onInternal: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="group flex min-h-[92px] flex-col justify-between rounded-xl border border-line/10 bg-fg/[0.02] px-3 py-2.5 transition-colors hover:border-accent/25 hover:bg-accent/[0.035]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium leading-snug tracking-tight">{book.title}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted/70">{book.author || '作者未填'}</p>
        </div>
        <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <button
            onClick={() => onEdit(book)}
            className="focus-ring rounded-md p-1 text-muted/60 transition-colors hover:bg-accent/10 hover:text-accent"
            title="编辑书籍"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onDelete(book)}
            className="focus-ring rounded-md p-1 text-muted/60 transition-colors hover:bg-danger/10 hover:text-danger"
            title="删除书籍"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        {book.note && (
          <button
            onClick={() => setOpen((s) => !s)}
            className="focus-ring inline-flex items-center gap-1 rounded text-[10px] text-muted/60 transition-colors hover:text-accent"
            aria-expanded={open}
          >
            <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
            {open ? '收起' : '为何读'}
          </button>
        )}
        {book.internal ? (
          <button
            onClick={onInternal}
            className="focus-ring ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-accent transition-colors hover:bg-accent/10"
          >
            <BookOpen className="h-3 w-3" /> 站内阅读
          </button>
        ) : book.url ? (
          <a
            href={book.url}
            target="_blank"
            rel="noreferrer"
            className="focus-ring ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-accent transition-colors hover:bg-accent/10"
            title={book.source || '打开阅读链接'}
          >
            {book.source || '去阅读'} <ExternalLink className="h-3 w-3" />
          </a>
        ) : (
          <span className="ml-auto text-[10px] text-muted/40">暂无阅读入口</span>
        )}
      </div>
      {open && book.note && (
        <p className="mt-2 border-t border-line/10 pt-2 text-[11px] leading-5 text-muted/80">{book.note}</p>
      )}
    </div>
  )
}

export default function BookCollection() {
  const books = useDataStore((s) => s.books)
  const setPage = useAppStore((s) => s.setPage)
  const requestGxgTab = useAppStore((s) => s.requestGxgTab)
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const removeItem = useDataStore((s) => s.removeItem)

  const [filter, setFilter] = useState<string>('全部')
  const [editing, setEditing] = useState<Book | null>(null)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<Book | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState('')

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const b of books) set.add(b.category || '其他')
    return Array.from(set)
  }, [books])

  const shown = useMemo(() => (filter === '全部' ? books : books.filter((b) => (b.category || '其他') === filter)), [books, filter])
  const grouped = useMemo(() => {
    const map = new Map<string, Book[]>()
    for (const b of shown) {
      const k = b.category || '其他'
      if (!map.has(k)) map.set(k, [])
      map.get(k)!.push(b)
    }
    return Array.from(map.entries())
  }, [shown])

  const linked = books.filter((b) => b.url).length

  const openAdd = () => {
    setForm({ ...EMPTY_FORM, category: filter === '全部' ? CATEGORY_PRESETS[0] : filter })
    setFormError('')
    setAdding(true)
  }
  const openEdit = (b: Book) => {
    setForm({ title: b.title, author: b.author, category: b.category, url: b.url, source: b.source, note: b.note })
    setFormError('')
    setEditing(b)
  }
  const submit = () => {
    if (!form.title.trim()) { setFormError('请填写书名'); return }
    const url = form.url.trim()
    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      category: form.category.trim() || '其他',
      url,
      source: form.source.trim(),
      note: form.note.trim(),
      verified: !!url,
    }
    if (editing) {
      updateItem('books', editing.id, payload)
      toast('书籍已更新')
      setEditing(null)
    } else {
      addItem('books', { id: uid(), ...payload } as Book)
      toast('已加入藏书阁')
      setAdding(false)
    }
  }
  const confirmDelete = () => {
    if (!deleting) return
    removeItem('books', deleting.id)
    toast(`已移除《${deleting.title}》`)
    setDeleting(null)
  }

  const formFields = (
    <div className="space-y-3">
      <div>
        <label className="text-[11px] text-muted">书名 *</label>
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：悉达多" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-[11px] text-muted">作者</label>
          <Input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="例如：赫尔曼·黑塞" />
        </div>
        <div>
          <label className="text-[11px] text-muted">分类</label>
          <Input
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            list="book-category-options"
            placeholder="选择或输入新分类"
          />
          <datalist id="book-category-options">
            {CATEGORY_PRESETS.map((c) => <option key={c} value={c} />)}
          </datalist>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-[11px] text-muted">阅读链接</label>
          <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…（公版全文或正版渠道）" />
        </div>
        <div>
          <label className="text-[11px] text-muted">来源</label>
          <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="例如：微信读书 / 维基文库" />
        </div>
      </div>
      <div>
        <label className="text-[11px] text-muted">为何读</label>
        <Textarea
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="一句话说清这本书的价值…"
          className="min-h-[72px]"
        />
      </div>
      {formError && <p className="text-xs text-danger">{formError}</p>}
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="藏书阁"
        subtitle={archive.meta.subtitle}
        action={
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-3.5 w-3.5" /> 添加书籍
          </Button>
        }
      />

      {/* 书架概览 */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
              <Library className="h-4 w-4 text-accent" />
              我的书架
            </h2>
            <p className="mt-1 text-[12px] text-muted">{books.length} 本 · {linked} 个阅读入口</p>
          </div>
          <Badge className="bg-fg/[0.04] text-muted">可增删改</Badge>
        </div>
        <div className="mt-4 rounded-lg border border-line/10 bg-fg/[0.02] px-3.5 py-2.5 text-[11px] leading-5 text-muted/80">
          <Quote className="mr-1.5 inline h-3 w-3 text-accent/60" />
          {archive.meta.source}
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {['全部', ...categories].map((n) => (
            <button
              key={n}
              onClick={() => setFilter(n)}
              className={cn(
                'focus-ring rounded-full px-2.5 py-1 text-[11px] transition-colors',
                filter === n ? 'bg-accent/15 text-accent' : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07]',
              )}
            >
              {n === '全部' ? `全部 ${books.length}` : `${n} ${books.filter((b) => (b.category || '其他') === n).length}`}
            </button>
          ))}
        </div>
      </Card>

      {/* 三条结构判断 —— 档案原文 */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent" />
          <h3 className="text-sm font-semibold tracking-tight">书架告诉我的三件事</h3>
          <span className="text-[10px] text-muted/60">· 档案原文</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {archive.insights.map((it) => (
            <Card key={it.n} className="p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/12 text-[10px] font-semibold text-accent">{it.n}</span>
                <p className="text-[12px] font-semibold tracking-tight">{it.title}</p>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-muted/85">{it.text}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* 分组书架 */}
      {grouped.length === 0 ? (
        <Card><CardBody><Empty icon={<BookMarked className="h-5 w-5" />} title="书架空了" description="点右上角「添加书籍」重新收录" className="py-10" /></CardBody></Card>
      ) : grouped.map(([name, items]) => (
        <section key={name} className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-line/10 pb-2">
            <h3 className="text-sm font-semibold tracking-tight">
              <span className="mr-2">{GROUP_ICON[name] || '📚'}</span>{name}
            </h3>
            <span className="text-[10px] text-muted/60">{items.length} 本</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((b) => (
              <BookCard
                key={b.id}
                book={b}
                onEdit={openEdit}
                onDelete={setDeleting}
                onInternal={() => { requestGxgTab('sanji'); setPage('gxg') }}
              />
            ))}
          </div>
        </section>
      ))}

      {/* 档案原话注脚 */}
      <div className="rounded-xl border border-accent/15 bg-accent/[0.04] px-4 py-3">
        <p className="text-[11px] leading-6 text-muted/85">
          <span className="font-semibold text-accent/80">档案原话 · </span>{archive.footnote}
        </p>
      </div>
      <p className="pb-2 text-center text-[10px] text-muted/50">
        书目源自记忆档案 8.12 节 · 你的增删改会保存在本机 · 档案洞察固定保留
      </p>

      {/* 添加 / 编辑弹窗 */}
      <Dialog
        open={adding || !!editing}
        onClose={() => { setAdding(false); setEditing(null) }}
        title={editing ? `编辑《${editing.title}》` : '添加书籍'}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setAdding(false); setEditing(null) }}>取消</Button>
            <Button onClick={submit}>{editing ? '保存修改' : '加入书架'}</Button>
          </>
        }
      >
        {formFields}
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="移除书籍"
        message={deleting ? `确定从书架移除《${deleting.title}》？此操作只影响本机藏书阁。` : ''}
      />
    </div>
  )
}
