import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard, Bot, Video, Sparkles, BookMarked,
  Settings, Info, Search, Plus, Bell, Sun, Moon, Menu, PanelLeftClose, PanelLeftOpen, X,
  ClipboardList, AlertCircle, ChevronRight, Wrench, CalendarRange, MonitorSmartphone, MessageCircle,
} from 'lucide-react'
import { useAppStore, type Page } from '@/store/app'
import { useDataStore } from '@/store/data'
import { useDiyStore } from '@/store/diy'
import { cn, todayStr, isOverdue } from '@/lib/utils'
import { IconButton } from '@/components/ui/primitives'
import { GlassSearch } from '@/components/ui/GlassSearch'
import { Avatar } from '@/components/ui/avatar'

interface NavItem {
  key: Page
  label: string
  /** 折叠态 tooltip 里补上英文原名，方便对照 */
  en: string
  icon: ReactNode
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'overview', label: '总览', en: 'Overview', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
  { key: 'archive', label: '每日归档', en: 'Daily Archive', icon: <CalendarRange className="h-[18px] w-[18px]" /> },
  { key: 'ai', label: 'AI 实验室', en: 'AI Studio', icon: <Bot className="h-[18px] w-[18px]" /> },
  { key: 'douyin', label: '抖音时间线', en: 'Douyin Timeline', icon: <Video className="h-[18px] w-[18px]" /> },
  { key: 'screentime', label: '电脑用时', en: 'Screen Time', icon: <MonitorSmartphone className="h-[18px] w-[18px]" /> },
  { key: 'wechat', label: '微信分析', en: 'WeChat Analysis', icon: <MessageCircle className="h-[18px] w-[18px]" /> },
  { key: 'gxg', label: '玄学知识库', en: 'Occult Library', icon: <Sparkles className="h-[18px] w-[18px]" /> },
  { key: 'bookcase', label: '藏书阁', en: 'Bookcase', icon: <BookMarked className="h-[18px] w-[18px]" /> },
  { key: 'tools', label: '工具箱', en: 'Tools', icon: <Wrench className="h-[18px] w-[18px]" /> },
]

/**
 * 侧栏可见项。每日归档里是日记正文（已脱敏，但仍是私密内容），
 * 只在桌面版（app://nexus，本机）出现；网页版即使带 sharecode 也不该把这几十篇推到公网。
 */
/**
 * 桌面版专属的页面：归档是日记正文，电脑用时是作息与程序使用习惯，
 * 都不该跟着网页版公开（网页版即使有 sharecode 也只是一条链接）。
 * 网页版里这两项直接不出现在导航，页面本身也不可达。
 */
const DESKTOP_ONLY: Page[] = ['archive', 'screentime']

/**
 * 应用 DIY 配置后的导航：隐藏项剔除、改名、按用户顺序排，
 * 并把自建模块追加进来。桌面专属项仍按环境过滤，网页版看不到日记/作息。
 */
function useVisibleNav(): NavItem[] {
  const navHidden = useDiyStore((s) => s.navHidden)
  const navNames = useDiyStore((s) => s.navNames)
  const navOrder = useDiyStore((s) => s.navOrder)
  const modules = useDiyStore((s) => s.modules)

  return useMemo(() => {
    const isDesktop = typeof window !== 'undefined' && !!window.nexusDesktop
    const custom: NavItem[] = modules.map((m) => ({
      key: m.key, label: m.label, en: 'Custom', icon: <span className="text-base leading-none">{m.icon}</span>,
    }))
    const all = [...NAV_ITEMS, ...custom]
    const rank = (key: string) => {
      const i = navOrder.indexOf(key)
      return i < 0 ? Number.MAX_SAFE_INTEGER : i
    }
    return all
      .filter((item) => !navHidden.includes(item.key))
      .filter((item) => !DESKTOP_ONLY.includes(item.key) || isDesktop)
      .sort((a, b) => rank(a.key) - rank(b.key))
      .map((item) => navNames[item.key] ? { ...item, label: navNames[item.key] } : item)
  }, [navHidden, navNames, navOrder, modules])
}

const BOTTOM_ITEMS: NavItem[] = [

  { key: 'settings', label: '设置', en: 'Settings', icon: <Settings className="h-[18px] w-[18px]" /> },
  { key: 'about', label: '关于 Aura', en: 'About Aura', icon: <Info className="h-[18px] w-[18px]" /> },
]

function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent/70 shadow-sm">
        <svg viewBox="0 0 64 64" className="h-6 w-6 text-white" aria-hidden="true">
          <ellipse cx="32" cy="32" rx="20" ry="8.4" fill="none" stroke="currentColor" strokeWidth="3.4" transform="rotate(-28 32 32)" />
          <circle cx="49.6" cy="22.6" r="3.8" fill="#f2c66d" />
          <circle cx="32" cy="32" r="2.2" fill="currentColor" />
        </svg>
      </div>
      {!collapsed && (
        <div className="leading-tight">
          <div className="text-[15px] font-semibold tracking-tight">Aura</div>
          <div className="text-[10px] text-muted">个人智能系统</div>
        </div>
      )}
    </div>
  )
}

function NavButton({
  item, collapsed, onClick,
}: { item: NavItem; collapsed?: boolean; onClick?: () => void }) {
  const page = useAppStore((s) => s.page)
  const setPage = useAppStore((s) => s.setPage)
  const active = page === item.key
  return (
    <button
      onClick={() => {
        setPage(item.key)
        onClick?.()
      }}
      title={collapsed ? `${item.label} · ${item.en}` : undefined}
      className={cn(
        'focus-ring group flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150',
        active
          ? 'bg-accent/10 text-accent'
          : 'text-muted hover:bg-fg/5 hover:text-fg',
        collapsed && 'justify-center px-0 py-2.5',
      )}
    >
      <span className="shrink-0 transition-transform duration-150 group-active:scale-90">{item.icon}</span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  )
}

/* ---------------- 桌面侧边栏 ---------------- */

function Sidebar() {
  const collapsed = useAppStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useAppStore((s) => s.toggleSidebar)
  const navItems = useVisibleNav()

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line/10 bg-bg/70 glass-blur lg:flex',
        collapsed ? 'w-16' : 'w-60',
      )}
    >
      <div className={cn('flex h-16 shrink-0 items-center border-b border-line/10 px-4', collapsed && 'justify-center px-0')}>
        <Logo collapsed={collapsed} />
      </div>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {!collapsed && (
          <div className="mb-1 px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted/60">
            空间
          </div>
        )}
        {navItems.map((item) => (
          <NavButton key={item.key} item={item} collapsed={collapsed} />
        ))}
        <div className="mt-auto" />
        {BOTTOM_ITEMS.map((item) => (
          <NavButton key={item.key} item={item} collapsed={collapsed} />
        ))}
        <button
          onClick={toggleSidebar}
          className={cn(
            'focus-ring mt-1 flex items-center gap-3 rounded-xl px-3 py-2 text-xs text-muted/70 transition-colors hover:bg-fg/5 hover:text-fg',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          {!collapsed && '收起侧边栏'}
        </button>
      </nav>
    </aside>
  )
}

/* ---------------- 移动端抽屉 ---------------- */

function MobileDrawer() {
  const open = useAppStore((s) => s.mobileNavOpen)
  const setOpen = useAppStore((s) => s.setMobileNavOpen)
  const navItems = useVisibleNav()

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, setOpen])

  return createDrawerPortal(open, () => setOpen(false), navItems)
}

function createDrawerPortal(open: boolean, onClose: () => void, navItems: NavItem[]) {
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <motion.div
            className="absolute inset-0 bg-black/30 dark:bg-black/50"
            style={{ backdropFilter: 'blur(6px)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="card-surface glass-blur absolute inset-y-0 left-0 flex w-72 flex-col rounded-none border-y-0 border-l-0"
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line/10 px-4">
              <Logo />
              <IconButton onClick={onClose}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
              <div className="mb-1 px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted/60">空间</div>
              {navItems.map((item) => (
                <NavButton key={item.key} item={item} onClick={onClose} />
              ))}
              <div className="mt-4 mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted/60">系统</div>
              {BOTTOM_ITEMS.map((item) => (
                <NavButton key={item.key} item={item} onClick={onClose} />
              ))}
            </nav>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}

/* ---------------- 点击外部关闭 ---------------- */

function useClickOutside(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  // 调用方几乎都传内联箭头函数，直接放进 deps 会导致每次父级渲染都
  // 卸载/重挂 document 级监听。用 ref 持有最新回调，deps 保持为空。
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onCloseRef.current()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])
  return ref
}

/* ---------------- 通知 ---------------- */

function Notifications() {
  const tasks = useDataStore((s) => s.tasks)
  const setPage = useAppStore((s) => s.setPage)
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(() => setOpen(false))
  const today = todayStr()
  const { dueToday, overdue } = useMemo(() => ({
    dueToday: tasks.filter((t) => !t.done && t.dueDate === today),
    overdue: tasks.filter((t) => isOverdue(t.dueDate, t.done)),
  }), [tasks, today])
  const count = dueToday.length + overdue.length

  return (
    <div className="relative" ref={ref}>
      <IconButton onClick={() => setOpen(!open)} title="通知">
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-semibold text-white">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </IconButton>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="card-surface glass-blur absolute right-0 top-11 z-50 w-80 rounded-2xl p-2"
          >
            <div className="px-3 py-2 text-xs font-semibold text-muted">待办提醒</div>
            {count === 0 ? (
              <div className="flex items-center gap-2.5 px-3 py-3 text-xs text-muted">
                <ClipboardList className="h-4 w-4 shrink-0" />
                今天没有到期或逾期的任务
              </div>
            ) : (
              <div className="max-h-64 space-y-1 overflow-y-auto">
                {overdue.map((t) => (
                  <div key={t.id} className="flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-fg/5">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                    <div className="min-w-0">
                      <div className="truncate">{t.title}</div>
                      <div className="text-[11px] text-danger">已逾期 · {t.dueDate}</div>
                    </div>
                  </div>
                ))}
                {dueToday.map((t) => (
                  <div key={t.id} className="flex items-start gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-fg/5">
                    <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    <div className="min-w-0">
                      <div className="truncate">{t.title}</div>
                      <div className="text-[11px] text-muted">今天到期</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <button
              onClick={() => { setPage('overview'); setOpen(false) }}
              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs text-accent hover:bg-accent/10"
            >
              前往总览
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* ---------------- 顶栏 ---------------- */

function TopBar() {
  const page = useAppStore((s) => s.page)
  const setPage = useAppStore((s) => s.setPage)
  const setMobileNavOpen = useAppStore((s) => s.setMobileNavOpen)
  const setSearchOpen = useAppStore((s) => s.setSearchOpen)
  const setQuickOpen = useAppStore((s) => s.setQuickOpen)
  const theme = useAppStore((s) => s.theme)
  const toggleTheme = useAppStore((s) => s.toggleTheme)
  const profile = useDataStore((s) => s.profile)

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b border-line/10 bg-bg/70 glass-blur px-4 lg:px-6">
      <IconButton className="lg:hidden" onClick={() => setMobileNavOpen(true)} title="菜单">
        <Menu className="h-5 w-5" />
      </IconButton>

      <GlassSearch onOpen={() => setSearchOpen(true)} />
      <IconButton className="sm:hidden" onClick={() => setSearchOpen(true)} title="搜索">
        <Search className="h-[18px] w-[18px]" />
      </IconButton>

      <div className="flex-1" />

      {page !== 'overview' && (
        <IconButton onClick={() => setQuickOpen(true)} title="新建任务 (⌘N)">
          <Plus className="h-[18px] w-[18px]" />
        </IconButton>
      )}
      <Notifications />
      <IconButton onClick={toggleTheme} title={theme === 'dark' ? '切换浅色' : '切换深色'}>
        {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
      </IconButton>
      <button
        onClick={() => setPage('settings')}
        title="个人设置"
  className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-[filter] duration-200 hover:brightness-110"
>
  <Avatar profile={profile} />
</button>
    </header>
  )
}

/* ---------------- 布局主体 ---------------- */

export function AppShell({ children }: { children: ReactNode }) {
  const collapsed = useAppStore((s) => s.sidebarCollapsed)
  return (
    <div className="min-h-screen bg-bg text-fg">
      <div className="app-ambient" aria-hidden="true" />
      <Sidebar />
      <MobileDrawer />
      {/* 不使用 transition-[padding]：padding 每帧都会让主内容区全体重新布局，
          而侧栏收起只是个低频动作，瞬时切换反而更快。 */}
      <div className={cn('relative z-10 min-h-screen', collapsed ? 'lg:pl-16' : 'lg:pl-60')}>
        <TopBar />
        {children}
      </div>
    </div>
  )
}
