import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * 内置页面；自定义模块的 key 形如 `custom-xxx`，
 * 也作为 Page 传入（所以这里用 string 兜底，App.tsx 会分流）。
 */
export type Page =
  | 'archive' | 'ai' | 'douyin' | 'screentime' | 'wechat' | 'gxg' | 'tools'
  | 'settings' | 'about' | (string & {})

/**
 * 总览下线后的默认落地页：取导航第一项。
 * 网页版没有「每日归档」（桌面专属，见 AppLayout 的 DESKTOP_ONLY），落 AI 实验室。
 */
export const DEFAULT_PAGE: Page =
  typeof window !== 'undefined' && window.nexusDesktop ? 'archive' : 'ai'

export type Theme = 'light' | 'dark'

interface AppState {
  page: Page
  setPage: (p: Page) => void
  theme: Theme
  toggleTheme: () => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  mobileNavOpen: boolean
  setMobileNavOpen: (b: boolean) => void
  searchOpen: boolean
  setSearchOpen: (b: boolean) => void
}

const prefersDark =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-color-scheme: dark)').matches

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      page: DEFAULT_PAGE,
      setPage: (page) => set({ page, mobileNavOpen: false }),
      theme: prefersDark ? 'dark' : 'light',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      mobileNavOpen: false,
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      searchOpen: false,
      setSearchOpen: (searchOpen) => set({ searchOpen }),
    }),
    {
      name: 'nexus-ui',
      partialize: (s) => ({ theme: s.theme, sidebarCollapsed: s.sidebarCollapsed }),
    },
  ),
)
