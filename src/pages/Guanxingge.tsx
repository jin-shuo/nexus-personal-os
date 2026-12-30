import { useEffect, useState } from 'react'
import { Sparkles, Star, ChevronDown, ZoomIn, X, ScrollText, BookOpen, ChevronsUpDown, ChevronsDownUp, MessageCircle } from 'lucide-react'
import { Card, Badge, Tabs } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { gxgPages, gxgPlain, gxgHrefKey, type GxgBlock, type GxgCard, type GxgSection } from '@/lib/gxg'
import { useAppStore } from '@/store/app'

const RICH = '[&_strong]:font-semibold [&_strong]:text-fg [&_em]:not-italic [&_em]:text-accent'

function Rich({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(RICH, 'text-[13px] leading-[1.8] text-fg/85', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

type TableBlock = Extract<GxgBlock, { type: 'table' }>

/** '12-13 周日' → '12-13'：把表里的日期对上系统日期 */
const rowDay = (s: string) => (String(s || '').match(/(\d{2}-\d{2})/) || [])[1] || ''
/** 系统当天的 MM-DD */
const todayMD = () => {
  const d = new Date()
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 今日速览：把两张逐日表里「今天」那一行摘到第一屏，不用再翻 22 行 */
function DailyDigest({ feeling, taboo }: { feeling: TableBlock; taboo: TableBlock }) {
  const dates = feeling.rows.map((r) => rowDay(r[0])).filter(Boolean)
  const today = todayMD()
  const [sel, setSel] = useState(dates.includes(today) ? today : dates[0] || '')
  const inRange = dates.includes(today)
  const fr = feeling.rows.find((r) => rowDay(r[0]) === sel) || []
  const tr = taboo.rows.find((r) => rowDay(r[0]) === sel) || []
  if (!dates.length) return null

  const fields = (head: string[], row: string[], from = 0) =>
    head.slice(from).map((h, i) => (
      <div key={h} className="flex gap-2 text-[12px] leading-6">
        <span className="w-14 shrink-0 text-muted">{h}</span>
        <Rich html={row[i + from] || '—'} className="min-w-0 flex-1 text-[12px] leading-6" />
      </div>
    ))

  return (
    <div className="rounded-2xl border border-accent/20 bg-accent/[0.045] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-[11px] font-semibold text-accent">今</span>
          <h3 className="text-sm font-semibold text-fg">今日速览</h3>
          {inRange && <Badge className="bg-emerald-500/10 text-emerald-600">就在这几天</Badge>}
        </div>
        <select
          value={sel}
          onChange={(e) => setSel(e.target.value)}
          aria-label="选择日期"
          className="focus-ring rounded-lg border border-line/20 bg-fg/[0.05] px-2.5 py-1.5 text-[12px] text-fg"
        >
          {dates.map((d) => (
            <option key={d} value={d}>{d}{d === today ? '（今天）' : ''}</option>
          ))}
        </select>
      </div>
      {!inRange && (
        <p className="mt-2 text-[11px] leading-5 text-muted">
          系统日期不在细分区间（{dates[0]} — {dates[dates.length - 1]}），当前显示 {sel}。可用上方下拉框切换。
        </p>
      )}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <div className="rounded-xl bg-fg/[0.03] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-accent/80">感情 · {sel}</p>
          <div className="mt-2.5 space-y-2">{fields(feeling.head, fr, 0)}</div>
        </div>
        <div className="rounded-xl bg-fg/[0.03] p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-accent/80">宜忌 · {sel}</p>
          <div className="mt-2.5 space-y-2">{fields(taboo.head, tr, 0)}</div>
        </div>
      </div>
    </div>
  )
}

/** 表格本体，普通表与折叠表共用 */
function TableView({ block, highlight }: { block: TableBlock; highlight?: string }) {
  return (
    <div className="-mx-1 overflow-x-auto px-1">
      <table
        className="w-full border-collapse text-[12px]"
        style={{ minWidth: Math.max(480, block.head.length * 130) }}
      >
        {block.head.length > 0 && (
          <thead>
            <tr className="border-b border-line/10 bg-fg/[0.04] text-left text-[11px] text-muted">
              {block.head.map((h, i) => <th key={i} className="whitespace-nowrap px-3.5 py-2.5 font-semibold">{h}</th>)}
            </tr>
          </thead>
        )}
        <tbody>
          {block.rows.map((row, i) => (
            <tr
              key={i}
              className={cn(
                'border-b border-line/[0.06] align-top transition-colors last:border-0 hover:bg-fg/[0.025]',
                highlight && rowDay(row[0]) === highlight && 'bg-accent/10 hover:bg-accent/[0.14]',
              )}
            >
              {row.map((cell, j) => (
                <td key={j} className={cn('px-3.5 py-2.5', j === 0 && 'font-medium text-fg')}><Rich html={cell} /></td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** 长表默认收起，点开才渲染；选中日期那行会高亮 */
function FoldableTable({ block, label, highlight }: { block: TableBlock; label: string; highlight?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-line/10 bg-fg/[0.02]">
      <button
        onClick={() => setOpen((v) => !v)}
        className="focus-ring flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-[12px] text-muted transition hover:text-fg"
      >
        <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
        <span className="min-w-0 flex-1">{label}</span>
        <span className="shrink-0 text-[11px] text-muted/70">{block.rows.length} 行 · {open ? '收起' : '展开'}</span>
      </button>
      {open && (
        <div className="border-t border-line/10 px-3.5 py-3">
          <TableView block={block} highlight={highlight} />
        </div>
      )}
    </div>
  )
}

function CardView({ item, onTab }: { item: GxgCard; onTab: (key: string) => void }) {
  const isEntry = item.type === 'entry'
  const target = gxgHrefKey(item.href)
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        {item.icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-xs font-semibold text-accent">
            {item.icon}
          </span>
        )}
        {item.title && <h3 className="min-w-0 flex-1 text-sm font-semibold leading-6 text-fg">{item.title}</h3>}
        {item.tag && <Badge className="bg-accent/10 text-accent">{item.tag}</Badge>}
      </div>
      {item.paras.length > 0 && (
        <div className="mt-1 space-y-2.5 border-t border-line/10 pt-3">
          {item.paras.map((p, i) => <Rich key={i} html={p} className="text-[12px]" />)}
        </div>
      )}
      {item.dossiers.length > 0 && (
        <div className={cn('mt-1 space-y-1.5', item.paras.length === 0 && 'border-t border-line/10 pt-3')}>
          {item.dossiers.map((d, i) => (
            <div key={i} className="flex gap-2.5 text-[12px] leading-6">
              <span className="w-11 shrink-0 text-muted/90">{d.label}</span>
              <Rich html={d.text} className="min-w-0 flex-1 text-[12px] leading-6" />
            </div>
          ))}
        </div>
      )}
      {isEntry && item.more && (
        <p className="mt-2 text-[11px] font-medium text-accent/80">{item.more}</p>
      )}
    </>
  )

  const cls = cn(
    'flex min-w-0 flex-col gap-2 rounded-2xl border border-line/10 bg-fg/[0.035] p-4 transition-colors sm:p-5',
    isEntry && 'cursor-pointer hover:border-accent/30 hover:bg-accent/[0.045]',
  )
  return isEntry ? (
    <button onClick={() => onTab(target)} className={cn(cls, 'text-left')}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function ThreadView({ block }: { block: Extract<GxgBlock, { type: 'thread' }> }) {
  const [showRaw, setShowRaw] = useState(false)
  const hasPlain = block.lines.some((l) => !!l.plain)
  return (
    <Card className="min-w-0 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        {block.title && <h3 className="text-sm font-semibold leading-6">{block.title}</h3>}
        {hasPlain && (
          <button
            onClick={() => setShowRaw((v) => !v)}
            title={showRaw ? '切回白话结论' : '展开星宫推断依据'}
            className="focus-ring shrink-0 rounded-md px-1.5 py-0.5 text-[10px] text-muted/70 transition hover:bg-fg/[0.06] hover:text-accent"
          >
            {showRaw ? '收起依据' : '看依据'}
          </button>
        )}
      </div>
      <div className="space-y-1.5">
        {block.lines.map((line, i) => (
          <div key={i} className="flex gap-2 text-[12px] leading-6">
            {line.tag && (
              <span className="shrink-0 rounded-md bg-fg/[0.06] px-1.5 py-0.5 text-[10px] leading-5 text-muted">{line.tag}</span>
            )}
            <Rich html={showRaw || !line.plain ? line.text : line.plain} className="min-w-0 flex-1" />
          </div>
        ))}
      </div>
      {block.action && (
        <div className="mt-3 rounded-xl border-l-2 border-accent/60 bg-accent/[0.05] px-3 py-2.5">
          <Rich html={block.action} className="text-[12px]" />
        </div>
      )}
    </Card>
  )
}

function RuleView({ block, compact }: { block: Extract<GxgBlock, { type: 'rule' }>; compact?: boolean }) {
  return (
    <div className={cn('flex gap-3 rounded-xl bg-fg/[0.03] p-3', !compact && 'border border-line/10 bg-transparent p-4')}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-[11px] font-semibold text-accent">
        {block.num}
      </span>
      <div className="min-w-0">
        {block.title && <p className="text-[13px] font-semibold leading-6">{block.title}</p>}
        <Rich html={block.desc} className="text-[12px]" />
      </div>
    </div>
  )
}

function BlockView({
  block,
  onTab,
  onZoom,
  palaceKey,
  palaceOpen,
  togglePalace,
}: {
  block: GxgBlock
  onTab: (key: string) => void
  onZoom: (src: string) => void
  palaceKey: string
  palaceOpen: Record<string, boolean>
  togglePalace: (key: string) => void
}) {
  switch (block.type) {
    case 'grid': {
      const cols = block.cols === 4
        ? 'sm:grid-cols-2 lg:grid-cols-4'
        : block.cols === 3
          ? 'sm:grid-cols-2 lg:grid-cols-3'
          : 'sm:grid-cols-2'
      return (
        <div className={cn('grid grid-cols-1 items-start gap-3', cols)}>
          {block.items.map((item, i) => (
            <BlockView
              key={i}
              block={item}
              onTab={onTab}
              onZoom={onZoom}
              palaceKey={`${palaceKey}-${i}`}
              palaceOpen={palaceOpen}
              togglePalace={togglePalace}
            />
          ))}
        </div>
      )
    }
    case 'card':
    case 'entry':
      return <CardView item={block} onTab={onTab} />
    case 'thread':
      return <ThreadView block={block} />
    case 'rule':
      return <RuleView block={block} compact={palaceKey.includes('-')} />
    case 'rules':
      return (
        <div className="space-y-2.5">
          {block.items.map((r, i) => <RuleView key={i} block={r} />)}
        </div>
      )
    case 'table':
      return <TableView block={block} />
    case 'palaces':
      return (
        <div className="space-y-2">
          {block.items.map((p, i) => {
            const key = `${palaceKey}-${p.name}`
            const open = !!palaceOpen[key]
            return (
              <div key={i} className="rounded-xl border border-line/10 bg-fg/[0.025]">
                <button
                  onClick={() => togglePalace(key)}
                  className="focus-ring flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-[12px] font-semibold text-accent">{p.gua}</span>
                  <span className="text-[13px] font-semibold">{p.name}</span>
                  <span className="min-w-0 flex-1 truncate text-[11px] text-muted">{p.key}</span>
                  <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
                </button>
                {open && (
                  <div className="space-y-2 border-t border-line/10 px-3.5 py-3">
                    <Rich html={p.body} className="text-[12px]" />
                    {p.jd && (
                      <div className="rounded-lg bg-accent/[0.05] px-3 py-2">
                        <Rich html={p.jd} className="text-[12px]" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )
    case 'figure':
      return (
        <figure className="min-w-0">
          <button
            onClick={() => onZoom(block.src)}
            className="focus-ring group relative block w-full overflow-hidden rounded-xl border border-line/10"
          >
            <img src={`/gxg/${block.src}`} alt={block.caption} className="mx-auto max-h-[420px] w-auto max-w-full object-contain" />
            <span className="absolute right-2 top-2 flex items-center gap-1 rounded-lg bg-bg/80 px-2 py-1 text-[10px] text-muted opacity-0 transition group-hover:opacity-100">
              <ZoomIn className="h-3 w-3" /> 放大
            </span>
          </button>
          {block.caption && <figcaption className="mt-2 text-[11px] leading-5 text-muted">{block.caption}</figcaption>}
        </figure>
      )
    case 'quote':
      return (
        <div className="rounded-2xl border-l-2 border-accent/60 bg-accent/[0.045] px-4 py-3.5">
          <Rich html={block.text} className="text-[13px] leading-7" />
          {block.src && <p className="mt-2 text-[11px] text-muted">{block.src}</p>}
        </div>
      )
    case 'poem':
      return <Rich html={block.html} className="text-center text-sm tracking-widest text-muted" />
    case 'note':
      return (
        <div className={cn(
          'rounded-xl border px-4 py-3',
          block.tone === 'warn' || block.tone === 'disclaimer'
            ? 'border-amber-500/25 bg-amber-500/[0.06]'
            : 'border-accent/20 bg-accent/[0.05]',
        )}>
          {block.label && <p className="mb-1 text-[11px] font-semibold text-muted">{block.label}</p>}
          <Rich html={block.html} className="text-[12px]" />
        </div>
      )
    case 'dossier':
      return (
        <div className="space-y-2.5 rounded-xl bg-fg/[0.035] p-4">
          {block.items.map((d, i) => (
            <div key={i} className="flex gap-3">
              <span className="w-16 shrink-0 text-[11px] leading-6 text-muted">{d.label}</span>
              <Rich html={d.text} className="min-w-0 flex-1" />
            </div>
          ))}
        </div>
      )
    default:
      return null
  }
}

/** 一节内容 = 一个可收起的抽屉：默认白话要点，想核对再展开原表/原文 */
function AccordionSection({
  index, title, gist, points, open, onToggle, showOrig, onToggleOrig,
  origBlocks, section, pageKey, onTab, onZoom, palaceOpen, togglePalace, md, dailyFeeling, dailyTaboo,
}: {
  index: number
  title: string
  gist: string
  points: string[]
  open: boolean
  onToggle: () => void
  showOrig: boolean
  onToggleOrig: () => void
  origBlocks: GxgSection['blocks']
  section: GxgSection
  pageKey: string
  onTab: (key: string) => void
  onZoom: (src: string) => void
  palaceOpen: Record<string, boolean>
  togglePalace: (key: string) => void
  md: string
  dailyFeeling?: TableBlock
  dailyTaboo?: TableBlock
}) {
  return (
    <Card className="overflow-hidden">
      <button
        onClick={onToggle}
        className="focus-ring flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-fg/[0.025] sm:px-5 sm:py-4"
      >
        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-[11px] font-semibold tabular-nums text-accent">
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[14px] font-semibold leading-6 text-fg">{title}</h3>
            {section.kicker && <span className="rounded bg-fg/[0.05] px-1.5 py-px text-[10px] text-muted/70">{section.kicker}</span>}
          </div>
          {gist && <p className="mt-0.5 line-clamp-2 text-[12px] leading-5 text-muted">{gist}</p>}
        </div>
        <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="border-t border-line/10 px-4 pb-4 pt-3.5 sm:px-5">
          <div className="space-y-2">
            {points.map((p, i) => (
              <div key={i} className="flex gap-2.5 rounded-xl bg-fg/[0.03] px-3.5 py-2.5">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                <p className="text-[13px] leading-6 text-fg/85">{p}</p>
              </div>
            ))}
          </div>

          {origBlocks.length > 0 && (
            <div className="mt-3.5">
              <button
                onClick={onToggleOrig}
                className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line/12 px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {showOrig ? '收起原文与排盘' : '看原文 / 排盘 / 表格'}
                <ChevronDown className={cn('h-3 w-3 transition-transform', showOrig && 'rotate-180')} />
              </button>
              {showOrig && (
                <div className="mt-3 space-y-3 border-t border-line/10 pt-3">
                  {origBlocks.map((block, j) => {
                    if (block === dailyFeeling) {
                      return <FoldableTable key={j} block={block} label="展开 12 月逐日全表（感情）" highlight={md} />
                    }
                    if (block === dailyTaboo) {
                      return <FoldableTable key={j} block={block} label="展开 12 月全域宜忌全表" highlight={md} />
                    }
                    // 32 行逐年大表同样收起，想查某一年再展开
                    if (pageKey === 'jyotish' && block.type === 'table' && block.head[0] === '年份 · 岁') {
                      return <FoldableTable key={j} block={block} label="展开 2027—2058 逐年走势全表" />
                    }
                    return (
                      <BlockView
                        key={j}
                        block={block}
                        onTab={onTab}
                        onZoom={onZoom}
                        palaceKey={`${pageKey}-${index}-${j}`}
                        palaceOpen={palaceOpen}
                        togglePalace={togglePalace}
                      />
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

export default function Guanxingge() {
  const [tab, setTab] = useState('index')
  const [zoom, setZoom] = useState<string | null>(null)
  const [palaceOpen, setPalaceOpen] = useState<Record<string, boolean>>({})
  // 手风琴抽屉：默认全收起，一次展开一节；「展开全部」才一次全开
  const [openIdx, setOpenIdx] = useState<number | null>(null)
  const [allOpen, setAllOpen] = useState(false)
  const [showOrig, setShowOrig] = useState<Record<number, boolean>>({})
  const [showTerms, setShowTerms] = useState(false)
  const gxgTabRequest = useAppStore((s) => s.gxgTabRequest)
  const requestGxgTab = useAppStore((s) => s.requestGxgTab)
  useEffect(() => {
    if (gxgTabRequest) {
      if (gxgPages.some((p) => p.key === gxgTabRequest)) setTab(gxgTabRequest)
      requestGxgTab(null)
    }
  }, [gxgTabRequest, requestGxgTab])
  const switchTab = (key: string) => {
    setTab(key)
    setOpenIdx(null)
    setAllOpen(false)
    setShowOrig({})
    setShowTerms(false)
  }
  const page = gxgPages.find((p) => p.key === tab) ?? gxgPages[0]
  const plain = gxgPlain[page.key]
  const tabs = gxgPages.map((p) => ({ key: p.key, label: p.label }))

  // 吠陀占星的两张 22 行逐日表：摘到首屏做「今日速览」，原表改成折叠
  const dailyFeeling = page.key === 'jyotish'
    ? (page.sections[4]?.blocks.find((b) => b.type === 'table' && b.head.includes('当天天气')) as TableBlock | undefined)
    : undefined
  const dailyTaboo = page.key === 'jyotish'
    ? (page.sections[5]?.blocks.find((b) => b.type === 'table' && b.head.includes('宜') && b.head.includes('忌')) as TableBlock | undefined)
    : undefined
  const md = todayMD()

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Sparkles className="h-5 w-5 text-accent" />
            玄学知识库
          </h1>
          <p className="mt-1 text-sm text-muted">白话解读 · 原文可展开 · 当镜子，不当铁律</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent sm:flex">
          <ScrollText className="h-3 w-3" />
          只读归档
        </span>
      </div>

      <Tabs tabs={tabs} value={tab} onChange={switchTab} />

      <Card className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/10 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{page.h1}</h2>
            {page.crumb && <p className="mt-1 text-[11px] text-muted">首页 / {page.crumb}</p>}
          </div>
          <Star className="h-4 w-4 shrink-0 text-accent/50" />
        </div>
        {plain?.intro ? (
          <p className="mt-4 flex gap-2 text-[13px] leading-6 text-fg/85">
            <MessageCircle className="mt-1 h-3.5 w-3.5 shrink-0 text-accent/70" />
            <span>{plain.intro}</span>
          </p>
        ) : page.sub ? (
          <Rich html={page.sub} className="mt-4 text-[13px]" />
        ) : null}
        {!!plain?.terms?.length && (
          <div className="mt-3.5">
            <button
              onClick={() => setShowTerms((v) => !v)}
              className="focus-ring inline-flex items-center gap-1.5 rounded-lg border border-line/12 px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
            >
              <BookOpen className="h-3.5 w-3.5" />
              名词白话对照（{plain.terms.length} 个）
              <ChevronDown className={cn('h-3 w-3 transition-transform', showTerms && 'rotate-180')} />
            </button>
            {showTerms && (
              <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                {plain.terms.map((t, i) => (
                  <div key={i} className="rounded-lg bg-fg/[0.035] px-3 py-2 text-[12px] leading-5">
                    <span className="font-medium text-accent/90">{t.term}</span>
                    <span className="mx-1.5 text-muted/40">＝</span>
                    <span className="text-fg/80">{t.plain}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {dailyFeeling && dailyTaboo && <DailyDigest feeling={dailyFeeling} taboo={dailyTaboo} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-muted">点标题展开一节，默认讲白话；要核原表、原图再点「看原文」</p>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => { setAllOpen(true); setOpenIdx(null) }}
            className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line/12 px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
          >
            <ChevronsUpDown className="h-3.5 w-3.5" /> 展开全部
          </button>
          <button
            onClick={() => { setAllOpen(false); setOpenIdx(null) }}
            className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line/12 px-2.5 py-1.5 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
          >
            <ChevronsDownUp className="h-3.5 w-3.5" /> 全部收起
          </button>
        </div>
      </div>

      <div className="space-y-2.5">
        {page.sections.map((section, i) => {
          const sp = plain?.sections[i]
          return (
            <AccordionSection
              key={i}
              index={i}
              title={sp?.title || section.title || `${page.label} · 第 ${i + 1} 节`}
              gist={sp?.gist || section.desc || ''}
              points={sp?.points || []}
              open={allOpen || openIdx === i}
              onToggle={() => {
                if (allOpen) { setAllOpen(false); setOpenIdx(i); return }
                setOpenIdx((v) => (v === i ? null : i))
              }}
              showOrig={!!showOrig[i]}
              onToggleOrig={() => setShowOrig((s) => ({ ...s, [i]: !s[i] }))}
              origBlocks={section.blocks}
              section={section}
              pageKey={page.key}
              onTab={switchTab}
              onZoom={setZoom}
              palaceOpen={palaceOpen}
              togglePalace={(key) => setPalaceOpen((s) => ({ ...s, [key]: !s[key] }))}
              md={md}
              dailyFeeling={dailyFeeling}
              dailyTaboo={dailyTaboo}
            />
          )
        })}
      </div>

      <p className="pb-2 text-center text-[11px] text-muted/60">{page.footer}</p>

      <Dialog
        open={!!zoom}
        onClose={() => setZoom(null)}
        title="排盘大图"
        width="max-w-4xl"
      >
        {zoom && <img src={`/gxg/${zoom}`} alt="排盘大图" className="mx-auto max-h-[70vh] w-auto max-w-full object-contain" />}
      </Dialog>
    </div>
  )
}
