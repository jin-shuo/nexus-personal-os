import { Search } from 'lucide-react'

/**
 * 顶栏搜索入口（轻量静态玻璃）
 *
 * 历史上这里嵌过 liquid-glass-react 的液态玻璃组件，带来三个硬伤：
 *   1. 在 container 上绑 mousemove，每次移动触发两次 setState（无 rAF 节流）
 *   2. 渲染期反复 getBoundingClientRect()，形成强制同步布局（layout thrash）
 *   3. span 同时挂 backdrop-filter + 含 feImage/feDisplacementMap 的 SVG 滤镜，
 *      而它位于 sticky 顶栏内 —— 滚动时逐帧重算
 * 而它的交互诉求其实只有一个「点一下打开命令面板」，鼠标跟随形变纯属装饰。
 * 因此改为纯 CSS 实现的静态玻璃：保留玻璃观感，运行时开销归零。
 */
export function GlassSearch({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label="搜索一切（⌘K）"
      className="glass-lite focus-ring hidden h-10 w-full max-w-sm flex-1 items-center gap-2.5 rounded-xl px-3.5 text-sm text-muted focus-ring sm:flex md:max-w-md"
    >
      <Search className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate text-left">搜索一切…</span>
      <kbd className="rounded-md border border-line/15 bg-fg/5 px-1.5 py-0.5 font-mono text-[10px] text-muted">
        ⌘K
      </kbd>
    </button>
  )
}
