import { useMemo, useState } from 'react'
import {
  MonitorSmartphone, Clock3, Keyboard, MousePointerClick, Gauge,
  ChevronDown, Info, AppWindow, Globe,
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
} from 'recharts'
import { Card, CardHeader, CardTitle, CardBody, PageHeader, Empty } from '@/components/ui/primitives'
import { BlurFade } from '@/components/magic/blur-fade'
import { NumberTicker } from '@/components/magic/number-ticker'
import { useAppStore } from '@/store/app'
import { cn } from '@/lib/utils'
import {
  screentimeDays, screentimeFromLocal, appKind, appLabel, kindTotals, recentTrend,
  KIND_LABEL, KIND_BAR, fmtMinutes, type ScreentimeDay,
  loadScreentimeTitles, findTitlesFor, findSitesFor, isBrowserApp, type ScreentimeTitlesResult,
} from '@/lib/screentime'

const todayKey = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** 顶部那四个数字 */
function Stat({
  icon, label, hint, value, tick, format, sub, tone,
}: {
  icon: React.ReactNode
  label: string
  /** 附加在标签后面的次要信息（如日期），窄屏隐藏，避免把标签挤掉 */
  hint?: string
  value: string
  /** 传数字则用 NumberTicker 滚动，format 决定显示形态（如 fmtMinutes） */
  tick?: number
  format?: (v: number) => string
  sub?: string
  tone?: string
}) {
  return (
    <Card className="min-w-0 px-3.5 py-3 lg:px-4 lg:py-3.5">
      <div className="flex items-center gap-2 text-[11px] font-medium text-muted">
        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg', tone || 'bg-fg/5 text-muted')}>
          {icon}
        </span>
        <span className="truncate">
          {label}
          {hint && <span className="hidden text-muted/60 sm:inline"> · {hint}</span>}
        </span>
      </div>
      <div className="mt-2 truncate font-mono text-base font-semibold tracking-tight lg:text-lg">
        {typeof tick === 'number' ? <NumberTicker value={tick} format={format} /> : value}
      </div>
      {sub && <div className="mt-0.5 truncate text-[11px] text-muted/80" title={sub}>{sub}</div>}
    </Card>
  )
}

/** 单条程序：名称 + 时长 + 占比条；浏览器（且有日期）可展开看网页标题明细 */
function AppRow({ name, minutes, max, date }: { name: string; minutes: number; max: number; date?: string }) {
  const [open, setOpen] = useState(false)
  const [res, setRes] = useState<ScreentimeTitlesResult | null>(null)
  const [loading, setLoading] = useState(false)
  const expandable = !!date && isBrowserApp(name)
  const pct = max > 0 ? Math.max(2, Math.round((minutes / max) * 100)) : 0
  const kind = appKind(name)
  const label = appLabel(name)

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next && !res && !loading) {
      setLoading(true)
      setRes(await loadScreentimeTitles())
      setLoading(false)
    }
  }

  const titles = res ? findTitlesFor(res, date || '', name) : []
  const sites = res ? findSitesFor(res, date || '', name) : []
  const siteTop = sites[0]?.minutes || 1

  return (
    <div>
      <div
        onClick={expandable ? toggle : undefined}
        role={expandable ? 'button' : undefined}
        className={cn(
          'group flex items-center gap-3 rounded-lg px-1 py-1.5',
          expandable && 'cursor-pointer transition-colors hover:bg-fg/[0.03]',
        )}
      >
        <span
          className="w-[86px] shrink-0 truncate text-[11px] text-fg/85 sm:w-[124px]"
          title={label === name ? name : `${label}（进程名 ${name}）`}
        >
          {label}
        </span>
        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
          <span
            className={cn('absolute inset-y-0 left-0 rounded-full transition-[width] duration-500', KIND_BAR[kind])}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="w-16 shrink-0 text-right font-mono text-[11px] tabular-nums text-muted">
          {fmtMinutes(minutes)}
        </span>
        <span className="w-9 shrink-0 text-right text-[10px] text-muted/60">{KIND_LABEL[kind]}</span>
        {expandable && (
          <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-muted/60 transition-transform', open && 'rotate-180')} />
        )}
      </div>
      {expandable && open && (
        <div className="mb-1 ml-1 space-y-0.5 rounded-lg bg-fg/[0.03] px-2.5 py-2">
          {loading ? (
            <p className="py-1 text-[11px] text-muted">读取标题明细…</p>
          ) : !res?.ok ? (
            <p className="py-1 text-[11px] text-muted/70">{res?.error || '窗口标题明细不可用'}</p>
          ) : (
            <>
              {sites.length > 0 && (
                <div className="mb-2">
                  <p className="mb-1 text-[10px] text-muted/70">网站归类（按标题特征词归站）</p>
                  <div className="space-y-1">
                    {sites.map((s) => (
                      <div key={s.site} className="flex items-center gap-2">
                        <span className="w-[72px] shrink-0 truncate text-[11px] text-fg/85" title={s.site}>{s.site}</span>
                        <span className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-sky-500/60"
                            style={{ width: `${Math.max(3, Math.round((s.minutes / siteTop) * 100))}%` }}
                          />
                        </span>
                        <span className="w-14 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted">
                          {fmtMinutes(s.minutes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {titles.length > 0 && (
                <>
                  <p className="mb-1 text-[10px] text-muted/70">网页标题明细（前 {titles.length} 条）</p>
                  <div className="space-y-0.5">
                    {titles.map((t) => (
                      <div key={t.title} className="flex items-center gap-2">
                        <Globe className="h-3 w-3 shrink-0 text-muted/50" />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-fg/80" title={t.title}>{t.title}</span>
                        <span className="w-14 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted">
                          {fmtMinutes(t.minutes)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              {!titles.length && !sites.length && (
                <p className="py-1 text-[11px] text-muted/70">这个浏览器当天没有标题记录</p>
              )}
              {(titles.length > 0 || sites.length > 0) && (
                <p className="pt-1.5 text-[10px] text-muted/60">来自 ProcrastiTracker 的窗口标题层，只读本机、不上传。</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** 历史明细的一行：点开展示当天全部程序 */
function DayRow({ day }: { day: ScreentimeDay }) {
  const [open, setOpen] = useState(false)
  const max = day.apps[0]?.minutes || 0
  const top3 = day.apps.slice(0, 3).map((a) => `${appLabel(a.name)} ${Math.round(a.minutes)}分`).join(' · ')
  return (
    <div className="border-b border-line/10 last:border-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className="focus-ring flex w-full items-center gap-3 px-1 py-2.5 text-left transition-colors hover:bg-fg/[0.03]"
      >
        <span className="w-24 shrink-0 font-mono text-[11px] text-fg/85">{day.date}</span>
        <span className="w-10 shrink-0 text-[10px] text-muted/70">{day.week}</span>
        <span className="w-20 shrink-0 font-mono text-[11px] tabular-nums text-fg/80">
          {fmtMinutes(day.activeMinutes)}
        </span>
        <span className="hidden min-w-0 flex-1 truncate text-[10px] text-muted/70 sm:block">{top3}</span>
        <span className="ml-auto shrink-0 text-[10px] text-muted/60">
          {day.firstUse}–{day.lastUse}
        </span>
        <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="pb-3 pl-1 pr-1">
          {day.apps.map((a) => (
            <AppRow key={a.name} name={a.name} minutes={a.minutes} max={max} date={day.date} />
          ))}
          <p className="mt-2 text-[10px] text-muted/70">{day.summary}</p>
        </div>
      )}
    </div>
  )
}

export default function Screentime() {
  const theme = useAppStore((s) => s.theme)
  const [range, setRange] = useState<7 | 14 | 30>(7)

  const today = useMemo(
    () => screentimeDays.find((d) => d.date === todayKey()) || screentimeDays[0],
    [],
  )
  const trend = useMemo(() => recentTrend(range), [range])

  const axis = theme === 'dark' ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.45)'
  const grid = theme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)'
  const bar = theme === 'dark' ? '#8ab4ff' : '#5b6ef5'

  if (!screentimeDays.length) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="电脑用时"
          subtitle="ProcrastiTracker 的本地投影 —— 程序级全量；浏览器标题明细只在桌面版可读"
        />
        <Card>
          <Empty
            icon={<MonitorSmartphone className="h-5 w-5" />}
            title="还没有电脑用时数据"
            description="ProcrastiTracker 正在运行时，每天 23:50 的同步会把数据送到这里。也可以现在手动跑一次：node scripts/sync-procrastitracker.mjs"
          />
        </Card>
      </div>
    )
  }

  const maxApp = today.apps[0]?.minutes || 0
  const totals = kindTotals(today)
  const dayTotal = totals.reduce((s, t) => s + t.minutes, 0) || 1

  return (
    <div className="space-y-5">
      <PageHeader
        title="电脑用时"
        subtitle="ProcrastiTracker 的本地投影 —— 程序级全量；浏览器可展开看网页标题明细（只读本机）"
        action={
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-[10px]',
              screentimeFromLocal ? 'bg-accent/10 text-accent' : 'bg-fg/[0.06] text-muted',
            )}
            title={screentimeFromLocal ? '读取自 nexus-data/screentime/days.json' : '打包时内联的快照，数据较旧'}
          >
            {screentimeFromLocal ? `本地数据 · ${screentimeDays.length} 天` : '内置快照'}
          </span>
        }
      />

      {/* 最近一天四个数字。用「最近一天」而不是「今天」，因为 PT 在 23:50 才同步 */}
      <BlurFade delay={0.04}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          icon={<Clock3 className="h-3.5 w-3.5" />}
          label="活跃时长"
          hint={today.date}
          value={fmtMinutes(today.activeMinutes)}
          tick={today.activeMinutes}
          format={fmtMinutes}
          sub={today.week}
          tone="bg-accent/10 text-accent"
        />
        <Stat
          icon={<Gauge className="h-3.5 w-3.5" />}
          label="其中半空闲"
          value={fmtMinutes(today.semiMinutes)}
          tick={today.semiMinutes}
          format={fmtMinutes}
          sub={
            today.activeMinutes > 0
              ? `占 ${Math.round((today.semiMinutes / today.activeMinutes) * 100)}%，人在但没在操作`
              : undefined
          }
          tone="bg-amber-400/15 text-amber-500"
        />
        <Stat
          icon={<MonitorSmartphone className="h-3.5 w-3.5" />}
          label="使用区间"
          value={`${today.firstUse || '—'} – ${today.lastUse || '—'}`}
          sub="当天第一次到最后一次操作"
        />
        <Stat
          icon={<Keyboard className="h-3.5 w-3.5" />}
          label="键鼠"
          value={`${today.keys} / ${today.clicks}`}
          sub="键盘次数 / 鼠标点击"
          tone="bg-fg/5 text-muted"
        />
      </div>
      </BlurFade>

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        {/* 趋势 */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>每日活跃时长</CardTitle>
              <p className="mt-0.5 text-[11px] text-muted">最近 {range} 天，没有记录的日子按 0 显示</p>
            </div>
            <div className="flex gap-1 rounded-lg bg-fg/[0.05] p-0.5">
              {([7, 14, 30] as const).map((n) => (
                <button
                  key={n}
                  onClick={() => setRange(n)}
                  className={cn(
                    'focus-ring rounded-md px-2 py-1 text-[10px] transition-colors',
                    range === n ? 'bg-card text-fg shadow-sm' : 'text-muted hover:text-fg',
                  )}
                >
                  {n} 天
                </button>
              ))}
            </div>
          </CardHeader>
          <CardBody>
            <div className="h-[190px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ top: 6, right: 4, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={grid} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: axis }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: axis }} tickLine={false} axisLine={false} unit="m" />
                  <Tooltip
                    cursor={{ fill: grid }}
                    contentStyle={{
                      fontSize: 11,
                      borderRadius: 10,
                      border: '1px solid rgba(128,128,128,0.2)',
                      background: theme === 'dark' ? '#1a1a1c' : '#fff',
                      color: theme === 'dark' ? '#eee' : '#222',
                    }}
                    formatter={(v, n) => [fmtMinutes(Number(v)), String(n)]}
                  />
                  <Bar dataKey="minutes" fill={bar} radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardBody>
        </Card>

        {/* 分类占比 */}
        <Card>
          <CardHeader>
            <CardTitle>时间投向</CardTitle>
          </CardHeader>
          <CardBody className="space-y-3">
            {totals.map((t) => (
              <div key={t.kind}>
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="text-fg/80">{KIND_LABEL[t.kind]}</span>
                  <span className="font-mono tabular-nums text-muted">
                    {fmtMinutes(t.minutes)}
                    <span className="ml-1 text-muted/60">{Math.round((t.minutes / dayTotal) * 100)}%</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-fg/[0.06]">
                  <span
                    className={cn('block h-full rounded-full', KIND_BAR[t.kind])}
                    style={{ width: `${Math.max(2, Math.round((t.minutes / dayTotal) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
            <p className="pt-1 text-[10px] leading-4 text-muted/70">
              按程序名归类，「其他」里是不认识的程序。点下方日期可展开当天全部程序。
            </p>
          </CardBody>
        </Card>
      </div>

      {/* 最近一天的程序排行 */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>程序排行 · {today.date}</CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">
              共 {today.apps.length} 个程序，前三占 {Math.round(
                ((today.apps.slice(0, 3).reduce((s, a) => s + a.minutes, 0)) / dayTotal) * 100,
              )}%
            </p>
          </div>
          <AppWindow className="h-4 w-4 text-muted/50" />
        </CardHeader>
        <CardBody className="space-y-0.5">
          {today.apps.map((a) => (
            <AppRow key={a.name} name={a.name} minutes={a.minutes} max={maxApp} date={today.date} />
          ))}
        </CardBody>
      </Card>

      {/* 历史 */}
      <Card>
        <CardHeader>
          <div>
            <CardTitle>每日明细</CardTitle>
            <p className="mt-0.5 text-[11px] text-muted">点一行展开当天全部程序</p>
          </div>
          {!screentimeFromLocal && (
            <span className="inline-flex items-center gap-1 text-[10px] text-amber-500">
              <Info className="h-3 w-3" />
              当前是内置快照
            </span>
          )}
        </CardHeader>
        <CardBody>
          <div className="hidden items-center gap-3 px-1 pb-1 text-[10px] text-muted/60 sm:flex">
            <span className="w-24">日期</span>
            <span className="w-10">星期</span>
            <span className="w-20">活跃</span>
            <span className="flex-1">最多的三个程序</span>
            <span>使用区间</span>
          </div>
          {screentimeDays.map((d) => (
            <DayRow key={d.date} day={d} />
          ))}
        </CardBody>
      </Card>

      <p className="flex items-start gap-1.5 px-1 text-[10px] leading-4 text-muted/60">
        <MousePointerClick className="mt-0.5 h-3 w-3 shrink-0" />
        口径：PT 每 10 分钟落盘一次，所以「今天」的数字最多比实际少 10 分钟；这是既定口径，不会为了补齐而另跑采集。
        数据全程留在本机，不上传任何服务器。
      </p>
    </div>
  )
}
