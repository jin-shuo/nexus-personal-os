import { useEffect, useMemo, useState } from 'react'
import { Clock3, Hash, Link2, Loader2, MessageSquareText, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { fetchWechatMessages, hourBins, type WechatMessage, type WechatMessageQuery } from '@/lib/wechat'

/** 中文高频词（2 字切片）里没信息量的词，直接跳过 */
const STOP_WORDS = new Set([
  '我们', '你们', '他们', '这个', '那个', '什么', '没有', '不是', '可以', '就是', '一个', '现在',
  '知道', '还是', '但是', '因为', '所以', '如果', '然后', '已经', '大家', '同学', '一下', '这样',
  '那样', '时候', '自己', '感觉', '有点', '真的', '应该', '可能', '需要', '不能', '不会', '不要',
  '的话', '这是', '那是', '还有', '只是', '不过', '而且', '或者', '以及', '一起', '一点', '怎么',
  '为什么', '是不是', '有没有', '好的', '谢谢', '收到', '哈哈', '哈哈哈', '晚上', '今天', '明天',
  '昨天', '早上', '中午', '下午', '老师', '同学', '群里', '有人', '这里', '那里', '时候', '直接',
])

function topWords(msgs: WechatMessage[]) {
  const freq: Record<string, number> = {}
  for (const m of msgs) {
    if (m.type !== '文字') continue
    const runs = m.text.match(/[\u4e00-\u9fa5]{2,}/g) || []
    for (const run of runs) {
      for (let i = 0; i + 2 <= run.length; i++) {
        const w = run.slice(i, i + 2)
        if (STOP_WORDS.has(w)) continue
        freq[w] = (freq[w] || 0) + 1
      }
    }
  }
  return Object.entries(freq)
    .filter(([, c]) => c >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({ name, count }))
}

function typeTone(type: string) {
  if (type === '文字') return ''
  if (type === '系统提示') return 'bg-fg/[0.06] text-muted'
  return 'bg-accent/10 text-accent'
}

/**
 * 原文时间线：按 日期 / 群聊 / 人 / 关键词 从本机原始记录里取消息，
 * 只做清洗与轻量统计（条数、时段、高频词），不写任何文件。
 */
export default function MessageTimeline({
  source = 'all',
  date,
  room,
  sender,
  keyword,
  title = '原文时间线',
  limit = 200,
  maxHeight = 'max-h-[520px]',
  days,
}: {
  source?: WechatMessageQuery['source']
  date?: string
  room?: string
  sender?: string
  keyword?: string
  title?: string
  limit?: number
  maxHeight?: string
  /** 该筛选条件下所有有记录的日期（含条数），用于日期快捷跳转；不传则用已载入消息里的日期 */
  days?: { date: string; count: number }[]
}) {
  const [msgs, setMsgs] = useState<WechatMessage[]>([])
  const [total, setTotal] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [err, setErr] = useState('')
  // 日期快捷筛选：点某天只看那天的原文
  const [dayFilter, setDayFilter] = useState('')

  // 父级筛选条件变了，日期快捷筛选跟着清空
  useEffect(() => { setDayFilter('') }, [source, room, sender, keyword, date])

  const query = useMemo<WechatMessageQuery>(() => ({
    source, date: dayFilter || date || undefined, room: room || undefined,
    sender: sender || undefined, keyword: keyword || undefined, limit,
  }), [source, date, room, sender, keyword, limit, dayFilter])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErr('')
    fetchWechatMessages({ ...query, offset: 0 }).then((res) => {
      if (cancelled) return
      if (!res.ok) {
        setErr(res.error || '读取失败')
        setMsgs([]); setTotal(0); setHasMore(false)
      } else {
        setMsgs(res.messages || []); setTotal(res.total || 0); setHasMore(!!res.hasMore)
      }
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query])

  const loadMore = async () => {
    setLoadingMore(true)
    const res = await fetchWechatMessages({ ...query, offset: msgs.length })
    if (res.ok) {
      setMsgs((prev) => [...prev, ...(res.messages || [])])
      setTotal(res.total || 0)
      setHasMore(!!res.hasMore)
    }
    setLoadingMore(false)
  }

  const stats = useMemo(() => {
    if (!msgs.length) return null
    const days = new Set(msgs.map((m) => m.day))
    const hours = Array(24).fill(0)
    const senders: Record<string, number> = {}
    const domains: Record<string, number> = {}
    for (const m of msgs) {
      const h = Number(m.time.slice(0, 2))
      if (h >= 0 && h < 24) hours[h]++
      if (!m.isSelf) senders[m.sender] = (senders[m.sender] || 0) + 1
      if (m.domain) domains[m.domain] = (domains[m.domain] || 0) + 1
    }
    const topBin = [...hourBins(hours)].sort((a, b) => b.count - a.count)[0]
    const topSender = Object.entries(senders).sort((a, b) => b[1] - a[1])[0]
    const topDomain = Object.entries(domains).sort((a, b) => b[1] - a[1])[0]
    const words = topWords(msgs)
    return { days: days.size, topBin, topSender, topDomain, words, first: msgs[0].day, last: msgs[msgs.length - 1].day }
  }, [msgs])

  // 按天分组，保持时间顺序
  const groups = useMemo(() => {
    const map: { day: string; items: WechatMessage[] }[] = []
    for (const m of msgs) {
      const last = map[map.length - 1]
      if (last && last.day === m.day) last.items.push(m)
      else map.push({ day: m.day, items: [m] })
    }
    return map
  }, [msgs])

  // 日期快捷条：优先用父级传入的全量日期，否则从已载入消息里取
  const dayList = useMemo(() => {
    if (days?.length) return days
    const map = new Map<string, number>()
    for (const m of msgs) map.set(m.day, (map.get(m.day) || 0) + 1)
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([d, c]) => ({ date: d, count: c }))
  }, [days, msgs])

  return (
    <div className="rounded-xl border border-line/10 bg-card/60">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-3.5 py-2.5">
        <p className="flex items-center gap-2 text-[12px] font-semibold text-fg/90">
          <MessageSquareText className="h-3.5 w-3.5 text-accent" />
          {title}
          {!loading && !err && (
            <span className="font-normal text-muted">
              共 {total} 条{msgs.length < total ? `，已载 ${msgs.length}` : ''}
            </span>
          )}
        </p>
        {loading && <span className="flex items-center gap-1 text-[11px] text-muted"><Loader2 className="h-3 w-3 animate-spin" />读取中…</span>}
      </div>

      {err ? (
        <p className="px-3.5 py-6 text-center text-[11px] text-muted">{err}</p>
      ) : loading ? (
        <div className="space-y-2 px-3.5 py-4">
          {[0, 1, 2].map((i) => <div key={i} className="h-3 animate-pulse rounded bg-fg/[0.05]" style={{ width: `${70 - i * 12}%` }} />)}
        </div>
      ) : !msgs.length ? (
        <p className="px-3.5 py-6 text-center text-[11px] text-muted">这个筛选条件下没有原文</p>
      ) : (
        <>
          {stats && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-line/[0.07] px-3.5 py-2.5 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3 text-accent" />{stats.days} 天有记录（{stats.first.slice(5)} ~ {stats.last.slice(5)}）</span>
              {!!stats.topBin?.count && <span>最活跃：{stats.topBin.name}（{stats.topBin.count} 条）</span>}
              {!sender && stats.topSender && <span>话最多：{stats.topSender[0]}（{stats.topSender[1]} 条）</span>}
              {stats.topDomain && <span className="inline-flex items-center gap-1"><Link2 className="h-3 w-3" />常见来源：{stats.topDomain[0]}（{stats.topDomain[1]} 次）</span>}
              {stats.words.length > 0 && (
                <span className="inline-flex flex-wrap items-center gap-1">
                  <Hash className="h-3 w-3 text-accent" />高频词：
                  {stats.words.map((w) => (
                    <span key={w.name} className="rounded-full bg-fg/[0.045] px-2 py-0.5 text-[10px] text-fg/75">
                      {w.name} <span className="tabular-nums text-muted/70">{w.count}</span>
                    </span>
                  ))}
                </span>
              )}
            </div>
          )}

          {dayList.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 border-b border-line/[0.07] px-3.5 py-2">
              <span className="text-[10px] text-muted/60">跳到某天：</span>
              <button
                onClick={() => setDayFilter('')}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-[10px] tabular-nums transition-colors',
                  !dayFilter ? 'bg-accent/15 text-accent' : 'bg-fg/[0.045] text-fg/70 hover:bg-fg/[0.08]',
                )}
              >
                全部
              </button>
              {dayList.map((d) => (
                <button
                  key={d.date}
                  onClick={() => setDayFilter(dayFilter === d.date ? '' : d.date)}
                  title={d.date}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[10px] tabular-nums transition-colors',
                    dayFilter === d.date ? 'bg-accent/15 text-accent' : 'bg-fg/[0.045] text-fg/70 hover:bg-fg/[0.08]',
                  )}
                >
                  {d.date.slice(5)} <span className="text-muted/60">{d.count}</span>
                </button>
              ))}
            </div>
          )}

          <div className={cn('overflow-y-auto px-3.5 py-2', maxHeight)}>
            {groups.map((g) => (
              <div key={g.day} className="mb-2">
                <p className="sticky top-0 z-[1] flex items-center gap-2 bg-card/95 py-1.5 text-[10px] font-medium text-muted/80 backdrop-blur">
                  <span className="font-mono tabular-nums">{g.day}</span>
                  <span className="h-px flex-1 bg-line/10" />
                  <span>{g.items.length} 条</span>
                </p>
                <div className="space-y-1">
                  {g.items.map((m, i) => (
                    <div key={`${m.day}-${m.time}-${i}`} className="flex items-start gap-2 rounded-lg px-1.5 py-1 hover:bg-fg/[0.03]">
                      <span className="w-10 shrink-0 pt-0.5 font-mono text-[10px] tabular-nums text-muted/60">{m.time}</span>
                      <span
                        className={cn('w-24 shrink-0 truncate pt-0.5 text-[11px] sm:w-28', m.isSelf ? 'font-medium text-accent' : 'text-fg/75')}
                        title={m.sender}
                      >
                        {m.sender}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="break-words text-[12px] leading-5 text-fg/85">
                          {m.type !== '文字' && (
                            <span className={cn('mr-1.5 inline-block rounded px-1 py-px align-middle text-[10px] leading-4', typeTone(m.type))}>{m.type}</span>
                          )}
                          {m.text || (m.domain ? `链接：${m.domain}` : '（空）')}
                          {m.chars > m.text.length && m.chars > 300 && (
                            <span className="ml-1 text-[10px] text-muted/60">（原消息共 {m.chars} 字，已截断）</span>
                          )}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[10px] text-muted/60">
                          {(!room || room !== m.room) && (
                            <span className={cn('rounded px-1 py-px', m.roomKind === '群聊' ? 'bg-accent/[0.07] text-accent/80' : 'bg-fg/[0.05]')}>
                              {m.roomKind} · {m.room}
                            </span>
                          )}
                          {m.domain && (
                            <span className="inline-flex items-center gap-1"><Link2 className="h-2.5 w-2.5" />{m.domain}</span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            {hasMore && (
              <div className="py-2 text-center">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="focus-ring inline-flex items-center gap-1.5 rounded-full bg-fg/[0.05] px-3 py-1.5 text-[11px] text-fg/75 transition-colors hover:bg-fg/[0.09] disabled:opacity-50"
                >
                  {loadingMore ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                  再加载 {Math.min(limit, total - msgs.length)} 条
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
