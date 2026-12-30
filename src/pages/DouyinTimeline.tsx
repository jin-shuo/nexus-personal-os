import { useMemo, useState, useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  Video, Search, Sparkles, ChevronDown, Clock3, ListFilter, Zap, Layers,
  ThumbsUp, MessageSquare, Star, Share2, ExternalLink, Film, Timer, Gauge,
  CalendarDays, ChevronLeft, ChevronRight, RotateCcw,
} from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import { Card, Empty } from '@/components/ui/primitives'
import { BlurFade } from '@/components/magic/blur-fade'
import { NumberTicker } from '@/components/magic/number-ticker'
import { useAppStore } from '@/store/app'
import { cn } from '@/lib/utils'
import { loadDouyinItems, loadDouyinInsights, douyinDays, injectedDeep, fmtDuration, type DouyinDay, type DouyinItem, type VideoInsight } from '@/lib/douyin'

const TIER_COLOR: Record<string, string> = {
  吸收: 'bg-accent/70',
  消遣: 'bg-amber-400/80',
  噪音: 'bg-danger/70',
  未分类: 'bg-muted/40',
}

function fmtClock(sec: number | null): string {
  if (sec == null) return '—'
  // 停留是从相邻两条观看时刻推导的，天然带小数；先取整再拆分钟，避免出现 2m16.900000000000006s
  const s = Math.round(sec)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  const r = s % 60
  return r ? `${m}m${r}s` : `${m}m`
}

function ItemRow({ item, insight }: { item: DouyinItem; insight?: VideoInsight }) {
  const interactions = item.digg + item.comment + item.collect + item.share
  const [openInsight, setOpenInsight] = useState(false)
  return (
    <div className="group flex gap-2.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-fg/[0.035]">
      <span className="mt-1 w-9 shrink-0 font-mono text-[10px] text-muted/70">{item.watchedAt}</span>
      <span className={cn('mt-[6px] h-1.5 w-1.5 shrink-0 rounded-full', TIER_COLOR[item.tier] || 'bg-muted/40')} title={item.tier || '未分类'} />
      <div className="min-w-0 flex-1">
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="focus-ring line-clamp-2 block text-[12px] leading-5 text-fg/90 hover:text-accent"
          title={`${item.title}\n点击打开原视频`}
        >
          {item.title}
        </a>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted/80">
          <span className="font-medium text-fg/70">{item.author}</span>
          {item.category && item.category !== '未分类' && <span>· {item.category}</span>}
          {item.tier && <span className={cn('rounded-full px-1.5 py-px', item.tier === '吸收' ? 'bg-accent/10 text-accent' : 'bg-fg/[0.06]')}>{item.tier}</span>}
          <span className="inline-flex items-center gap-0.5"><Timer className="h-2.5 w-2.5" />{fmtClock(item.dwell)}</span>
          <span className="inline-flex items-center gap-0.5"><Film className="h-2.5 w-2.5" />{item.duration}s</span>
          {interactions > 0 && (
            <span className="inline-flex flex-wrap items-center gap-x-1.5">
              <span className="inline-flex items-center gap-0.5"><ThumbsUp className="h-2.5 w-2.5" />{item.digg}</span>
              <span className="inline-flex items-center gap-0.5"><MessageSquare className="h-2.5 w-2.5" />{item.comment}</span>
              <span className="inline-flex items-center gap-0.5"><Star className="h-2.5 w-2.5" />{item.collect}</span>
              <span className="inline-flex items-center gap-0.5"><Share2 className="h-2.5 w-2.5" />{item.share}</span>
            </span>
          )}
        </div>
        {item.tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {item.tags.map((t) => (
              <span key={t} className="rounded bg-fg/[0.05] px-1.5 py-px text-[10px] text-muted/70">#{t}</span>
            ))}
          </div>
        )}
        {insight && (
          <div className="mt-1.5">
            <p className="text-[11px] leading-5 text-fg/80">
              <span className="mr-1 font-medium text-accent/80">主旨</span>{insight.gist}
            </p>
            <button
              onClick={() => setOpenInsight((v) => !v)}
              className="focus-ring mt-0.5 inline-flex items-center gap-1 rounded text-[10px] text-muted/70 transition-colors hover:text-accent"
            >
              {openInsight ? '收起解析' : '查看解析'}
              <ChevronDown className={cn('h-3 w-3 transition-transform', openInsight && 'rotate-180')} />
            </button>
            {openInsight && (
              <div className="mt-1.5 rounded-lg border border-line/10 bg-fg/[0.025] px-2.5 py-2">
                <p className="text-[11px] leading-6 text-fg/75">{insight.analysis}</p>
                <p className="mt-1.5 text-[9px] leading-4 text-muted/60">解析基于标题与标签推断，仅供参考</p>
              </div>
            )}
          </div>
        )}
      </div>
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className="focus-ring mt-0.5 shrink-0 rounded-lg p-1.5 text-muted/50 transition-colors hover:bg-fg/[0.06] hover:text-accent"
        title="打开原视频"
      >
        <ExternalLink className="h-3.5 w-3.5" />
      </a>
    </div>
  )
}

function ScoreBadge({ day }: { day: DouyinDay }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium"
      style={{
        color: day.gradeColor || 'rgb(var(--accent))',
        backgroundColor: `${day.gradeColor || '#3478f6'}1f`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {day.grade || '未评级'}
    </span>
  )
}

function MiniStat({ label, value, hint, format }: {
  label: string
  value: string | number
  hint?: string
  /** 数字值的格式化，例如 fmtDuration / v => `${v}%` */
  format?: (v: number) => string
}) {
  return (
    <div className="rounded-xl bg-fg/[0.035] px-3 py-2.5">
      <p className="text-[10px] leading-4 text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums text-fg">
        {typeof value === 'number' ? <NumberTicker value={value} format={format} /> : value}
      </p>
      {hint && <p className="mt-0.5 text-[10px] leading-4 text-muted/70">{hint}</p>}
    </div>
  )
}

function HeatStrip({ heat }: { heat: number[] }) {
  if (!heat.length) return null
  const max = Math.max(...heat, 1)
  return (
    <div>
      <p className="mb-2 text-[11px] text-muted">24 小时注意力热力（每格 30 分钟）</p>
      <div className="flex h-5 gap-[2px] overflow-hidden rounded-md">
        {heat.map((v, i) => (
          <span
            key={i}
            className="min-w-0 flex-1 rounded-[2px]"
            style={{ backgroundColor: v > 0 ? `rgb(var(--accent) / ${0.15 + (v / max) * 0.75})` : 'rgb(var(--fg) / 0.05)' }}
            title={`${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'} · ${v} 分钟`}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted/60">
        <span>00:00</span><span>12:00</span><span>23:30</span>
      </div>
    </div>
  )
}

/** 「深度吸收」索引条目：由 scripts/sync-douyin.mjs 产出，只含吸收类且停留达 20 秒的视频 */
interface DeepItem {
  date: string
  watchedAt: string
  title: string
  author: string
  url: string
  category: string
  dwell: number
  duration: number
  /** 图文没有片长，停留即阅读时长；不能拿它算「看完比例」 */
  isNote?: boolean
}

const DEEP_PREVIEW = 8

function DeepRow({ item, first }: { item: DeepItem; first: boolean }) {
  /** dwell 到片长的比例，一眼看出「是看完了还是只蹭了几眼」；超过片长按 100% 封顶 */
  const hasDur = !item.isNote && item.duration > 0
  const pct = hasDur ? Math.min(100, Math.round((item.dwell / item.duration) * 100)) : 0
  return (
    <div className={cn('group flex gap-2.5 px-2 py-2.5 transition-colors hover:bg-fg/[0.035]', !first && 'border-t border-line/[0.07]')}>
      <div className="flex w-11 shrink-0 flex-col items-center pt-0.5">
        <span className="font-mono text-[10px] tabular-nums text-muted/70">{item.date.slice(5)}</span>
        <span className="mt-0.5 font-mono text-[9px] tabular-nums text-muted/45">{item.watchedAt}</span>
      </div>
      <div className="min-w-0 flex-1">
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="focus-ring line-clamp-2 text-[12px] leading-5 text-fg/90 hover:text-accent"
          title={`${item.title}\n点击打开原视频`}
        >
          {item.title}
        </a>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted/80">
          <span className="font-medium text-fg/70">{item.author}</span>
          {item.category && <span className="rounded-full bg-fg/[0.05] px-1.5 py-px">{item.category}</span>}
          {item.isNote && <span className="rounded-full bg-fg/[0.05] px-1.5 py-px text-muted/70">图文</span>}
          <span className="inline-flex items-center gap-0.5"><Timer className="h-2.5 w-2.5" />停留 {fmtClock(item.dwell)}</span>
          {hasDur && <span className="inline-flex items-center gap-0.5"><Film className="h-2.5 w-2.5" />片长 {fmtClock(item.duration)}</span>}
        </div>
        <div className="mt-1.5 flex h-3 items-center gap-2">
          {hasDur ? (
            <>
              <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
                <div className="h-full rounded-full bg-accent/60" style={{ width: `${Math.max(2, pct)}%` }} />
              </div>
              <span className="w-16 shrink-0 text-right text-[9px] tabular-nums text-muted/60">看完 {pct}%</span>
            </>
          ) : (
            <>
              <span className="h-px min-w-0 flex-1 bg-line/15" />
              <span className="w-16 shrink-0 text-right text-[9px] text-muted/45">{item.isNote ? '图文阅读' : '片长未知'}</span>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * 深度吸收：跨天把「吸收类 + 停留达阈值」的视频单独抽出来内嵌在页面里。
 * 索引是单独文件，用动态 import 取（独立 chunk），不拖首屏、也不加载全部按天明细。
 */
function DeepAbsorb({ year, month, day }: { year: string; month: string; day: string }) {
  const [items, setItems] = useState<DeepItem[] | null>(null)
  const [cat, setCat] = useState('全部')
  const [showAll, setShowAll] = useState(false)
  const [failed, setFailed] = useState(false)
  const filterActive = !!(year || month || day)

  useEffect(() => {
    let alive = true
    // 桌面版已把本地 deep.json 预取进来了，优先用它；网页版才去拿打包的 chunk
    if (injectedDeep) {
      setItems(injectedDeep as DeepItem[])
      return () => { alive = false }
    }
    import('../data/douyin/deep.json')
      .then((m) => { if (alive) setItems(Array.isArray(m.default) ? (m.default as DeepItem[]) : []) })
      .catch(() => { if (alive) { setFailed(true); setItems([]) } })
    return () => { alive = false }
  }, [])

  // 先按页面上方的年/月/日筛选收窄范围，分类计数、平均停留与列表都跟着走
  const scoped = useMemo(() => {
    if (!items) return [] as DeepItem[]
    if (!filterActive) return items
    return items.filter((it) =>
      (!year || it.date.slice(0, 4) === year) &&
      (!month || it.date.slice(5, 7) === month) &&
      (!day || it.date.slice(8, 10) === day),
    )
  }, [items, year, month, day, filterActive])

  const cats = useMemo(() => {
    const map = new Map<string, number>()
    for (const it of scoped) {
      if (!it.category) continue
      map.set(it.category, (map.get(it.category) || 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [scoped])

  const activeCat = cat === '全部' || cats.some(([name]) => name === cat) ? cat : '全部'
  const list = useMemo(
    () => (activeCat === '全部' ? scoped : scoped.filter((it) => it.category === activeCat)),
    [scoped, activeCat],
  )
  const dayCount = useMemo(() => new Set(scoped.map((it) => it.date)).size, [scoped])
  const avg = scoped.length ? Math.round(scoped.reduce((s, x) => s + x.dwell, 0) / scoped.length) : 0
  const shown = showAll ? list : list.slice(0, DEEP_PREVIEW)

  // 换了时间范围就收起展开态，避免还停留在旧的「展开全部」
  useEffect(() => { setShowAll(false) }, [year, month, day])

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Gauge className="h-4 w-4 text-accent" /> 深度吸收
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted/80">
              {items === null
                ? '正在读取…'
                : `${filterActive ? '筛选范围内 · ' : ''}吸收类且停留 ≥ 20 秒，共 ${scoped.length} 条${dayCount ? `，来自 ${dayCount} 天` : ''}`}
            </p>
          </div>
          {!!avg && (
            <span className="rounded-full bg-accent/10 px-2.5 py-1 text-[10px] text-accent">平均停留 {avg} 秒</span>
          )}
        </div>
        {cats.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[{ name: '全部', n: scoped.length }, ...cats.map(([name, n]) => ({ name, n }))].map((c) => (
              <button
                key={c.name}
                onClick={() => { setCat(c.name); setShowAll(false) }}
                className={cn(
                  'focus-ring rounded-full px-2.5 py-1 text-[10px] transition-colors',
                  activeCat === c.name
                    ? 'bg-accent/15 text-accent ring-1 ring-inset ring-accent/25'
                    : 'bg-fg/[0.04] text-muted hover:bg-fg/[0.07] hover:text-fg',
                )}
              >
                {c.name} <span className="tabular-nums opacity-60">{c.n}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {failed ? (
        <p className="px-4 py-8 text-center text-[11px] text-muted">深度吸收索引还没生成，下次同步后再来</p>
      ) : items === null ? (
        <p className="px-4 py-8 text-center text-[11px] text-muted">正在加载…</p>
      ) : list.length === 0 ? (
        <p className="px-4 py-8 text-center text-[11px] text-muted">{filterActive ? '这个时间段还没有深度吸收的内容' : '这一类还没有深度吸收的内容'}</p>
      ) : (
        <>
          <div className={cn('px-2 sm:px-3', showAll && 'max-h-[520px] overflow-y-auto')}>
            {shown.map((it, i) => <DeepRow key={`${it.url}-${i}`} item={it} first={i === 0} />)}
          </div>
          {list.length > DEEP_PREVIEW && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className="focus-ring flex w-full items-center justify-center gap-1 border-t border-line/10 py-2 text-[11px] text-muted transition-colors hover:bg-fg/[0.03] hover:text-fg"
            >
              {showAll ? '收起' : `展开全部 ${list.length} 条`}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', showAll && 'rotate-180')} />
            </button>
          )}
        </>
      )}
    </Card>
  )
}

function DayBlock({
  day,
  expanded,
  onToggle,
  itemsOpen,
  onToggleItems,
}: {
  day: DouyinDay
  expanded: boolean
  onToggle: () => void
  itemsOpen: boolean
  onToggleItems: () => void
}) {
  const totalTier = day.tiers.reduce((s, t) => s + t.minutes, 0) || 1
  const [items, setItems] = useState<DouyinItem[] | null>(null)
  const [insights, setInsights] = useState<Record<string, VideoInsight>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [itemQuery, setItemQuery] = useState('')
  const [loadKey, setLoadKey] = useState(0)
  const loadingRef = useRef(false)

  // 展开时才拉当天明细，避免一次性加载全部；解析数据与明细并行加载
  useEffect(() => {
    if (!itemsOpen || items !== null || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    setError('')
    loadDouyinInsights(day.date).then(setInsights)
    loadDouyinItems(day.date)
      .then((v) => { setItems(v) })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : '明细加载失败')
      })
      .finally(() => { loadingRef.current = false; setLoading(false) })
  }, [itemsOpen, items, day.date, loadKey])

  const shownItems = useMemo(() => {
    if (!items) return []
    const q = itemQuery.trim().toLowerCase()
    if (!q) return items
    return items.filter((it) =>
      it.title.toLowerCase().includes(q) ||
      it.author.toLowerCase().includes(q) ||
      it.category.toLowerCase().includes(q) ||
      it.tags.some((t) => t.toLowerCase().includes(q)),
    )
  }, [items, itemQuery])

  return (
    <div className="relative pl-9 sm:pl-12">
      <span className="absolute -bottom-4 left-[16px] top-0 w-px bg-line/15 sm:left-[21px]" />
      <span className="absolute left-[10px] top-5 h-3 w-3 rounded-full border-2 border-bg bg-accent/60 sm:left-[15px] sm:h-3.5 sm:w-3.5" />
      <Card className="min-w-0 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line/10 pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-semibold tracking-tight tabular-nums">{day.date}</h3>
              <span className="text-xs text-muted">{day.week}</span>
              <ScoreBadge day={day} />
            </div>
            <p className="mt-1.5 text-[11px] leading-5 text-muted/80">
              {day.itemCount ? `${day.itemCount} 条视频明细 · 含标题、作者与链接` : '只读汇总'}
            </p>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold tabular-nums text-fg">
              <NumberTicker value={day.score} />
            </span>
            <span className="text-[11px] text-muted">综合分</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <MiniStat label="观看条数" value={day.totalItems} hint={`${day.sessions} 段连续观看`} />
          <MiniStat label="实际时长" value={day.totalMinutes} format={fmtDuration} hint={`深看 ${day.deepMinutes} 分钟`} />
          <MiniStat label="中位停留" value={day.medianDwell} format={(v) => `${Number(v.toFixed(1))}s`} hint={`最长专注 ${day.longestSession} 分钟`} />
          <MiniStat label="3 秒划走" value={day.swipeRate} format={(v) => `${Math.round(v)}%`} />
        </div>

        {day.summary.length > 0 && (
          <div className="mt-4 space-y-2">
            {day.summary.map((line, i) => (
              <div key={i} className="flex gap-2.5 rounded-xl bg-fg/[0.035] px-3.5 py-2">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                <p className="text-[12px] leading-6 text-fg/85">{line}</p>
              </div>
            ))}
          </div>
        )}

        {day.categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {day.categories.slice(0, 6).map((c) => (
              <span key={c.name} className="rounded-full bg-fg/[0.05] px-2.5 py-1 text-[11px] text-muted">
                {c.name} · {c.minutes} 分
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          {!!day.itemCount && (
            <button
              onClick={onToggleItems}
              className="focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line/10 py-2 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
            >
              {itemsOpen ? '收起视频明细' : `视频明细（${day.itemCount} 条）`}
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', itemsOpen && 'rotate-180')} />
            </button>
          )}
          <button
            onClick={onToggle}
            className="focus-ring flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line/10 py-2 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
          >
            {expanded ? '收起层级与热力' : '层级分布与热力'}
            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', expanded && 'rotate-180')} />
          </button>
        </div>

        {itemsOpen && (
          <div className="mt-4 space-y-2.5 border-t border-line/10 pt-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted/60" />
              <input
                value={itemQuery}
                onChange={(e) => setItemQuery(e.target.value)}
                placeholder="按标题、作者、分类或话题筛选当天视频…"
                className="focus-ring w-full rounded-xl border border-line/15 bg-card/60 py-2 pl-[34px] pr-3 text-[12px] text-fg placeholder:text-muted/60"
              />
            </div>
            {error ? (
              <div className="rounded-xl bg-danger/[0.06] px-3.5 py-3 text-center">
                <p className="text-[11px] leading-5 text-danger">明细加载失败：{error}</p>
                <button
                  onClick={() => setLoadKey((k) => k + 1)}
                  className="focus-ring mt-2 rounded-lg border border-line/15 px-3 py-1 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
                >
                  重试
                </button>
              </div>
            ) : loading && items === null ? (
              <p className="py-6 text-center text-[11px] text-muted">正在加载当天明细…</p>
            ) : items && items.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted">当天没有视频明细</p>
            ) : shownItems.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted">没有匹配的视频</p>
            ) : (
              <div className="max-h-[420px] space-y-0.5 overflow-y-auto pr-1">
                {shownItems.map((it, i) => {
                  // 用原始数组里的序号查解析（筛选后 shownItems 的索引会变）
                  const origIdx = items ? items.indexOf(it) : -1
                  const insight = origIdx >= 0 ? insights[`${day.date}|${origIdx + 1}`] : undefined
                  return <ItemRow key={`${it.url}-${i}`} item={it} insight={insight} />
                })}
              </div>
            )}
          </div>
        )}

        {expanded && (
          <div className="mt-4 space-y-4 border-t border-line/10 pt-4">
            <div>
              <p className="mb-2.5 text-[11px] text-muted">时间投向（按层级）</p>
              <div className="space-y-2">
                {day.tiers.map((t) => (
                  <div key={t.name} className="flex items-center gap-3">
                    <span className="w-14 shrink-0 text-[11px] text-muted">{t.name}</span>
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
                      <div
                        className="h-full rounded-full bg-accent/70"
                        style={{ width: `${Math.max(2, (t.minutes / totalTier) * 100)}%` }}
                      />
                    </div>
                    <span className="w-14 shrink-0 text-right text-[11px] tabular-nums text-muted">{t.minutes} 分</span>
                  </div>
                ))}
              </div>
            </div>
            <HeatStrip heat={day.heat} />
          </div>
        )}
      </Card>
    </div>
  )
}

/** 年/月/日三个下拉的紧凑样式，跟页面里的小圆角控件保持一致 */
const dateSelectCls =
  'focus-ring appearance-none rounded-lg border border-line/15 bg-card/60 py-1.5 pl-2.5 pr-7 text-[12px] text-fg transition-colors hover:border-line/25 focus:border-accent/60'

function DateSelect({
  value, onChange, label, children,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  children: ReactNode
}) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={dateSelectCls}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted/70" />
    </div>
  )
}

/** 指定年份下有哪些月份（yy 为空表示不限年份） */
function monthsOf(year: string): string[] {
  const set = new Set<string>()
  for (const d of douyinDays) {
    if (year && d.date.slice(0, 4) !== year) continue
    set.add(d.date.slice(5, 7))
  }
  return [...set].sort().reverse()
}

/** 指定年/月下有哪些「日」（空表示不限） */
function daysOf(year: string, month: string): string[] {
  const set = new Set<string>()
  for (const d of douyinDays) {
    if (year && d.date.slice(0, 4) !== year) continue
    if (month && d.date.slice(5, 7) !== month) continue
    set.add(d.date.slice(8, 10))
  }
  return [...set].sort().reverse()
}

export default function DouyinTimeline() {
  const theme = useAppStore((s) => s.theme)
  const [query, setQuery] = useState('')
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [itemsOpen, setItemsOpen] = useState<Record<string, boolean>>({})
  // 时间筛选：'' 表示不限，逐级收窄（年 → 月 → 日）
  const [year, setYear] = useState('')
  const [month, setMonth] = useState('')
  const [day, setDay] = useState('')

  const years = useMemo(() => [...new Set(douyinDays.map((d) => d.date.slice(0, 4)))].sort().reverse(), [])
  const months = useMemo(() => monthsOf(year), [year])
  const dayOptions = useMemo(() => daysOf(year, month), [year, month])
  const filterActive = !!(year || month || day)

  /** 全部有记录的日期，升序；按天切换时在整条时间线上前后挪 */
  const allDates = useMemo(() => douyinDays.map((d) => d.date).sort(), [])
  /** 当前选中的完整日期（年/月可能没选满，所以按已选条件找第一条命中的） */
  const curDate = useMemo(() => {
    if (!day) return ''
    return allDates.find((d) =>
      (!year || d.slice(0, 4) === year) &&
      (!month || d.slice(5, 7) === month) &&
      d.slice(8, 10) === day) || ''
  }, [allDates, year, month, day])

  const changeYear = (v: string) => {
    setYear(v)
    // 换了年，原来选的月/日在新范围里不存在就往上收
    const nextMonths = monthsOf(v)
    if (month && !nextMonths.includes(month)) {
      setMonth('')
      if (day && !daysOf(v, '').includes(day)) setDay('')
    } else if (day && !daysOf(v, month).includes(day)) {
      setDay('')
    }
  }
  const changeMonth = (v: string) => {
    setMonth(v)
    if (day && !daysOf(year, v).includes(day)) setDay('')
  }
  /** 按天切换：在全部有记录的日期里前后挪一天，跨月/跨年时把年月一起带上 */
  const stepDay = (dir: -1 | 1) => {
    if (!curDate) return
    const idx = allDates.indexOf(curDate)
    const next = allDates[idx + dir]
    if (!next) return
    setYear(next.slice(0, 4))
    setMonth(next.slice(5, 7))
    setDay(next.slice(8, 10))
  }
  const resetFilter = () => { setYear(''); setMonth(''); setDay('') }

  const rangeDays = useMemo(
    () => douyinDays.filter((d) =>
      (!year || d.date.slice(0, 4) === year) &&
      (!month || d.date.slice(5, 7) === month) &&
      (!day || d.date.slice(8, 10) === day)),
    [year, month, day],
  )

  const days = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rangeDays
    return rangeDays.filter((d) =>
      d.date.includes(q) ||
      d.grade.toLowerCase().includes(q) ||
      d.summary.some((s) => s.toLowerCase().includes(q)) ||
      d.categories.some((c) => c.name.toLowerCase().includes(q)),
    )
  }, [query, rangeDays])

  const groups = useMemo(() => {
    const map = new Map<string, DouyinDay[]>()
    for (const d of days) {
      const key = d.date.slice(0, 7)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(d)
    }
    return [...map.entries()]
  }, [days])

  // 顶部四张卡跟着时间筛选走，筛选后看到的就是这段时间自己的数
  const totals = useMemo(() => {
    const all = rangeDays
    const minutes = all.reduce((s, d) => s + d.totalMinutes, 0)
    const score = all.length ? Math.round(all.reduce((s, d) => s + d.score, 0) / all.length) : 0
    return { count: all.length, minutes, score, latest: all[0]?.date || '' }
  }, [rangeDays])

  const curPos = curDate ? allDates.indexOf(curDate) : -1

  const chartData = useMemo(() => days.slice().reverse().map((d) => ({
    date: d.date.slice(5), score: d.score,
  })), [days])

  const tickColor = theme === 'dark' ? '#9CA3AF' : '#777D87'
  const gridColor = theme === 'dark' ? 'rgba(245,245,247,0.07)' : 'rgba(23,23,23,0.06)'

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <Video className="h-5 w-5 text-accent" />
            抖音时间线总览
          </h1>
          <p className="mt-1 text-sm text-muted">与每日归档同源 · 按日汇总 · 含视频标题、作者与链接</p>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent sm:flex">
          <Sparkles className="h-3 w-3" />
          自动同步
        </span>
      </div>

      {douyinDays.length === 0 ? (
        <Card className="px-6 py-16 text-center">
          <Video className="mx-auto h-8 w-8 text-muted/50" />
          <p className="mt-3 text-sm text-muted">还没有抖音数据。注意力账本跑过一次后，这里会按日期自动出现。</p>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line/10 bg-card/50 px-3 py-2.5">
            <span className="mr-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <CalendarDays className="h-3.5 w-3.5 text-accent/80" /> 时间筛选
            </span>
            <DateSelect label="按年份筛选" value={year} onChange={changeYear}>
              <option value="">全部年份</option>
              {years.map((y) => <option key={y} value={y}>{y} 年</option>)}
            </DateSelect>
            <DateSelect label="按月份筛选" value={month} onChange={changeMonth}>
              <option value="">全部月份</option>
              {months.map((m) => <option key={m} value={m}>{Number(m)} 月</option>)}
            </DateSelect>
            <DateSelect label="按日期筛选" value={day} onChange={setDay}>
              <option value="">全部日期</option>
              {dayOptions.map((d) => <option key={d} value={d}>{Number(d)} 日</option>)}
            </DateSelect>
            {day && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => stepDay(-1)}
                  disabled={curPos <= 0}
                  title="前一天"
                  className="focus-ring inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line/15 text-muted transition-colors hover:bg-fg/[0.05] hover:text-fg disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => stepDay(1)}
                  disabled={curPos < 0 || curPos >= allDates.length - 1}
                  title="后一天"
                  className="focus-ring inline-flex h-7 w-7 items-center justify-center rounded-lg border border-line/15 text-muted transition-colors hover:bg-fg/[0.05] hover:text-fg disabled:pointer-events-none disabled:opacity-35"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {filterActive && (
              <button
                onClick={resetFilter}
                className="focus-ring inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-accent transition-colors hover:bg-accent/10"
              >
                <RotateCcw className="h-3 w-3" /> 重置
              </button>
            )}
            <span className="ml-auto text-[10px] tabular-nums text-muted/70">
              {filterActive ? `筛选到 ${rangeDays.length} 天 / 共 ${douyinDays.length} 天` : `共 ${douyinDays.length} 天`}
            </span>
          </div>

          <BlurFade delay={0.04}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Card className="flex items-center gap-3 p-4">
              <Layers className="h-5 w-5 shrink-0 text-accent/70" />
              <div><p className="text-[11px] text-muted">覆盖天数</p><p className="text-lg font-semibold tabular-nums"><NumberTicker value={totals.count} /></p></div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <Clock3 className="h-5 w-5 shrink-0 text-accent/70" />
              <div><p className="text-[11px] text-muted">累计时长</p><p className="text-lg font-semibold tabular-nums"><NumberTicker value={totals.minutes} format={fmtDuration} /></p></div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <Zap className="h-5 w-5 shrink-0 text-accent/70" />
              <div><p className="text-[11px] text-muted">平均综合分</p><p className="text-lg font-semibold tabular-nums"><NumberTicker value={totals.score} /></p></div>
            </Card>
            <Card className="flex items-center gap-3 p-4">
              <Video className="h-5 w-5 shrink-0 text-accent/70" />
              <div><p className="text-[11px] text-muted">最近记录</p><p className="text-lg font-semibold tabular-nums">{totals.latest.slice(5) || '—'}</p></div>
            </Card>
          </div>
          </BlurFade>

          <DeepAbsorb year={year} month={month} day={day} />

          {chartData.length >= 2 && (
            <Card className="p-4 sm:p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <ListFilter className="h-4 w-4 text-accent" /> 综合分趋势
              </p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 6, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={{ stroke: gridColor }} />
                    <YAxis domain={[0, 100]} tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.12)', background: theme === 'dark' ? '#1C1F26' : '#fff', fontSize: 12 }}
                      labelStyle={{ color: tickColor }}
                      formatter={(v: number) => [`${v} 分`, '综合分']}
                    />
                    <Line type="linear" dataKey="score" stroke="rgb(var(--accent))" strokeWidth={2}
                      dot={{ r: 3, strokeWidth: 0, fill: 'rgb(var(--accent))' }} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/60" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜日期、评级、分类或总结内容…"
              className="focus-ring w-full rounded-xl border border-line/15 bg-card/60 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-muted/60"
            />
          </div>

          {days.length === 0 ? (
            <Card className="px-6 py-12">
              <Empty
                icon={<Search className="h-5 w-5" />}
                title="没有匹配的日期"
                description={filterActive ? '换个关键词，或重置时间筛选看看' : '换个关键词试试'}
                action={filterActive ? (
                  <button
                    onClick={() => { resetFilter(); setQuery('') }}
                    className="focus-ring rounded-xl border border-line/15 px-3 py-1.5 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
                  >
                    清除筛选与关键词
                  </button>
                ) : undefined}
              />
            </Card>
          ) : (
            <div className="space-y-7">
              {groups.map(([month, list]) => (
                <section key={month}>
                  <div className="mb-3 flex items-center gap-3">
                    <h2 className="font-mono text-xs font-semibold tracking-wide text-muted">{month.replace('-', ' 年 ')} 月</h2>
                    <span className="h-px flex-1 bg-line/10" />
                    <span className="text-[10px] text-muted/60">{list.length} 天</span>
                  </div>
                  {/* 时间线竖线：不用 content-visibility，实测会导致选中文字延迟 */}
                  <div className="relative space-y-4">
                    {list.map((day) => (
                      <DayBlock
                        key={day.date}
                        day={day}
                        expanded={!!expanded[day.date]}
                        onToggle={() => setExpanded((s) => ({ ...s, [day.date]: !s[day.date] }))}
                        itemsOpen={!!itemsOpen[day.date]}
                        onToggleItems={() => setItemsOpen((s) => ({ ...s, [day.date]: !s[day.date] }))}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
