import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Page =
  | 'overview' | 'execution' | 'archive' | 'ai' | 'douyin' | 'gxg' | 'bookcase' | 'tools'
  | 'settings' | 'about'

export type ExecutionTab = 'tasks' | 'goals' | 'projects'

export type Theme = 'light' | 'dark'

interface AppState {
  page: Page
  setPage: (p: Page) => void
  /** 藏书阁「站内阅读」跳过来时要打开的玄学页签 */
  gxgTabRequest: string | null
  requestGxgTab: (tab: string | null) => void
  /** 总览的「查看全部」跳过来时要打开的执行台页签 */
  executionTabRequest: ExecutionTab | null
  requestExecutionTab: (tab: ExecutionTab | null) => void
  theme: Theme
  toggleTheme: () => void
  sidebarCollapsed: boolean
  toggleSidebar: () => void
  mobileNavOpen: boolean
  setMobileNavOpen: (b: boolean) => void
  searchOpen: boolean
  setSearchOpen: (b: boolean) => void
  quickOpen: boolean
  setQuickOpen: (b: boolean) => void
}

const prefersDark =
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-color-scheme: dark)').matches

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      page: 'overview',
      setPage: (page) => set({ page, mobileNavOpen: false }),
      gxgTabRequest: null,
      requestGxgTab: (tab) => set({ gxgTabRequest: tab }),
      executionTabRequest: null,
      requestExecutionTab: (tab) => set({ executionTabRequest: tab }),
      theme: prefersDark ? 'dark' : 'light',
      toggleTheme: () => set((s) => ({ theme: s.theme === 'dark' ? 'light' : 'dark' })),
      sidebarCollapsed: false,
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      mobileNavOpen: false,
      setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
      searchOpen: false,
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      quickOpen: false,
      setQuickOpen: (quickOpen) => set({ quickOpen }),
    }),
    {
      name: 'nexus-ui',
      partialize: (s) => ({ theme: s.theme, sidebarCollapsed: s.sidebarCollapsed }),
    },
  ),
)
