import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen, ChevronDown, Search, Loader2, AlertTriangle, BookMarked,
  FileText, X, List, ArrowLeft,
} from 'lucide-react'
import { Card, Badge } from '@/components/ui/primitives'
import { Markdown } from '@/lib/markdown'
import { cn } from '@/lib/utils'
import {
  loadSanji, loadZgjmExplain, searchSanji, extractSections, SANJI_OVERVIEW,
  type SanjiCorpus, type SanjiArticle, type SanjiHit, type DreamExplainMap,
} from '@/lib/sanji'

type View = 'overview' | 'read'

/** 文章小节（存档点） */
interface Section {
  title: string
  index: number
}

/** 小节导航：点击跳转到对应存档点 */
function SectionNav({ sections, onJump }: { sections: Section[]; onJump: (i: number) => void }) {
  return (
    <div className="rounded-xl border border-line/10 bg-fg/[0.025] p-2.5">
      <p className="mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted/80">
        本篇小节 · {sections.length}
      </p>
      <div className="max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
        {sections.map((s, i) => (
          <button
            key={i}
            onClick={() => onJump(i)}
            className="focus-ring flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] leading-5 text-fg/75 transition-colors hover:bg-fg/[0.05] hover:text-fg"
          >
            <span className="mt-[3px] shrink-0 font-mono text-[9px] text-accent/60">
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="min-w-0 flex-1">{s.title}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export default function Sanji() {
  const [corpus, setCorpus] = useState<SanjiCorpus | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [view, setView] = useState<View>('overview')
  const [bookKey, setBookKey] = useState('tianji')
  const [openCh, setOpenCh] = useState<string | null>(null)
  const [article, setArticle] = useState<SanjiArticle | null>(null)
  const [articlePath, setArticlePath] = useState('')
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SanjiHit[]>([])
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [dreamExplain, setDreamExplain] = useState<DreamExplainMap | null>(null)

  // 周公解梦的白话解析按需加载：只在解析数据没到手时拉一次
  useEffect(() => {
    if (dreamExplain) return
    loadZgjmExplain()
      .then(setDreamExplain)
      .catch(() => { /* 解析缺失不影响原文阅读 */ })
  }, [dreamExplain])

  // 进入页面即后台预加载语料，检索/目录随时可用
  useEffect(() => {
    let alive = true
    setLoading(true)
    loadSanji()
      .then((d) => { if (alive) setCorpus(d) })
      .catch((e) => { if (alive) setError(e instanceof Error ? e.message : '加载失败') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  const book = corpus?.books.find((b) => b.key === bookKey) ?? corpus?.books[0]
  const counts = useMemo(() => {
    if (!corpus) return {} as Record<string, number>
    return Object.fromEntries(corpus.books.map((b) => [b.key, b.chapters.reduce((n, c) => n + c.count, 0)]))
  }, [corpus])

  const doSearch = () => {
    if (!corpus || !query.trim()) return
    setSearching(true)
    // 让出一帧再检索，避免输入时卡顿
    requestAnimationFrame(() => {
      setHits(searchSanji(corpus, query))
      setSearched(true)
      setSearching(false)
    })
  }

  const openArticle = (a: SanjiArticle, bookName: string, chapterName: string) => {
    setArticle(a)
    setArticlePath(`${bookName} / ${chapterName}`)
    setView('read')
    setMobileNav(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /** 当前文章的小节（存档点） */
  const sections = useMemo<Section[]>(() => {
    if (!article) return []
    return extractSections(article.text).map((title, index) => ({ title, index }))
  }, [article])

  /** 跳转到某个小节 */
  const jumpTo = (index: number) => {
    // 存档点渲染成 .sanji-checkpoint，按出现顺序定位
    const nodes = document.querySelectorAll('.sanji-checkpoint')
    const el = nodes[index] as HTMLElement | undefined
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // ---------- 目录树 ----------
  const nav = (
    <div className="flex min-h-0 flex-col">
      <div className="flex gap-1.5 border-b border-line/10 pb-2.5">
        {corpus?.books.map((b) => (
          <button
            key={b.key}
            onClick={() => { setBookKey(b.key); setOpenCh(null) }}
            className={cn(
              'focus-ring flex-1 rounded-lg px-2 py-1.5 text-[11px] font-medium transition',
              bookKey === b.key ? 'bg-accent/12 text-accent' : 'text-muted hover:bg-fg/[0.05]',
            )}
          >{b.name}</button>
        ))}
      </div>
      <p className="mt-2.5 text-[10px] leading-5 text-muted">
        {book?.name} · {counts[book?.key ?? ''] ?? 0} 篇 · {book?.chapters.length ?? 0} 章
      </p>
      <div className="mt-1.5 max-h-[46vh] space-y-1.5 overflow-y-auto pr-1 md:max-h-[calc(100vh-360px)]">
        {book?.chapters.map((ch) => {
          const open = openCh === ch.name
          return (
            <div key={ch.name} className="rounded-xl border border-line/10 bg-fg/[0.02]">
              <button
                onClick={() => setOpenCh(open ? null : ch.name)}
                className="focus-ring flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left"
              >
                <span className="min-w-0 flex-1 truncate text-[12px] font-medium">{ch.name}</span>
                <span className="shrink-0 text-[10px] text-muted">{ch.count}</span>
                <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-muted transition-transform', open && 'rotate-180')} />
              </button>
              {open && (
                <div className="space-y-0.5 border-t border-line/10 px-1.5 py-1.5">
                  {ch.articles.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => openArticle(a, book.name, ch.name)}
                      className={cn(
                        'focus-ring block w-full rounded-lg px-2 py-1.5 text-left text-[11px] leading-5 transition',
                        article?.id === a.id ? 'bg-accent/10 text-accent' : 'text-fg/75 hover:bg-fg/[0.05]',
                      )}
                    >{a.title}</button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )

  // ---------- 概览 ----------
  if (view === 'overview') {
    return (
      <div className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
              <BookOpen className="h-5 w-5 text-accent" />
              倪师三纪
            </h1>
            <p className="mt-1 text-sm text-muted">天纪 · 人纪 · 地纪 · 周公解梦 — 精读概览与原文检索</p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-[11px] text-accent sm:flex">
            <BookMarked className="h-3 w-3" />
            {corpus ? `${corpus.articleCount} 篇原文` : '只读归档'}
          </span>
        </div>

        <Card className="p-5">
          <p className="text-[13px] leading-7 text-fg/85">{SANJI_OVERVIEW.intro}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted">
            <span>来源：网络公开教学资料整理</span>
            <span>形式：纯文字讲义</span>
            <span>用途：个人学习研究</span>
          </div>
        </Card>

        <section className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent/70">Collection</p>
            <h2 className="text-base font-semibold tracking-tight">分册一览</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {SANJI_OVERVIEW.books.map((b) => (
              <button
                key={b.key}
                onClick={() => { setBookKey(b.key); setOpenCh(null); setView('read'); setArticle(null) }}
                className="focus-ring group flex min-w-0 flex-col gap-2 rounded-2xl border border-line/10 bg-fg/[0.025] p-4 text-left transition hover:border-accent/30 hover:bg-accent/[0.045]"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-xs font-semibold text-accent">{b.name.slice(0, 1)}</span>
                  <Badge className="bg-fg/[0.06] text-muted">
                    {loading ? '…' : `${counts[b.key] ?? 0} 篇`}
                  </Badge>
                </div>
                <h3 className="text-sm font-semibold">{b.name} · {b.sub}</h3>
                <p className="text-[11px] text-accent/80">{b.detail}</p>
                <p className="text-[12px] leading-6 text-fg/75">{b.desc}</p>
                <p className="mt-auto border-t border-line/10 pt-2 text-[10px] leading-5 text-muted">
                  阅读顺序：{b.order}
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent/70">Study path</p>
            <h2 className="text-base font-semibold tracking-tight">推荐学习路径</h2>
          </div>
          <Card className="p-4">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {['针灸大成', '黄帝内经', '神农本草经', '伤寒论', '金匮要略'].map((s, i) => (
                <span key={s} className="flex items-center gap-2">
                  {i > 0 && <span className="text-muted/50">→</span>}
                  <span className="rounded-lg bg-accent/[0.07] px-2.5 py-1.5 text-accent/90">{s}</span>
                </span>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-6 text-muted">
              人纪五部按顺序学；天纪可并行或之后学，从「天机道」与「人间道·六十四卦」入手。地纪仅存序言，无完整版。
            </p>
          </Card>
        </section>

        <div className="flex flex-col items-stretch gap-3 sm:flex-row">
          <button
            onClick={() => { setView('read'); setArticle(null) }}
            className="focus-ring flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 text-[13px] font-medium text-white transition hover:brightness-110"
          >
            <List className="h-4 w-4" /> 浏览分册目录
          </button>
          <div className="relative flex flex-1 items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') doSearch() }}
              placeholder="全文检索，如：桂枝汤 / 乾为天"
              className="focus-ring w-full rounded-xl border border-line/15 bg-fg/[0.03] py-3 pl-9 pr-20 text-[12px] outline-none"
            />
            <button onClick={doSearch} disabled={!corpus || !query.trim()} className="focus-ring absolute right-2 rounded-lg bg-accent/10 px-2.5 py-1.5 text-[11px] text-accent disabled:opacity-40">检索</button>
          </div>
        </div>

        {searched && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">检索结果 · {hits.length} 条</h2>
              <button onClick={() => { setSearched(false); setQuery('') }} className="focus-ring rounded-lg p-1 text-muted hover:text-fg"><X className="h-4 w-4" /></button>
            </div>
            {hits.length === 0 ? (
              <p className="rounded-xl bg-fg/[0.03] p-4 text-center text-xs text-muted">没有命中，换个关键词试试</p>
            ) : (
              <div className="space-y-2">
                {hits.map((h) => (
                  <button
                    key={h.article.id}
                    onClick={() => {
                      const b = corpus?.books.find((x) => x.name === h.book)
                      if (b) setBookKey(b.key)
                      openArticle(h.article, h.book, h.chapter)
                    }}
                    className="focus-ring block w-full rounded-xl border border-line/10 bg-fg/[0.025] p-3 text-left transition hover:border-accent/30"
                  >
                    <div className="flex items-center gap-2 text-[10px] text-muted">
                      <span className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">{h.book}</span>
                      <span className="truncate">{h.chapter}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] font-medium">{h.article.title}</p>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted">{h.snippet}</p>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-danger/25 bg-danger/[0.06] px-4 py-3 text-xs text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" /> 语料加载失败：{error}
          </div>
        )}

        <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] px-4 py-3">
          <p className="text-[11px] leading-6 text-muted">{SANJI_OVERVIEW.notice}</p>
        </div>
      </div>
    )
  }

  // ---------- 阅读 ----------
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => setView('overview')} className="focus-ring flex items-center gap-1 rounded-lg px-2 py-1.5 text-[12px] text-muted hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> 概览
        </button>
        <button onClick={() => setMobileNav((v) => !v)} className="focus-ring rounded-lg border border-line/15 px-2.5 py-1.5 text-[11px] text-muted md:hidden">
          {mobileNav ? '收起目录' : '目录'}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
        <Card className={cn('min-w-0 p-3', !mobileNav && 'hidden md:block')}>{nav}</Card>

        <Card className="min-w-0 p-4 md:p-6">
          {article ? (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line/10 pb-3">
                <div className="min-w-0">
                  <p className="text-[10px] text-muted">{articlePath}</p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight">{article.title}</h2>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {sections.length > 1 && (
                    <button
                      onClick={() => setMobileNav((v) => !v)}
                      className="focus-ring rounded-lg border border-line/15 px-2.5 py-1.5 text-[11px] text-muted md:hidden"
                    >
                      小节 {sections.length}
                    </button>
                  )}
                  <Badge className="bg-fg/[0.06] text-muted">{article.words.toLocaleString()} 字</Badge>
                </div>
              </div>

              {/* 小节导航（存档点）：手机上折叠，桌面上浮在正文上方 */}
              {sections.length > 1 && (
                <div className={cn('mb-4 md:hidden', !mobileNav && 'hidden')}>
                  <SectionNav sections={sections} onJump={jumpTo} />
                </div>
              )}

              <div className="sanji-md max-h-[70vh] overflow-y-auto pr-2">
                <Markdown
                  text={article.text}
                  explain={book?.key === 'zgjm' ? (dreamExplain ?? undefined) : undefined}
                />
                {book?.key === 'zgjm' && !dreamExplain && (
                  <p className="mt-3 text-[11px] text-muted">白话解析加载中，稍候即可点开每条的「解」…</p>
                )}
              </div>
              <div className="mt-5 flex justify-between border-t border-line/10 pt-3 text-[11px] text-muted">
                <span>{book?.key === 'zgjm' ? '周公解梦 · 古籍原文' : '倪师三纪 · 书面化整理'}</span>
                <button onClick={() => setArticle(null)} className="focus-ring hover:text-accent">返回目录</button>
              </div>
            </>
          ) : (
            <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 text-center">
              <FileText className="h-8 w-8 text-accent/40" />
              <div>
                <p className="text-sm font-medium">从左侧目录选择篇目</p>
                <p className="mt-1 text-[11px] text-muted">或在概览页用全文检索快速定位</p>
              </div>
              {loading && <p className="flex items-center gap-2 text-[11px] text-muted"><Loader2 className="h-3.5 w-3.5 animate-spin" /> 正在加载原文…</p>}
            </div>
          )}
        </Card>
      </div>
    </div>
  )
}
