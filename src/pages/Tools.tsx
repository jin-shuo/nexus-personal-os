import { useMemo, useState, type ComponentType } from 'react'
import {
  Wrench, Search, ExternalLink, Folder, ScanText, Sparkles, Video, BookMarked,
  ArrowUpRight, Link2, RefreshCw, ListChecks, PlayCircle, Activity,
} from 'lucide-react'
import { Card, PageHeader } from '@/components/ui/primitives'
import { useAppStore, type Page } from '@/store/app'
import { cn } from '@/lib/utils'
import rawBookmarks from '@/data/bookmarks.json'

interface BookmarkItem {
  title: string
  url: string
  host: string
}

interface BookmarkGroup {
  name: string
  items: BookmarkItem[]
}

const BOOKMARKS = rawBookmarks as { generatedAt: string; groups: BookmarkGroup[] }

/* ---------------- 我做的工具 ---------------- */

interface Tool {
  name: string
  tagline: string
  desc: string
  href: string
  tags: string[]
  icon: ComponentType<{ className?: string }>
  /** 站内子路径，同源打开；外链则新窗口 */
  internal?: boolean
}

const TOOLS: Tool[] = [
  {
    name: '纸页',
    tagline: '讲义笔记转文字',
    desc: '把讲义、笔记拍成照片，就地识别成能选中、能搜索的文字。识别全程在浏览器本地跑，图和字都不出这台机器。',
    href: '/tools/paper/index.html',
    tags: ['OCR', '中文讲义', '本地识别'],
    icon: ScanText,
    internal: true,
  },
  {
    name: 'zhihuishu-autofill',
    tagline: '智慧树答题自动化',
    desc: '在线测试的纯 UI 坐标点击方案：不碰 DevTools，靠滚动钉位与选项文字匹配逐题落子，做完自动保存提交并归档。Windows + Python 标准库，零第三方依赖。',
    href: 'https://github.com/jin-shuo/zhihuishu-autofill',
    tags: ['Skill', 'RPA', '智慧树', 'Python'],
    icon: ListChecks,
  },
  {
    name: 'zhihuishu-keeper',
    tagline: '网课自动续播守护',
    desc: '视频暂停自动续、弹题自动作答并关掉、一节播完自动切下一节。全程不抢鼠标，你随时能接管或叫停。Windows + Pillow + ctypes。',
    href: 'https://github.com/jin-shuo/zhihuishu-keeper',
    tags: ['Skill', '自动化', '网课', 'Windows'],
    icon: PlayCircle,
  },
  {
    name: 'attention-ledger',
    tagline: '屏幕时间核算成账',
    desc: '用相邻记录的时间戳反推真实停留，按性质分七层、四维加权评分，给一句诚实诊断。零依赖 Python 引擎 + 单文件看板，每笔数都能复核。',
    href: 'https://github.com/jin-shuo/attention-ledger',
    tags: ['Skill', '注意力', 'Python', '看板'],
    icon: Activity,
  },
]

/** 站内已有空间，做成紧凑入口，不重复左侧导航的视觉重量 */
const ROOMS: { name: string; page: Page; icon: ComponentType<{ className?: string }> }[] = [
  { name: '玄学知识库', page: 'gxg', icon: Sparkles },
  { name: '藏书阁', page: 'bookcase', icon: BookMarked },
  { name: '抖音注意力账本', page: 'douyin', icon: Video },
]

/* ---------------- 头像色 ---------------- */

/** 用 host 稳定映射到一个色相，同一站点的图标颜色固定，刷新不会跳 */
function hueOf(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return h
}

function SiteMark({ title, host }: { title: string; host: string }) {
  const hue = hueOf(host || title)
  const ch = (title.match(/[A-Za-z\u4e00-\u9fa5]/)?.[0] || '·').toUpperCase()
  return (
    <span
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold"
      style={{
        backgroundColor: `hsl(${hue} 62% 52% / 0.14)`,
        color: `hsl(${hue} 58% 42%)`,
      }}
      aria-hidden="true"
    >
      {ch}
    </span>
  )
}

function BookmarkRow({ item }: { item: BookmarkItem }) {
  return (
    <a
      href={item.url}
      target="_blank"
      rel="noreferrer"
      className="focus-ring group flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-fg/[0.045]"
      title={item.url}
    >
      <SiteMark title={item.title} host={item.host} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] leading-5 text-fg/90">{item.title}</span>
        <span className="block truncate text-[10px] leading-4 text-muted/60">{item.host}</span>
      </span>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted/0 transition-colors group-hover:text-muted/70" />
    </a>
  )
}

/* ---------------- 页面 ---------------- */

export default function Tools() {
  const setPage = useAppStore((s) => s.setPage)
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()

  const groups = useMemo(() => {
    if (!q) return BOOKMARKS.groups
    return BOOKMARKS.groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (it) => it.title.toLowerCase().includes(q) || it.host.toLowerCase().includes(q) || it.url.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.items.length > 0)
  }, [q])

  const tools = useMemo(() => {
    if (!q) return TOOLS
    return TOOLS.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [q])

  const totalBookmarks = BOOKMARKS.groups.reduce((s, g) => s + g.items.length, 0)

  return (
    <div className="space-y-5">
      <PageHeader title="工具聚合" subtitle="自己做的小工具，加上常用站点的一个落脚处" />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/60" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜工具、站点名称或域名…"
          className="focus-ring w-full rounded-xl border border-line/15 bg-card/60 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-muted/60"
        />
      </div>

      {/* ---------------- 我的工具 ---------------- */}
      <section>
        <div className="mb-3 flex items-center gap-2.5">
          <Wrench className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold tracking-tight">我的工具</h2>
          <span className="h-px flex-1 bg-line/10" />
          <span className="text-[10px] text-muted/60">{tools.length} 个</span>
        </div>

        {tools.length === 0 ? (
          <Card className="px-5 py-8 text-center text-xs text-muted">没有匹配的工具</Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {tools.map((t) => (
              <Card key={t.name} hover className="group overflow-hidden p-0">
                <a
                  href={t.href}
                  target={t.internal ? '_self' : '_blank'}
                  rel="noreferrer"
                  className="focus-ring flex h-full flex-col gap-3 p-5"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent/12 text-accent">
                      <t.icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <h3 className="text-[15px] font-semibold tracking-tight">{t.name}</h3>
                        <span className="truncate text-[11px] text-muted">{t.tagline}</span>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-5 text-muted">{t.desc}</p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-muted/40 transition-colors group-hover:text-accent" />
                  </div>
                  <div className="mt-auto flex flex-wrap items-center gap-1.5">
                    {t.tags.map((tag) => (
                      <span key={tag} className="rounded-full bg-fg/[0.05] px-2 py-0.5 text-[10px] text-muted">
                        {tag}
                      </span>
                    ))}
                    <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-muted/60">
                      <Link2 className="h-3 w-3" />
                      {t.internal ? '站内打开' : '新窗口打开'}
                    </span>
                  </div>
                </a>
              </Card>
            ))}
          </div>
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-muted/60">站内直达</span>
          {ROOMS.map((r) => (
            <button
              key={r.page}
              onClick={() => setPage(r.page)}
              className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line/10 px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
            >
              <r.icon className="h-3 w-3" />
              {r.name}
            </button>
          ))}
        </div>
      </section>

      {/* ---------------- 收藏文件夹 ---------------- */}
      <section>
        <div className="mb-3 flex items-center gap-2.5">
          <Folder className="h-4 w-4 text-accent" />
          <h2 className="text-sm font-semibold tracking-tight">收藏文件夹</h2>
          <span className="h-px flex-1 bg-line/10" />
          <span className="text-[10px] text-muted/60">{totalBookmarks} 个站点</span>
        </div>

        {groups.length === 0 ? (
          <Card className="px-5 py-8 text-center text-xs text-muted">没有匹配的站点</Card>
        ) : (
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {groups.map((g) => (
              <Card key={g.name} className="p-2.5">
                <div className="mb-1 flex items-center gap-2 px-2 py-1">
                  <Folder className="h-3.5 w-3.5 text-muted/70" />
                  <span className="text-[12px] font-semibold tracking-tight">{g.name}</span>
                  <span className="ml-auto font-mono text-[10px] tabular-nums text-muted/50">{g.items.length}</span>
                </div>
                <div className="space-y-0.5">
                  {g.items.map((it) => (
                    <BookmarkRow key={`${it.url}-${it.title}`} item={it} />
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )}

        <p className="mt-2.5 flex items-center gap-1.5 text-[10px] leading-5 text-muted/55">
          <RefreshCw className="h-3 w-3 shrink-0" />
          收藏读自 Edge 书签（{BOOKMARKS.generatedAt} 快照）。浏览器里增删后，重跑
          <code className="rounded bg-fg/[0.06] px-1 py-px font-mono text-[10px]">node scripts/sync-bookmarks.mjs</code>
          再构建即可。
        </p>
      </section>
    </div>
  )
}
