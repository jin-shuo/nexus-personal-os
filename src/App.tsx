import { useEffect } from 'react'
import { useAppStore, type Page } from '@/store/app'
import { AppShell } from '@/components/layout/AppLayout'
import { GlobalSearch, } from '@/components/GlobalSearch'
import { QuickCreate, Toaster } from '@/components/QuickCreate'
import Overview from '@/pages/Overview'
import Archive from '@/pages/Archive'
import AIStudio from '@/pages/AIStudio'
import DouyinTimeline from '@/pages/DouyinTimeline'
import Screentime from '@/pages/Screentime'
import WechatAnalysis from '@/pages/WechatAnalysis'
import Sanji from '@/pages/Sanji'
import Guanxingge from '@/pages/Guanxingge'
import BookCollection from '@/pages/BookCollection'
import Tools from '@/pages/Tools'
import SettingsPage from '@/pages/Settings'
import About from '@/pages/About'
import CustomPage from '@/pages/CustomPage'

// 纯函数，接收 page 作为参数。
// 原实现在普通函数里调用 useAppStore(s => s.page)（违反 hooks 规则，
// 且与外层 :54 的订阅重复），现在只保留外层单一订阅。
function renderPage(page: Page) {
  switch (page) {
    case 'overview': return <Overview />
    case 'archive': return <Archive />
    case 'ai': return <AIStudio />
    case 'douyin': return <DouyinTimeline />
    case 'screentime': return <Screentime />
    case 'wechat': return <WechatAnalysis />
    case 'sanji': return <Sanji />
    case 'gxg': return <Guanxingge />
    case 'bookcase': return <BookCollection />
    case 'tools': return <Tools />
    case 'settings': return <SettingsPage />
    case 'about': return <About />
    // 自定义模块：用户在设置里自己加的页签
    default: return page.startsWith('custom-') ? <CustomPage pageKey={page} /> : <Overview />
  }
}

export default function App() {
  const theme = useAppStore((s) => s.theme)

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    // Astryx 主题用 light-dark() + html[data-theme] 决定明暗令牌
    root.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey
      if (!meta) return
      const key = e.key.toLowerCase()
      if (key === 'k') {
        e.preventDefault()
        useAppStore.getState().setSearchOpen(true)
      } else if (key === 'n') {
        e.preventDefault()
        useAppStore.getState().setQuickOpen(true)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const page = useAppStore((s) => s.page)

  return (
    <AppShell>
      <main className="mx-auto w-full max-w-6xl px-4 pb-24 pt-6 lg:px-8 lg:pb-16">
        {/* 去掉 AnimatePresence mode="wait"：它会让旧页先淡出 180ms、
            新页才淡入，用户实际感知到 360ms，且期间两棵树同时挂载。
            现在旧页立即卸载，新页用纯 transform/opacity 动画入场。 */}
        <div key={page} className="page-enter">
          {renderPage(page)}
        </div>
      </main>
      <GlobalSearch />
      <QuickCreate />
      <Toaster />
    </AppShell>
  )
}
