import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { CalendarRange, Search, Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/primitives'
import {
  archiveDays, subscribeArchive, getArchiveVersion,
  type ArchiveDay, type ArchiveGroup,
} from '@/lib/archive'

function ItemRow({ text, category, stars }: { text: string; category: string; stars: number }) {
  return (
    <div className="flex gap-3 rounded-xl bg-fg/[0.035] px-3.5 py-2.5 transition-colors hover:bg-fg/[0.06]">
      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-6 text-fg/90">{text}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {category && (
            <span className="rounded-full bg-fg/[0.06] px-2 py-0.5 text-[10px] leading-4 text-muted">{category}</span>
          )}
          {stars > 0 && (
            <span className="text-[10px] leading-4 tracking-tight text-amber-500/80" title={`重要度 ${stars}/5`}>
              {'★'.repeat(Math.min(stars, 5))}
              <span className="text-fg/15">{'★'.repeat(Math.max(0, 5 - stars))}</span>
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

function GroupBlock({ group }: { group: ArchiveGroup }) {
  const isAdvice = group.title === '建议'
  return (
    <section
      className={isAdvice
        ? 'rounded-2xl border-l-2 border-accent/60 bg-accent/[0.045] px-4 py-3.5'
        : ''}
    >
      {group.title && (
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold leading-6 text-fg">
          {group.no > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-fg/[0.07] px-1 text-[10px] font-medium text-muted">
              {group.no}
            </span>
          )}
          {group.title}
        </h3>
      )}
      <div className="space-y-2">
        {group.items.map((item, i) => (
          <ItemRow key={i} {...item} />
        ))}
      </div>
    </section>
  )
}

function DayDetail({ day }: { day: ArchiveDay }) {
  return (
    <Card className="min-w-0 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/10 pb-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">{day.date}</h2>
          <p className="mt-1 text-xs text-muted">
            {day.week} · 共 {day.count} 条 · {day.groups.filter((g) => g.title).length} 个分组
          </p>
        </div>
        <span className="text-[11px] text-muted/70">只读归档 · 已脱敏</span>
      </div>

      {day.index.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {day.index.map((line, i) => (
            <span key={i} className="rounded-full bg-fg/[0.05] px-2.5 py-1 text-[11px] text-muted">{line}</span>
          ))}
        </div>
      )}

      <div className="space-y-6 pt-4">
        {day.groups.map((g, i) => <GroupBlock key={i} group={g} />)}
      </div>

      {day.groups.length === 0 && (
        <p className="py-10 text-center text-sm text-muted">这一天没有可展示的归档条目</p>
      )}
    </Card>
  )
}

export default function Archive() {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  // 桌面版「同步归档」后数组是原地替换的，靠版本号触发重算与重渲染
  const archiveVersion = useSyncExternalStore(subscribeArchive, getArchiveVersion, () => 0)

  const days = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return archiveDays
    return archiveDays.filter((d) =>
      d.date.includes(q) ||
      d.groups.some((g) =>
        g.title.toLowerCase().includes(q) ||
        g.items.some((i) => i.text.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)),
      ),
    )
  }, [query, archiveVersion])

  useEffect(() => {
    if (selected >= days.length) setSelected(0)
  }, [days.length, selected])

  const day = days[Math.min(selected, days.length - 1)]

  if (archiveDays.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader />
        <Card className="px-6 py-16 text-center">
          <CalendarRange className="mx-auto h-8 w-8 text-muted/50" />
          <p className="mt-3 text-sm text-muted">还没有归档文件。每日归档任务跑过一次后，这里会自动出现。</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader />

      <div className="flex items-center gap-3">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/60" />
          <input
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelected(0) }}
            placeholder="搜日期、事件或类别…"
            className="focus-ring w-full rounded-xl border border-line/15 bg-card/60 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-muted/60"
          />
        </div>
        <span className="shrink-0 text-xs text-muted">
          {query ? `命中 ${days.length}` : archiveDays.length} 篇
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[212px_minmax(0,1fr)]">
        <Card className="h-fit max-h-64 overflow-y-auto p-2 lg:sticky lg:top-20 lg:max-h-[calc(100vh-7rem)]">
          {days.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-muted">没有匹配的归档</p>
          ) : (
            <div className="space-y-1">
              {days.map((d, i) => (
                <button
                  key={d.date}
                  onClick={() => setSelected(i)}
                  className={`focus-ring flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left transition-colors ${
                    i === selected ? 'bg-accent/12 text-accent' : 'text-fg/75 hover:bg-fg/[0.05]'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium tabular-nums">{d.date.slice(5)}</span>
                    <span className="block text-[10px] text-muted/70">{d.date.slice(0, 4)} · {d.week}</span>
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-muted/60">{d.count}</span>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="min-w-0">
          {day ? <DayDetail day={day} /> : (
            <Card className="px-6 py-16 text-center text-sm text-muted">选择左侧日期查看归档</Card>
          )}
        </div>
      </div>
    </div>
  )
}

function PageHeader() {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
          <CalendarRange className="h-5 w-5 text-accent" />
          每日归档
        </h1>
        <p className="mt-1 text-sm text-muted">跟随每日归档任务自动更新，已隐去姓名与涉他人的敏感细节</p>
      </div>
      <div className="hidden items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent sm:flex">
        <Sparkles className="h-3 w-3" />
        自动同步
      </div>
    </div>
  )
}
