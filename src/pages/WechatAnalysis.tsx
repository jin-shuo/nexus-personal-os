import { useMemo, useState, type ReactNode } from 'react'
import {
  MessageCircle, RefreshCw, Clock3, Users, Hash, ShieldCheck,
  BarChart3, CalendarDays, Layers, User, UsersRound, ChevronDown, Activity,
  SlidersHorizontal, MessageSquareText,
} from 'lucide-react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  LineChart, Line,
} from 'recharts'
import { Card, Empty, Tabs, Select, Input } from '@/components/ui/primitives'
import MessageTimeline from '@/components/wechat/MessageTimeline'
import { useAppStore } from '@/store/app'
import { cn } from '@/lib/utils'
import {
  wechatInitial, wechatFromLocal, reloadWechat, hourBins,
  type WechatSnapshot, type RoomDetail, type RoomKind,
} from '@/lib/wechat'

type View = 'recent' | 'groups' | 'people' | 'dates' | 'history'

function MiniStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-[11px] text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] leading-4 text-muted/70">{hint}</p>}
    </Card>
  )
}

/** 横向条形榜：会话 / 关键词 / 域名都能用 */
function BarList({
  rows, max, suffix = '条', empty = '暂无数据',
}: {
  rows: { name: string; count: number }[]
  max?: number
  suffix?: string
  empty?: string
}) {
  if (!rows.length) return <p className="py-8 text-center text-[11px] text-muted">{empty}</p>
  const top = max || Math.max(...rows.map((r) => r.count), 1)
  return (
    <div className="space-y-2.5">
      {rows.map((r, i) => (
        <div key={`${r.name}-${i}`} className="flex items-center gap-3">
          <span className="w-6 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted/60">{i + 1}</span>
          <span className="w-40 shrink-0 truncate text-[12px] text-fg/85 sm:w-56" title={r.name}>{r.name}</span>
          <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
            <div className="h-full rounded-full bg-accent/65" style={{ width: `${Math.max(2, (r.count / top) * 100)}%` }} />
          </div>
          <span className="w-16 shrink-0 text-right text-[11px] tabular-nums text-muted">{r.count} {suffix}</span>
        </div>
      ))}
    </div>
  )
}

function HourStrip({ hours }: { hours: number[] }) {
  const arr = Array.isArray(hours) ? hours : Array(24).fill(0)
  const max = Math.max(...arr, 1)
  return (
    <div>
      <p className="mb-2 text-[11px] text-muted">24 小时消息量（每格 1 小时）</p>
      <div className="flex h-14 items-end gap-[3px]">
        {arr.map((v, i) => (
          <div key={i} className="flex min-w-0 flex-1 flex-col items-center justify-end" title={`${String(i).padStart(2, '0')}:00 · ${v} 条`}>
            <span
              className="w-full rounded-t-[3px]"
              style={{
                height: `${Math.max(v > 0 ? 8 : 2, (v / max) * 52)}px`,
                backgroundColor: v > 0 ? `rgb(var(--accent) / ${0.22 + (v / max) * 0.68})` : 'rgb(var(--fg) / 0.06)',
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-muted/60">
        <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>23:00</span>
      </div>
    </div>
  )
}

function ChipList({ rows, suffix = '次' }: { rows: { name: string; count: number }[]; suffix?: string }) {
  if (!rows.length) return <p className="py-6 text-center text-[11px] text-muted">暂无数据</p>
  return (
    <div className="flex flex-wrap gap-1.5">
      {rows.map((r, i) => (
        <span key={`${r.name}-${i}`} className="rounded-full bg-fg/[0.045] px-2.5 py-1 text-[11px] text-fg/80">
          {r.name} <span className="ml-1 tabular-nums text-muted/70">{r.count} {suffix}</span>
        </span>
      ))}
    </div>
  )
}

function KindTag({ kind }: { kind: RoomKind }) {
  return (
    <span
      className={cn(
        'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium leading-4',
        kind === '群聊' ? 'bg-accent/12 text-accent' : 'bg-fg/[0.06] text-muted',
      )}
    >
      {kind}
    </span>
  )
}

/** 紧凑的结论条：只放从数字里直接算出来的事实，不写成长段小结 */
function Insight({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/[0.07] px-3 py-1 text-[11px] leading-5 text-fg/80">
      <Activity className="h-3 w-3 shrink-0 text-accent" />
      {children}
    </span>
  )
}

function pct(a: number, b: number) {
  if (!b) return '0%'
  return `${Math.round((a / b) * 100)}%`
}

/** 会话条目里的迷你柱：看这个会话哪几天在动 */
function DayBars({ days, max = 28 }: { days: { date: string; count: number }[]; max?: number }) {
  if (!days.length) return null
  const top = Math.max(...days.map((d) => d.count), 1)
  return (
    <div className="flex h-7 items-end gap-[2px]">
      {days.map((d) => (
        <span
          key={d.date}
          title={`${d.date} · ${d.count} 条`}
          className="w-[4px] rounded-t-[2px] bg-accent/55"
          style={{ height: `${Math.max(2, (d.count / top) * max)}px` }}
        />
      ))}
    </div>
  )
}

/** 可展开的会话行：收起看总量，点开看「人 + 日期」 */
function RoomRows({
  rooms, limit = 20, max, showDays = true, raw = false,
}: {
  rooms: RoomDetail[]
  limit?: number
  max?: number
  showDays?: boolean
  raw?: boolean
}) {
  const [open, setOpen] = useState<string | null>(null)
  const [rawKey, setRawKey] = useState<string | null>(null)
  if (!rooms.length) return <p className="py-8 text-center text-[11px] text-muted">暂无数据</p>
  const list = rooms.slice(0, limit)
  const top = max || Math.max(...list.map((r) => r.count), 1)
  return (
    <div className="divide-y divide-line/[0.07]">
      {list.map((r, i) => {
        const key = `${r.kind}-${r.name}`
        const isOpen = open === key
        return (
          <div key={key}>
            <button
              onClick={() => setOpen(isOpen ? null : key)}
              className="focus-ring flex w-full items-center gap-3 py-2.5 text-left"
            >
              <span className="w-6 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted/60">{i + 1}</span>
              <KindTag kind={r.kind} />
              <span className="min-w-0 flex-1 truncate text-[12px] text-fg/85" title={r.name}>{r.name}</span>
              {showDays && <span className="hidden sm:block"><DayBars days={r.days} /></span>}
              <span className="w-24 shrink-0">
                <span className="block h-2 overflow-hidden rounded-full bg-fg/[0.06]">
                  <span className="block h-full rounded-full bg-accent/65" style={{ width: `${Math.max(2, (r.count / top) * 100)}%` }} />
                </span>
              </span>
              <span className="w-14 shrink-0 text-right text-[11px] tabular-nums text-muted">{r.count} 条</span>
              <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-muted/60 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && (
              <div className="mb-3 ml-9 space-y-3 rounded-xl bg-fg/[0.03] px-3.5 py-3">
                <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-muted">
                  <span>自己发 <b className="font-medium tabular-nums text-fg/80">{r.self}</b> 条（{pct(r.self, r.count)}）</span>
                  <span>活跃成员 <b className="font-medium tabular-nums text-fg/80">{r.memberCount}</b> 人</span>
                  {r.first && r.last && <span>时间 {r.first.slice(5)} ~ {r.last.slice(5)}</span>}
                </div>
                {r.members.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] text-muted/70">说话最多的人</p>
                    <div className="grid gap-x-5 gap-y-1.5 sm:grid-cols-2">
                      {r.members.slice(0, 8).map((m) => (
                        <div key={m.name} className="flex items-center gap-2">
                          <span className="w-24 shrink-0 truncate text-[11px] text-fg/80 sm:w-28" title={m.name}>{m.name}</span>
                          <span className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
                            <span
                              className="block h-full rounded-full bg-accent/55"
                              style={{ width: `${Math.max(3, (m.count / Math.max(...r.members.map((x) => x.count), 1)) * 100)}%` }}
                            />
                          </span>
                          <span className="w-10 shrink-0 text-right text-[10px] tabular-nums text-muted">{m.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {r.days.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] text-muted/70">按日期（{r.days.length} 天有记录）</p>
                    <div className="flex flex-wrap gap-1.5">
                      {r.days.slice(-14).map((d) => (
                        <span key={d.date} className="rounded-md bg-fg/[0.045] px-2 py-0.5 text-[10px] tabular-nums text-fg/75">
                          {d.date.slice(5)} <span className="text-muted/70">{d.count}</span>
                        </span>
                      ))}
                      {r.days.length > 14 && <span className="px-1 text-[10px] text-muted/60">… 共 {r.days.length} 天</span>}
                    </div>
                  </div>
                )}
                {raw && (
                  <div>
                    <button
                      onClick={() => setRawKey(rawKey === key ? null : key)}
                      className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-[11px] text-accent transition-colors hover:bg-accent/15"
                    >
                      <MessageSquareText className="h-3 w-3" />
                      {rawKey === key ? '收起原文' : `看「${r.name}」的原文`}
                    </button>
                    {rawKey === key && (
                      <div className="mt-2">
                        <MessageTimeline source="all" room={r.name} title={`${r.name} · 原文`} limit={150} maxHeight="max-h-[380px]" days={r.days} />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function WechatAnalysis() {
  const theme = useAppStore((s) => s.theme)
  const [snap, setSnap] = useState<WechatSnapshot>(wechatInitial)
  const [view, setView] = useState<View>('recent')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [person, setPerson] = useState<string | null>(null)
  const [openDay, setOpenDay] = useState<string | null>(null)
  const [rawPerson, setRawPerson] = useState<string | null>(null)
  // 原文时间线筛选
  const [fRoom, setFRoom] = useState('')
  const [fSender, setFSender] = useState('')
  const [fDate, setFDate] = useState('')
  const [fSource, setFSource] = useState<'all' | 'digest' | 'history'>('all')
  const [fKeyword, setFKeyword] = useState('')

  const refresh = async () => {
    setLoading(true)
    try {
      const next = await reloadWechat()
      setSnap(next)
      setMsg(next.ok ? '已重新读取本机数据' : '本机数据暂不可用，显示打包快照')
    } catch {
      setMsg('读取失败，显示已有快照')
    } finally {
      setLoading(false)
    }
  }

  const r = snap.recent
  const d = snap.digests || []
  const lt = snap.longTerm
  const avgDaily = d.length ? Math.round(d.reduce((s, x) => s + x.count, 0) / d.length) : 0

  const tickColor = theme === 'dark' ? '#9CA3AF' : '#777D87'
  const gridColor = theme === 'dark' ? 'rgba(245,245,247,0.07)' : 'rgba(23,23,23,0.06)'
  const tooltipStyle = {
    borderRadius: 12, border: 'none', boxShadow: '0 4px 24px rgba(0,0,0,0.12)',
    background: theme === 'dark' ? '#1C1F26' : '#fff', fontSize: 12,
  }

  const bins = hourBins(lt?.hours?.length ? lt.hours : r.hours)
  const weekdayChart = (lt?.weekday || []).map((x) => ({ name: x.name, count: x.count }))

  // —— 群聊 / 单聊 / 人 的派生数据 ——
  const recentGroupCount = (r.roomDetails || []).filter((x) => x.kind === '群聊').reduce((s, x) => s + x.count, 0)
  const recentDirectCount = (r.roomDetails || []).filter((x) => x.kind === '单聊').reduce((s, x) => s + x.count, 0)

  const groupRooms = useMemo(() => (lt?.rooms || []).filter((x) => x.kind === '群聊'), [lt])
  const directRooms = useMemo(() => (lt?.rooms || []).filter((x) => x.kind === '单聊'), [lt])
  const groupTotal = useMemo(() => groupRooms.reduce((s, x) => s + x.count, 0), [groupRooms])
  const directTotal = useMemo(() => directRooms.reduce((s, x) => s + x.count, 0), [directRooms])
  const people = lt?.people || []
  const groupNameSet = useMemo(() => new Set(groupRooms.map((x) => x.name)), [groupRooms])
  const groupPeople = useMemo(
    () => people.filter((p) => p.rooms.some((x) => groupNameSet.has(x.name))),
    [people, groupNameSet],
  )
  const selectedPerson = people.find((p) => p.name === person) || people[0]

  // 原文筛选下拉的选项：全量历史 + 每日摘要 + 最近导出 合并去重
  const roomOptions = useMemo(() => {
    const map = new Map<string, { name: string; kind: RoomKind; count: number }>()
    const add = (name: string, kind: RoomKind, count: number) => {
      const k = `${kind}|${name}`
      const cur = map.get(k)
      if (cur) cur.count += count
      else map.set(k, { name, kind, count })
    }
    for (const x of lt?.rooms || []) add(x.name, x.kind, x.count)
    for (const day of d) for (const x of day.roomDetails || []) add(x.name, x.kind, x.count)
    for (const x of r.roomDetails || []) add(x.name, x.kind, x.count)
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [lt, d, r])

  const personOptions = useMemo(() => {
    const map: Record<string, number> = {}
    for (const p of lt?.people || []) map[p.name] = (map[p.name] || 0) + p.count
    for (const day of d) for (const x of day.roomDetails || []) for (const m of x.members || []) {
      map[m.name] = (map[m.name] || 0) + m.count
    }
    for (const m of r.senders || []) map[m.name] = (map[m.name] || 0) + m.count
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 60).map(([name, count]) => ({ name, count }))
  }, [lt, d, r])

  const hasFilter = !!(fRoom || fSender || fDate || fKeyword.trim())
  const resetFilter = () => { setFRoom(''); setFSender(''); setFDate(''); setFKeyword(''); setFSource('all') }

  const digestChart = d.map((x) => ({ date: x.date.slice(5), groups: x.groups, directs: x.directs, total: x.count }))
  const historyChart = (lt?.days || []).map((x) => ({ date: x.date.slice(5), groups: x.groups, directs: x.directs, total: x.count }))
  const digestSelf = d.reduce((s, x) => s + (x.self || 0), 0)
  const digestGroups = d.reduce((s, x) => s + (x.groups || 0), 0)
  const digestTotal = d.reduce((s, x) => s + x.count, 0)
  const peakDay = d.length ? d.reduce((a, b) => (b.count > a.count ? b : a), d[0]) : null
  const peakHistDay = (lt?.days || []).length ? (lt!.days.reduce((a, b) => (b.count > a.count ? b : a), lt!.days[0])) : null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
            <MessageCircle className="h-5 w-5 text-accent" />
            微信分析
          </h1>
          <p className="mt-1 text-sm text-muted">读每日归档自动导出的聊天记录 · 细到群聊 / 人 / 日期，原文按需查看</p>
        </div>
        <div className="flex items-center gap-2">
          {msg && <span className="text-[11px] text-muted/80">{msg}</span>}
          {wechatFromLocal && (
            <button
              onClick={refresh}
              disabled={loading}
              className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent transition-colors hover:bg-accent/15 disabled:opacity-50"
            >
              <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
              重新读取
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MiniStat
          label="最近一次导出"
          value={r.total ? `${r.total} 条` : '—'}
          hint={r.from && r.to ? `${r.from.slice(5)} ~ ${r.to.slice(5)}` : '暂无导出'}
        />
        <MiniStat label="已归档天数" value={d.length ? `${d.length} 天` : '—'} hint={d.length ? `日均 ${avgDaily} 条` : '暂无摘要'} />
        <MiniStat label="全量历史" value={lt?.total ? `${lt.total} 条` : '—'} hint={lt?.range?.length ? `${lt.range[0].slice(0, 10)} ~ ${lt.range[1]?.slice(0, 10) || ''}` : ''} />
        <MiniStat
          label="涉及会话"
          value={lt?.conversations ? `${lt.conversations} 个` : '—'}
          hint={lt ? `群聊 ${lt.groups} 个 · 单聊 ${lt.directs} 个` : ''}
        />
      </div>

      <Tabs
        tabs={[
          { key: 'recent', label: '最近一次导出' },
          { key: 'groups', label: '群聊', count: groupRooms.length || undefined },
          { key: 'people', label: '人', count: people.length || undefined },
          { key: 'dates', label: '日期', count: d.length + (lt?.days?.length || 0) || undefined },
          { key: 'history', label: '全量历史' },
        ]}
        value={view}
        onChange={(v) => setView(v as View)}
      />

      {/* —— 最近一次导出 —— */}
      {view === 'recent' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Insight>最近导出 {r.total} 条：群聊 {recentGroupCount} 条（{pct(recentGroupCount, r.total)}）· 单聊 {recentDirectCount} 条（{pct(recentDirectCount, r.total)}）</Insight>
            {!!r.self && <Insight>自己发了 {r.self} 条，占 {pct(r.self, r.total)}</Insight>}
            {!!r.senders?.length && <Insight>话最多：{r.senders[0].name}（{r.senders[0].count} 条）</Insight>}
            {!!r.roomDetails?.length && <Insight>最活跃会话：{r.roomDetails[0].name}（{r.roomDetails[0].count} 条）</Insight>}
          </div>

          <Card className="p-4 sm:p-5">
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <Users className="h-4 w-4 text-accent" /> 会话明细（点开看人和日期）
            </p>
            <p className="mb-2 text-[10px] text-muted/60">会话名里的手机号已打码；不含任何消息正文</p>
            <RoomRows rooms={r.roomDetails || []} limit={15} max={r.roomDetails?.[0]?.count} />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-4 sm:p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <User className="h-4 w-4 text-accent" /> 谁在说话
              </p>
              <BarList rows={r.senders || []} suffix="条" empty="这次导出里没有真人发言" />
              <p className="mt-3 text-[10px] text-muted/60">自己发的单独计；系统通知不计入人榜</p>
            </Card>
            <Card className="p-4 sm:p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <Layers className="h-4 w-4 text-accent" /> 消息类型
              </p>
              <ChipList rows={r.types} suffix="条" />
            </Card>
          </div>

          <Card className="p-4 sm:p-5">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Clock3 className="h-4 w-4 text-accent" /> 几点在聊
            </p>
            <HourStrip hours={r.hours} />
          </Card>
        </div>
      )}

      {/* —— 群聊 —— */}
      {view === 'groups' && (
        !lt ? (
          <Card className="px-6 py-10">
            <Empty icon={<Layers className="h-5 w-5" />} title="群聊明细还没生成" description="需要本机有全量导出文件" />
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Insight>全量 {lt.total} 条：群聊 {groupTotal} 条（{pct(groupTotal, lt.total)}）· 单聊 {directTotal} 条（{pct(directTotal, lt.total)}）</Insight>
              <Insight>共 {groupRooms.length} 个群，最活跃是「{groupRooms[0]?.name}」（{groupRooms[0]?.count} 条）</Insight>
              {!!groupRooms[0]?.members?.[0] && (
                <Insight>「{groupRooms[0].name}」里 {groupRooms[0].members[0].name} 话最多（{groupRooms[0].members[0].count} 条）</Insight>
              )}
            </div>

            <Card className="p-4 sm:p-5">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                <UsersRound className="h-4 w-4 text-accent" /> 群聊排行 · 按消息数
              </p>
              <p className="mb-2 text-[10px] text-muted/60">
                时间范围 {lt.range?.[0]?.slice(0, 10)} ~ {lt.range?.[1]?.slice(0, 10)}；点开看群内活跃成员与每日分布
              </p>
              <RoomRows rooms={groupRooms} limit={25} raw />
            </Card>

            <Card className="p-4 sm:p-5">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                <User className="h-4 w-4 text-accent" /> 群里冒泡最多的人
              </p>
              <BarList rows={groupPeople.slice(0, 12).map((p) => ({ name: p.name, count: p.count }))} suffix="条" />
              <p className="mt-3 text-[10px] text-muted/60">按全量导出统计；不含自己与系统通知</p>
            </Card>
          </div>
        )
      )}

      {/* —— 人 —— */}
      {view === 'people' && (
        !lt ? (
          <Card className="px-6 py-10">
            <Empty icon={<User className="h-5 w-5" />} title="人物明细还没生成" description="需要本机有全量导出文件" />
          </Card>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {!!people[0] && <Insight>除自己外发言最多：{people[0].name}（{people[0].count} 条）</Insight>}
              <Insight>私聊对象 {directRooms.length} 个 · 群聊里发过言的前 60 人里占 {groupPeople.length} 位</Insight>
              <Insight>自己全量发出 {lt.self} 条，占 {pct(lt.self, lt.total)}</Insight>
            </div>

            <div className="grid gap-4 lg:grid-cols-5">
              <Card className="p-4 sm:p-5 lg:col-span-3">
                <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                  <User className="h-4 w-4 text-accent" /> 发言排行（不含自己）
                </p>
                <p className="mb-2 text-[10px] text-muted/60">点一个人，右侧看他主要在哪些会话里说话</p>
                <div className="max-h-[420px] space-y-1 overflow-y-auto pr-1">
                  {people.slice(0, 30).map((p, i) => {
                    const top = Math.max(...people.slice(0, 30).map((x) => x.count), 1)
                    const active = selectedPerson?.name === p.name
                    return (
                      <button
                        key={p.name}
                        onClick={() => setPerson(p.name)}
                        className={cn(
                          'focus-ring flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors',
                          active ? 'bg-accent/10' : 'hover:bg-fg/[0.04]',
                        )}
                      >
                        <span className="w-6 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted/60">{i + 1}</span>
                        <span className="w-28 shrink-0 truncate text-[12px] text-fg/85 sm:w-36" title={p.name}>{p.name}</span>
                        <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-fg/[0.06]">
                          <span className="block h-full rounded-full bg-accent/65" style={{ width: `${Math.max(2, (p.count / top) * 100)}%` }} />
                        </span>
                        <span className="w-14 shrink-0 text-right text-[11px] tabular-nums text-muted">{p.count} 条</span>
                      </button>
                    )
                  })}
                </div>
              </Card>

              <Card className="p-4 sm:p-5 lg:col-span-2">
                {selectedPerson ? (
                  <>
                    <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                      <Hash className="h-4 w-4 text-accent" /> {selectedPerson.name}
                    </p>
                    <p className="mb-3 text-[11px] text-muted">
                      共 {selectedPerson.count} 条 · 出现在 {selectedPerson.roomCount} 个会话
                    </p>
                    <div className="space-y-2.5">
                      {selectedPerson.rooms.map((x) => (
                        <div key={x.name} className="flex items-center gap-2">
                          <KindTag kind={groupNameSet.has(x.name) ? '群聊' : '单聊'} />
                          <span className="min-w-0 flex-1 truncate text-[12px] text-fg/80" title={x.name}>{x.name}</span>
                          <span className="shrink-0 text-[11px] tabular-nums text-muted">{x.count} 条</span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-4 text-[10px] text-muted/60">只列出他发言最多的前 4 个会话</p>
                    <button
                      onClick={() => setRawPerson(rawPerson === selectedPerson.name ? null : selectedPerson.name)}
                      className="focus-ring mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1 text-[11px] text-accent transition-colors hover:bg-accent/15"
                    >
                      <MessageSquareText className="h-3 w-3" />
                      {rawPerson === selectedPerson.name ? '收起原文' : '看 TA 的原文'}
                    </button>
                    {rawPerson === selectedPerson.name && (
                      <div className="mt-2">
                        <MessageTimeline
                          source="all"
                          sender={selectedPerson.name}
                          title={`${selectedPerson.name} 的发言原文`}
                          limit={150}
                          maxHeight="max-h-[420px]"
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <p className="py-10 text-center text-[11px] text-muted">暂无数据</p>
                )}
              </Card>
            </div>
          </div>
        )
      )}

      {/* —— 日期 —— */}
      {view === 'dates' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {!!digestTotal && <Insight>近 {d.length} 天归档共 {digestTotal} 条：群聊 {digestGroups} 条（{pct(digestGroups, digestTotal)}）· 自己 {digestSelf} 条</Insight>}
            {peakDay && <Insight>归档里最热闹的一天：{peakDay.date}（{peakDay.count} 条）</Insight>}
            {peakHistDay && <Insight>全量历史峰值：{peakHistDay.date}（{peakHistDay.count} 条）</Insight>}
          </div>

          <Card className="p-4 sm:p-5">
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <SlidersHorizontal className="h-4 w-4 text-accent" /> 切到某个群 / 某个人看时间线
            </p>
            <p className="mb-3 text-[10px] text-muted/60">选好后按时间顺序列出原文；系统通知、拍一拍已过滤，手机号已打码</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <Select value={fRoom} onChange={(e) => setFRoom(e.target.value)}>
                <option value="">全部会话</option>
                {roomOptions.map((o) => (
                  <option key={`${o.kind}-${o.name}`} value={o.name}>[{o.kind}] {o.name}（{o.count}）</option>
                ))}
              </Select>
              <Select value={fSender} onChange={(e) => setFSender(e.target.value)}>
                <option value="">全部人</option>
                <option value="我">我（自己）</option>
                {personOptions.map((o) => (
                  <option key={o.name} value={o.name}>{o.name}（{o.count}）</option>
                ))}
              </Select>
              <Select value={fDate} onChange={(e) => setFDate(e.target.value)}>
                <option value="">全部日期</option>
                {d.slice().reverse().map((x) => (
                  <option key={x.date} value={x.date}>{x.date}（{x.count} 条）</option>
                ))}
              </Select>
              <Select value={fSource} onChange={(e) => setFSource(e.target.value as 'all' | 'digest' | 'history')}>
                <option value="all">全部记录（去重）</option>
                <option value="digest">只看近 {d.length} 天归档摘要</option>
                <option value="history">只看全量历史（{lt?.range?.[0]?.slice(5, 10) || '09-18'} ~ {lt?.range?.[1]?.slice(5, 10) || '11-08'}）</option>
              </Select>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Input
                className="max-w-xs"
                placeholder="关键词（可选，比如：考试、兼职）"
                value={fKeyword}
                onChange={(e) => setFKeyword(e.target.value)}
              />
              {hasFilter && (
                <button
                  onClick={resetFilter}
                  className="focus-ring rounded-full bg-fg/[0.05] px-3 py-1.5 text-[11px] text-fg/75 transition-colors hover:bg-fg/[0.09]"
                >
                  清空筛选
                </button>
              )}
              {!hasFilter && <span className="text-[11px] text-muted/70">不筛选时，下面还是按天汇总</span>}
            </div>
            {hasFilter && (
              <div className="mt-3">
                <MessageTimeline
                  source={fSource}
                  date={fDate || undefined}
                  room={fRoom || undefined}
                  sender={fSender || undefined}
                  keyword={fKeyword.trim() || undefined}
                  title="原文时间线"
                  limit={200}
                  maxHeight="max-h-[560px]"
                  days={fRoom ? snap.longTerm?.rooms?.find((x) => x.name === fRoom)?.days : snap.longTerm?.days}
                />
              </div>
            )}
          </Card>

          <Card className="p-4 sm:p-5">
            <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <CalendarDays className="h-4 w-4 text-accent" /> 最近 {d.length} 天 · 每日明细（点开看当天的群聊与人）
            </p>
            <p className="mb-3 text-[10px] text-muted/60">来自每日自动导出的摘要文件；只含名字和条数</p>
            {digestChart.length >= 2 && (
              <div className="mb-4 h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={digestChart} margin={{ top: 6, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={{ stroke: gridColor }} />
                    <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: number, n: string) => [`${v} 条`, n === 'groups' ? '群聊' : '单聊']} />
                    <Bar dataKey="groups" name="groups" stackId="a" fill="rgb(var(--accent))" />
                    <Bar dataKey="directs" name="directs" stackId="a" fill="rgb(var(--fg) / 0.22)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="divide-y divide-line/[0.07]">
              {d.slice().reverse().map((x) => {
                const isOpen = openDay === x.date
                const peopleOfDay: Record<string, number> = {}
                for (const room of x.roomDetails || []) {
                  for (const m of room.members || []) peopleOfDay[m.name] = (peopleOfDay[m.name] || 0) + m.count
                }
                const topPeople = Object.entries(peopleOfDay).sort((a, b) => b[1] - a[1]).slice(0, 5)
                return (
                  <div key={x.date}>
                    <button
                      onClick={() => setOpenDay(isOpen ? null : x.date)}
                      className="focus-ring flex w-full flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-left"
                    >
                      <span className="w-24 font-mono text-[12px] tabular-nums text-fg/85">{x.date}</span>
                      <span className="w-16 text-[12px] tabular-nums text-muted">{x.count} 条</span>
                      <span className="flex w-32 items-center gap-1.5 text-[11px] text-muted">
                        <span className="h-2 w-2 rounded-sm bg-accent/70" /> 群 {x.groups}
                        <span className="ml-2 h-2 w-2 rounded-sm bg-fg/20" /> 私 {x.directs}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[11px] text-muted/75" title={x.topRoom}>
                        {x.topRoom ? `最多：${x.topRoom}` : ''}
                      </span>
                      <span className="text-[10px] tabular-nums text-muted/60">自己 {x.self || 0} 条</span>
                      <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-muted/60 transition-transform', isOpen && 'rotate-180')} />
                    </button>
                    {isOpen && (
                      <div className="mb-3 space-y-3 rounded-xl bg-fg/[0.03] px-3.5 py-3">
                        <div>
                          <p className="mb-1.5 text-[10px] text-muted/70">当天说话的会话（{x.roomDetails?.length || 0} 个）</p>
                          <div className="space-y-1.5">
                            {(x.roomDetails || []).map((room) => (
                              <div key={`${room.kind}-${room.name}`} className="flex items-center gap-2 text-[11px]">
                                <KindTag kind={room.kind} />
                                <span className="min-w-0 flex-1 truncate text-fg/80" title={room.name}>{room.name}</span>
                                <span className="shrink-0 truncate text-[10px] text-muted/70 sm:max-w-[220px]">
                                  {room.members.slice(0, 3).map((m) => `${m.name} ${m.count}`).join(' · ')}
                                </span>
                                <span className="w-12 shrink-0 text-right tabular-nums text-muted">{room.count} 条</span>
                              </div>
                            ))}
                          </div>
                        </div>
                        {topPeople.length > 0 && (
                          <div>
                            <p className="mb-1.5 text-[10px] text-muted/70">当天话最多的人</p>
                            <ChipList rows={topPeople.map(([name, count]) => ({ name, count }))} suffix="条" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>

          {!!lt?.days?.length && (
            <Card className="p-4 sm:p-5">
              <p className="mb-1 flex items-center gap-2 text-sm font-semibold">
                <BarChart3 className="h-4 w-4 text-accent" /> 全量历史 · 逐日消息量
              </p>
              <p className="mb-3 text-[10px] text-muted/60">
                {lt.range?.[0]?.slice(0, 10)} ~ {lt.range?.[1]?.slice(0, 10)}，共 {lt.days.length} 个有记录的日子（堆叠：群聊 + 单聊）
              </p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={historyChart} margin={{ top: 6, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={gridColor} vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={{ stroke: gridColor }} interval={4} />
                    <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(v: number, n: string) => [`${v} 条`, n === 'groups' ? '群聊' : '单聊']}
                      labelFormatter={(l) => `2026-${l}`}
                    />
                    <Bar dataKey="groups" name="groups" stackId="a" fill="rgb(var(--accent))" />
                    <Bar dataKey="directs" name="directs" stackId="a" fill="rgb(var(--fg) / 0.22)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* —— 全量历史 —— */}
      {view === 'history' && (
        <div className="space-y-4">
          {!lt ? (
            <Card className="px-6 py-10">
              <Empty icon={<Layers className="h-5 w-5" />} title="历史汇总还没生成" description="运行 analysis/summary.json 对应的统计脚本后会出现" />
            </Card>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4 sm:p-5">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <Clock3 className="h-4 w-4 text-accent" /> 时段分布
                  </p>
                  <BarList rows={[...bins].sort((a, b) => b.count - a.count)} />
                </Card>
                <Card className="p-4 sm:p-5">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <CalendarDays className="h-4 w-4 text-accent" /> 星期分布
                  </p>
                  {weekdayChart.length >= 2 ? (
                    <div className="h-40">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={weekdayChart} margin={{ top: 6, right: 8, bottom: 0, left: -22 }}>
                          <CartesianGrid stroke={gridColor} vertical={false} />
                          <XAxis dataKey="name" tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={{ stroke: gridColor }} />
                          <YAxis tick={{ fill: tickColor, fontSize: 10 }} tickLine={false} axisLine={false} />
                          <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [`${v} 条`, '消息数']} />
                          <Line type="monotone" dataKey="count" stroke="rgb(var(--accent))" strokeWidth={2} dot={{ r: 3, strokeWidth: 0 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <ChipList rows={lt.weekday} suffix="条" />}
                </Card>
              </div>

              <Card className="p-4 sm:p-5">
                <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <Hash className="h-4 w-4 text-accent" /> 高频词
                </p>
                <ChipList rows={lt.keywords.map((k) => ({ name: k.word, count: k.count }))} suffix="次" />
                <p className="mt-2.5 text-[10px] text-muted/60">只统计出现次数，不做语义或情绪判断</p>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="p-4 sm:p-5">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <Layers className="h-4 w-4 text-accent" /> 消息类型
                  </p>
                  <ChipList rows={lt.types} suffix="条" />
                </Card>
                <Card className="p-4 sm:p-5">
                  <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <BarChart3 className="h-4 w-4 text-accent" /> 常见链接来源
                  </p>
                  <ChipList rows={lt.domains} suffix="次" />
                </Card>
              </div>
            </>
          )}
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 pb-2 text-center text-[11px] text-muted/60">
        <ShieldCheck className="h-3.5 w-3.5" />
        统计来自每日归档自动导出的微信记录；原文只在桌面版本机按需读取、不写进快照，系统通知已过滤、手机号已打码
      </p>
    </div>
  )
}
