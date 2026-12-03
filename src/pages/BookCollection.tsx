import { useState } from 'react'
import { BookOpen, ExternalLink, Library, Sparkles, Quote, ChevronDown } from 'lucide-react'
import rawBooks from '@/data/books.json'
import resources from '@/data/books-resources.json'
import { Card, Badge } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

interface Book {
  title: string
  author: string
  url?: string
  source?: string
  note?: string
  verified?: boolean
  internal?: boolean
}
interface Group {
  name: string
  count: number
  books: Book[]
}
interface BookData {
  meta: { title: string; subtitle: string; source: string; count: number; updated: string }
  insights: { n: number; title: string; text: string }[]
  footnote: string
  groups: Group[]
}

const data = rawBooks as BookData
const resourceMap = (resources as { items: Record<string, { url: string; source: string; note: string; verified: boolean; internal?: boolean }> }).items

const GROUP_ICON: Record<string, string> = {
  '心理学与自我疗愈': '🧠',
  '哲学': '🜃',
  '文学': '📖',
  '社交与实用': '🤝',
  '其他': '🧭',
  '后来读的 · 玄学延伸': '☯',
}

function BookCard({ book, onInternal }: { book: Book; onInternal: (tab: string) => void }) {
  const res = resourceMap[book.title]
  const url = res?.url || book.url
  const source = res?.source || book.source
  const note = res?.note || book.note
  const internal = res?.internal || book.internal
  const [open, setOpen] = useState(false)
  const hasNote = !!note

  return (
    <div className="group flex min-h-[76px] flex-col justify-between rounded-xl border border-line/10 bg-fg/[0.02] px-3 py-2.5 transition-colors hover:border-accent/25 hover:bg-accent/[0.035]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium leading-snug tracking-tight">{book.title}</p>
          <p className="mt-0.5 truncate text-[11px] text-muted/70">{book.author}</p>
        </div>
        {internal && (
          <Badge className="shrink-0 bg-accent/10 text-[9px] text-accent">站内</Badge>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        {hasNote && (
          <button
            onClick={() => setOpen((s) => !s)}
            className="focus-ring inline-flex items-center gap-1 rounded text-[10px] text-muted/60 transition-colors hover:text-accent"
            aria-expanded={open}
          >
            <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
            {open ? '收起' : '为何读'}
          </button>
        )}
        {url ? (
          internal ? (
            <button
              onClick={() => onInternal('sanji')}
              className="focus-ring ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-accent transition-colors hover:bg-accent/10"
            >
              <BookOpen className="h-3 w-3" /> 去阅读
            </button>
          ) : (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="focus-ring ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-accent transition-colors hover:bg-accent/10"
              title={source || '打开阅读链接'}
            >
              {source || '去阅读'} <ExternalLink className="h-3 w-3" />
            </a>
          )
        ) : (
          <span className="ml-auto text-[10px] text-muted/40">暂无公开入口</span>
        )}
      </div>
      {open && hasNote && (
        <p className="mt-2 border-t border-line/10 pt-2 text-[11px] leading-5 text-muted/80">{note}</p>
      )}
    </div>
  )
}

export default function BookCollection({ onInternal }: { onInternal: (tab: string) => void }) {
  const [filter, setFilter] = useState<string>('全部')
  const names = ['全部', ...data.groups.map((g) => g.name)]
  const shown = filter === '全部' ? data.groups : data.groups.filter((g) => g.name === filter)
  const linked = Object.values(resourceMap).filter((r) => r.url).length

  return (
    <div className="space-y-6">
      {/* 书架概览 */}
      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Library className="h-5 w-5 text-accent" />
              {data.meta.title}
            </h2>
            <p className="mt-1 text-[12px] text-muted">{data.meta.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-accent/10 text-accent">{data.meta.count} 本</Badge>
            <Badge className="bg-fg/[0.04] text-muted">{linked} 个阅读入口</Badge>
          </div>
        </div>
        <div className="mt-4 rounded-lg border border-line/10 bg-fg/[0.02] px-3.5 py-2.5 text-[11px] leading-5 text-muted/80">
          <Quote className="mr-1.5 inline h-3 w-3 text-accent/60" />
          {data.meta.source}
        </div>
        {/* 分类筛选 */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {names.map((n) => (
            <button
              key={n}
              onClick={() => setFilter(n)}
              className={cn(
                'focus-ring rounded-full px-2.5 py-1 text-[11px] transition-colors',
                filter === n ? 'bg-accent/15 text-accent' : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07]',
              )}
            >
              {n === '全部' ? `全部 ${data.meta.count}` : `${n} ${data.groups.find((g) => g.name === n)?.count ?? ''}`}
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
          {data.insights.map((it) => (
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
      {shown.map((g) => (
        <section key={g.name} className="space-y-3">
          <div className="flex items-baseline justify-between border-b border-line/10 pb-2">
            <h3 className="text-sm font-semibold tracking-tight">
              <span className="mr-2">{GROUP_ICON[g.name] || '📚'}</span>{g.name}
            </h3>
            <span className="text-[10px] text-muted/60">{g.books.length} 本</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {g.books.map((b) => <BookCard key={b.title} book={b} onInternal={onInternal} />)}
          </div>
        </section>
      ))}

      {/* 档案原话注脚 */}
      <div className="rounded-xl border border-accent/15 bg-accent/[0.04] px-4 py-3">
        <p className="text-[11px] leading-6 text-muted/85">
          <span className="font-semibold text-accent/80">档案原话 · </span>{data.footnote}
        </p>
      </div>
      <p className="pb-2 text-center text-[10px] text-muted/50">
        书目源自记忆档案 8.12 节 · 阅读入口为公开正版渠道或站内全文 · 更新于 {data.meta.updated}
      </p>
    </div>
  )
}
