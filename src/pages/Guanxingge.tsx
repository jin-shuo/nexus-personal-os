import { useEffect, useState } from 'react'
import { Sparkles, Star, ChevronDown, ZoomIn, X, ScrollText } from 'lucide-react'
import { Card, Badge, Tabs } from '@/components/ui/primitives'
import { Dialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { gxgPages, gxgHrefKey, type GxgBlock, type GxgCard } from '@/lib/gxg'
import Sanji from '@/pages/Sanji'
import { useAppStore } from '@/store/app'

const RICH = '[&_strong]:font-semibold [&_strong]:text-fg [&_em]:not-italic [&_em]:text-accent'

function Rich({ html, className }: { html: string; className?: string }) {
  return (
    <div
      className={cn(RICH, 'text-[13px] leading-7 text-fg/85', className)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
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
        {item.tag && <Badge className="bg-accent/10 text-accent">{item.tag}</Badge>}
      </div>
      {item.title && <h3 className="text-sm font-semibold leading-6 text-fg">{item.title}</h3>}
      {item.paras.map((p, i) => <Rich key={i} html={p} className="mt-1" />)}
      {item.dossiers.length > 0 && (
        <div className="space-y-2.5 border-t border-line/10 pt-3">
          {item.dossiers.map((d, i) => (
            <div key={i} className="flex gap-3">
              <span className="w-12 shrink-0 text-[11px] leading-6 text-muted">{d.label}</span>
              <Rich html={d.text} className="min-w-0 flex-1" />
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
    'flex min-w-0 flex-col gap-2 rounded-2xl border border-line/10 bg-fg/[0.025] p-4 transition-colors',
    isEntry && 'cursor-pointer hover:border-accent/30 hover:bg-accent/[0.045]',
  )
  return isEntry ? (
    <button onClick={() => onTab(target)} className={cn(cls, 'text-left')}>{body}</button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

function ThreadView({ block }: { block: Extract<GxgBlock, { type: 'thread' }> }) {
  return (
    <Card className="min-w-0 p-4">
      {block.title && <h3 className="mb-3 text-sm font-semibold leading-6">{block.title}</h3>}
      <div className="space-y-1.5">
        {block.lines.map((line, i) => (
          <div key={i} className="flex gap-2 text-[12px] leading-6">
            {line.tag && (
              <span className="shrink-0 rounded-md bg-fg/[0.06] px-1.5 py-0.5 text-[10px] leading-5 text-muted">{line.tag}</span>
            )}
            <Rich html={line.text} className="min-w-0 flex-1" />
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
        <div className={cn('grid grid-cols-1 gap-3', cols)}>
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
      return (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[480px] border-collapse text-[12px]">
            {block.head.length > 0 && (
              <thead>
                <tr className="border-b border-line/10 text-left text-[11px] text-muted">
                  {block.head.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 font-medium">{h}</th>)}
                </tr>
              </thead>
            )}
            <tbody>
              {block.rows.map((row, i) => (
                <tr key={i} className="border-b border-line/[0.06] align-top last:border-0">
                  {row.map((cell, j) => (
                    <td key={j} className="px-3 py-2.5"><Rich html={cell} /></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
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

export default function Guanxingge() {
  const [tab, setTab] = useState('index')
  const [zoom, setZoom] = useState<string | null>(null)
  const [palaceOpen, setPalaceOpen] = useState<Record<string, boolean>>({})
  const gxgTabRequest = useAppStore((s) => s.gxgTabRequest)
  const requestGxgTab = useAppStore((s) => s.requestGxgTab)
  useEffect(() => {
    if (gxgTabRequest) { setTab(gxgTabRequest); requestGxgTab(null) }
  }, [gxgTabRequest, requestGxgTab])
  const page = gxgPages.find((p) => p.key === tab) ?? gxgPages[0]
  const tabs = [...gxgPages.map((p) => ({ key: p.key, label: p.label })), { key: 'sanji', label: '倪师三纪' }]

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Sparkles className="h-5 w-5 text-accent" />
            玄学知识库
          </h1>
          <p className="mt-1 text-sm text-muted">命理档案 · 藏书阁 · 当镜子，不当铁律</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent sm:flex">
          <ScrollText className="h-3 w-3" />
          只读归档
        </span>
      </div>

      <Tabs
        tabs={tabs}
        value={tab}
        onChange={setTab}
      />

      {tab === 'sanji' ? <Sanji /> : (
      <>
      <Card className="p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/10 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{page.h1}</h2>
            {page.crumb && <p className="mt-1 text-[11px] text-muted">首页 / {page.crumb}</p>}
          </div>
          <Star className="h-4 w-4 shrink-0 text-accent/50" />
        </div>
        {page.sub && <Rich html={page.sub} className="mt-4 text-[13px]" />}
      </Card>

      <div className="space-y-7">
        {page.sections.map((section, i) => (
          <section key={i} className="space-y-3.5">
            {(section.kicker || section.title || section.desc) && (
              <div className="space-y-1.5">
                {section.kicker && (
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent/70">{section.kicker}</p>
                )}
                {section.title && <h2 className="text-base font-semibold tracking-tight">{section.title}</h2>}
                {section.desc && <Rich html={section.desc} className="text-[12px] text-muted" />}
              </div>
            )}
            <div className="space-y-3">
              {section.blocks.map((block, j) => (
                <BlockView
                  key={j}
                  block={block}
                  onTab={setTab}
                  onZoom={setZoom}
                  palaceKey={`${page.key}-${i}-${j}`}
                  palaceOpen={palaceOpen}
                  togglePalace={(key) => setPalaceOpen((s) => ({ ...s, [key]: !s[key] }))}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="pb-2 text-center text-[11px] text-muted/60">{page.footer}</p>
      </>
      )}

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
