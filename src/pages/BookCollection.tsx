import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen, ExternalLink, Library, ChevronDown,
  Plus, Pencil, Trash2, BookMarked,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { useAppStore } from '@/store/app'
import { useDiyStore, fieldsFor } from '@/store/diy'
import { toast } from '@/store/toast'
import { Card, CardBody, Button, Input, Textarea, PageHeader, Empty } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { Popconfirm } from '@/components/ui/popconfirm'
import { cn, uid } from '@/lib/utils'
import { BOOK_CATEGORIES, bookCategory, compareCategory } from '@/lib/bookCategory'
import type { Book } from '@/types'

const GROUP_ICON: Record<string, string> = {
  '心理': '🧠',
  '哲学': '🜃',
  '文学': '📖',
  '实用': '🤝',
  '其他': '🧭',
}

const CATEGORY_PRESETS: readonly string[] = BOOK_CATEGORIES

type FormState = {
  title: string
  author: string
  category: string
  url: string
  source: string
  note: string
  extra: Record<string, string>
}

const EMPTY_FORM: FormState = { title: '', author: '', category: CATEGORY_PRESETS[0], url: '', source: '', note: '', extra: {} }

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
    <div className="group relative flex flex-col rounded-xl border border-line/10 bg-fg/[0.02] p-3.5 transition-colors hover:border-accent/25 hover:bg-accent/[0.035]">
      {/* 操作簇绝对定位：不占书名行宽，也不会把标题挤成两行 */}
      <div className="absolute right-2 top-2 flex items-center gap-0.5 opacity-100 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
        <button
          onClick={() => onEdit(book)}
          className="focus-ring rounded-md p-1 text-muted/60 transition-colors hover:bg-accent/10 hover:text-accent"
          title="编辑书籍"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <Popconfirm
          message={`确定从书架移除《${book.title}》？只影响本机藏书阁。`}
          onConfirm={() => onDelete(book)}
        >
          <button
            className="focus-ring rounded-md p-1 text-muted/60 transition-colors hover:bg-danger/10 hover:text-danger"
            title="移除书籍"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </Popconfirm>
      </div>

      <p className="line-clamp-2 pr-12 text-[13.5px] font-medium leading-snug tracking-tight">{book.title}</p>
      <p className="mt-1 truncate text-[11.5px] text-muted/70">{book.author || '作者未填'}</p>

      {/* 笔记固定占两行：折叠态同组卡片等高，展开只影响自己 */}
      {book.note ? (
        <p
          className={cn(
            'mt-2 text-[11.5px] leading-[1.7] text-muted/80',
            open ? 'max-h-[45vh] overflow-y-auto pr-1' : 'line-clamp-2 min-h-[3.4em]',
          )}
        >
          {book.note}
        </p>
      ) : (
        <div className="min-h-[3.4em]" />
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/10 pt-2">
        <div className="flex min-w-0 items-center">
          {book.note && (
            <button
              onClick={() => setOpen((s) => !s)}
              className="focus-ring inline-flex items-center gap-1 rounded text-[11px] text-muted/70 transition-colors hover:text-accent"
              aria-expanded={open}
            >
              <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
              {open ? '收起' : '为何读'}
            </button>
          )}
        </div>
        <div className="shrink-0">
          {book.internal ? (
            <button
              onClick={onInternal}
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-accent transition-colors hover:bg-accent/10"
            >
              <BookOpen className="h-3 w-3" /> 站内阅读
            </button>
          ) : book.url ? (
            <a
              href={book.url}
              target="_blank"
              rel="noreferrer"
              className="focus-ring inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-accent transition-colors hover:bg-accent/10"
              title={book.source || '打开阅读链接'}
            >
              {book.source || '去阅读'} <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="text-[11px] text-muted/40">暂无入口</span>
          )}
        </div>
      </div>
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
  const customFields = useDiyStore((s) => fieldsFor('books', s.fields))

  const [filter, setFilter] = useState<string>('全部')
  const [editing, setEditing] = useState<Book | null>(null)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  /** 分类改成点选后，用这个标记「正在手输新分类」，避免和已有 chip 抢选中态 */
  const [customCategory, setCustomCategory] = useState(false)
  /** 为何读文本框：跟着内容长高，避免固定高度把最后一行裁成半行 */
  const noteRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const el = noteRef.current
    if (!el) return
    el.style.height = 'auto'
    // scrollHeight 含上下 padding，边框 2px；封顶 360px 后改为内部滚动
    el.style.height = `${Math.min(el.scrollHeight + 2, 360)}px`
  }, [form.note, adding, editing])

  /** 可选分类 = 5 个内置 + 书架上已经出现过的自建分类 */
  const categoryChoices = useMemo(() => {
    const set = new Set<string>(CATEGORY_PRESETS)
    for (const b of books) set.add(bookCategory(b.category))
    return Array.from(set).sort(compareCategory)
  }, [books])

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const b of books) {
      const k = bookCategory(b.category)
      counts.set(k, (counts.get(k) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => compareCategory(a[0], b[0]))
      .map(([name, count]) => ({ name, count }))
  }, [books])

  const shown = useMemo(
    () => (filter === '全部' ? books : books.filter((b) => bookCategory(b.category) === filter)),
    [books, filter],
  )
  const grouped = useMemo(() => {
    const map = new Map<string, Book[]>()
    for (const b of shown) {
      const k = bookCategory(b.category)
      if (!map.has(k)) map.set(k, [])
      map.get(k)!.push(b)
    }
    return Array.from(map.entries()).sort((a, b) => compareCategory(a[0], b[0]))
  }, [shown])

  const linked = books.filter((b) => b.url).length

  const openAdd = () => {
    setForm({ ...EMPTY_FORM, category: filter === '全部' ? CATEGORY_PRESETS[0] : filter })
    setCustomCategory(false)
    setFormError('')
    setAdding(true)
  }
  const openEdit = (b: Book) => {
    setForm({ title: b.title, author: b.author, category: bookCategory(b.category), url: b.url, source: b.source, note: b.note, extra: b.extra ?? {} })
    setCustomCategory(false)
    setFormError('')
    setEditing(b)
  }
  const submit = () => {
    if (!form.title.trim()) { setFormError('请填写书名'); return }
    if (customCategory && !form.category.trim()) { setFormError('请填写新的分类名，或从上面选一个'); return }
    const url = form.url.trim()
    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      category: form.category.trim() || '其他',
      url,
      source: form.source.trim(),
      note: form.note.trim(),
      verified: !!url,
      extra: Object.values(form.extra).some((v) => v.trim()) ? form.extra : undefined,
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
  const formFields = (
    <div className="space-y-3.5">
      <div>
        <label className="mb-1.5 block text-[11px] text-muted">书名 *</label>
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="例如：悉达多" />
      </div>
      <div>
        <label className="mb-1.5 block text-[11px] text-muted">作者</label>
        <Input value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} placeholder="例如：赫尔曼·黑塞" />
      </div>
      <div>
        <label className="mb-1.5 block text-[11px] text-muted">分类</label>
        <div className="flex flex-wrap gap-1.5">
          {categoryChoices.map((c) => {
            const active = !customCategory && form.category === c
            return (
              <button
                key={c}
                type="button"
                onClick={() => { setCustomCategory(false); setForm({ ...form, category: c }) }}
                className={cn(
                  'focus-ring rounded-full px-2.5 py-1 text-[11px] transition-colors',
                  active
                    ? 'bg-accent/15 text-accent ring-1 ring-inset ring-accent/30'
                    : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07] hover:text-fg',
                )}
              >
                {c}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => { setCustomCategory(true); setForm({ ...form, category: '' }) }}
            className={cn(
              'focus-ring inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] transition-colors',
              customCategory
                ? 'bg-accent/15 text-accent ring-1 ring-inset ring-accent/30'
                : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07] hover:text-fg',
            )}
          >
            <Plus className="h-3 w-3" /> 新分类
          </button>
        </div>
        {customCategory && (
          <Input
            autoFocus
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="输入分类名，例如：社科"
            className="mt-2"
          />
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-[11px] text-muted">阅读链接</label>
          <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://…" />
        </div>
        <div>
          <label className="mb-1.5 block text-[11px] text-muted">来源</label>
          <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder="微信读书 / 维基文库" />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-[11px] text-muted">为何读</label>
        <Textarea
          ref={noteRef}
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
          placeholder="一句话说清这本书的价值…"
          className="!min-h-[118px] resize-none overflow-y-auto"
        />
      </div>
      {customFields.length > 0 && (
        <div className="space-y-2.5 border-t border-line/10 pt-3">
          <p className="text-[11px] font-medium text-muted">自定义字段</p>
          {customFields.map((f) => (
            <div key={f.id}>
              <label className="mb-1.5 block text-[11px] text-muted">{f.name}</label>
              <Input
                value={form.extra[f.name] ?? ''}
                onChange={(e) => setForm({ ...form, extra: { ...form.extra, [f.name]: e.target.value } })}
                placeholder={`填${f.name}`}
              />
            </div>
          ))}
        </div>
      )}
      {formError && <p className="text-xs text-danger">{formError}</p>}
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="藏书阁"
        subtitle="读过的书，和去哪里继续读"
        action={
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-3.5 w-3.5" /> 添加书籍
          </Button>
        }
      />

      {/* 书架概览 */}
      <Card className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
            <Library className="h-4 w-4 text-accent" />
            我的书架
          </h2>
          <span className="text-[11px] text-muted">{books.length} 本 · {linked} 个阅读入口</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5">
          {['全部', ...categories.map((c) => c.name)].map((n) => {
            const count = n === '全部' ? books.length : categories.find((c) => c.name === n)?.count ?? 0
            return (
              <button
                key={n}
                onClick={() => setFilter(n)}
                className={cn(
                  'focus-ring rounded-full px-2.5 py-1 text-[11px] transition-colors',
                  filter === n ? 'bg-accent/15 text-accent' : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07]',
                )}
              >
                {n} {count}
              </button>
            )
          })}
        </div>
      </Card>

      {/* 分组书架 */}
      {grouped.length === 0 ? (
        <Card><CardBody><Empty icon={<BookMarked className="h-5 w-5" />} title="书架空了" description="点右上角「添加书籍」重新收录" className="py-10" /></CardBody></Card>
      ) : (
        <div className="space-y-8">
          {grouped.map(([name, items]) => (
            <section key={name} className="space-y-3">
              <div className="flex items-center justify-between gap-3 border-b border-line/10 pb-2.5">
                <h3 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                  <span className="leading-none">{GROUP_ICON[name] || '📚'}</span>{name}
                </h3>
                <span className="rounded-full bg-fg/[0.05] px-2 py-0.5 text-[11px] text-muted">{items.length} 本</span>
              </div>
              <div className="grid items-start gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((b) => (
                  <BookCard
                    key={b.id}
                    book={b}
                    onEdit={openEdit}
                    onDelete={(b) => {
                      removeItem('books', b.id)
                      toast(`已移除《${b.title}》`)
                    }}
                    onInternal={() => { requestGxgTab('sanji'); setPage('gxg') }}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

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
    </div>
  )
}
