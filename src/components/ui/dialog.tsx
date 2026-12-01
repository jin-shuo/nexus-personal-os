import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button, IconButton } from './primitives'

interface DialogProps {
  open: boolean
  onClose: () => void
  title?: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  width?: string
  /** 内容区域是否需要滚动 */
  scroll?: boolean
  /**
   * 液态玻璃质感。只给「背后有内容可折射」的模态浮层用（命令面板这类）。
   * 遮罩会同步减薄：遮罩太糊的话背后没有细节，玻璃就没有可折射的素材，
   * 看起来只是一块半透明白板。普通表单弹窗保持默认样式，避免多一层模糊。
   */
  glass?: boolean
}

export function Dialog({
  open, onClose, title, description, children, footer, width = 'max-w-lg', scroll = true, glass = false,
}: DialogProps) {
  // 调用方的 onClose 几乎都是内联箭头函数，放进 deps 会导致弹窗打开期间
  // 父级任何重渲染都重挂 keydown 监听，并反复改写 body.style.overflow。
  // 用 ref 持有最新回调，deps 只保留 open。
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', handler)

    /* 锁滚动的同时把腾出来的滚动条宽度补回去。
     *
     * 只写 overflow:hidden 会让滚动条消失、可用宽度 +15px，整页内容跟着重排一次，
     * 表现为"弹窗弹出来的同时页面往右窜一下"。常见的 scrollbar-gutter: stable
     * 在这里不管用 —— 规范上它只对可滚动的容器预留槽位，一旦 overflow 被改成
     * hidden，Chromium 就把槽位一起收掉了（实测 clientWidth 依然从 1270 跳到 1280）。
     *
     * 所以改成按实际滚动条宽度补 padding：内容区宽度保持不变，也就没有重排。
     * 页面本来就不需要滚动条时 scrollbarWidth 为 0，不加任何 padding。 */
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    const prevOverflow = document.body.style.overflow
    const prevPadding = document.body.style.paddingRight
    document.body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`

    return () => {
      window.removeEventListener('keydown', handler)
      document.body.style.overflow = prevOverflow
      document.body.style.paddingRight = prevPadding
    }
  }, [open])

  const panelRef = useRef<HTMLDivElement>(null)

  /* 指针光斑跟随（仅玻璃模式）
   * 三条约束，都是为了不把性能还回去：
   *   1. window 级 pointermove 用 rAF 合并，一帧最多写一次样式；
   *   2. getBoundingClientRect 只在打开时量一次 —— 模态期间 body 已锁滚动，
   *      rect 不会变（窗口 resize 时才重量），避免每帧强制同步布局；
   *   3. 只写 CSS 变量，不 setState，所以完全不触发 React 渲染。
   * 触屏设备没有 hover 语义，直接跳过，省掉无意义的监听。 */
  useEffect(() => {
    if (!open || !glass) return
    const node = panelRef.current
    if (!node) return
    if (!window.matchMedia('(hover: hover)').matches) return

    let raf = 0
    let px = 0
    let py = 0
    let rect = node.getBoundingClientRect()
    const measure = () => {
      rect = node.getBoundingClientRect()
    }
    const onMove = (e: PointerEvent) => {
      px = e.clientX
      py = e.clientY
      node.style.setProperty('--sheen', '1')
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        node.style.setProperty('--mx', `${px - rect.left}px`)
        node.style.setProperty('--my', `${py - rect.top}px`)
      })
    }
    const onLeave = () => node.style.setProperty('--sheen', '0')

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('resize', measure)
    document.addEventListener('pointerleave', onLeave)
    return () => {
      if (raf) cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', measure)
      document.removeEventListener('pointerleave', onLeave)
    }
  }, [open, glass])

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            className={
              glass
                ? 'absolute inset-0 bg-black/20 dark:bg-black/60'
                : 'absolute inset-0 bg-black/35 dark:bg-black/60'
            }
            /* 遮罩层不再用 backdrop-filter —— 这是「选中文字后打开弹窗卡顿」的元凶。
             *
             * 遮罩是 fixed inset-0，等于给整个视口套一层背景模糊。Chromium 为此要
             * 把整个 backdrop root 抠成一张 render surface 快照，而这张快照有个致命
             * 特性：页面存在文字选区时命中不了缓存。因为 ::selection 的高亮是画在
             * backdrop root 里的，选区一变（或弹窗出现导致选区被收起）就让快照失效，
             * 遮罩出现的那一帧必须把全视口重新栅格化一遍。
             *
             * 实测（真实 GPU 窗口，1280×900，35 张卡片）：
             *   有选中  blur(8px) 遮罩 → 单帧最长 100.1ms、丢 7 帧
             *   有选中  纯色遮罩        → 单帧最长  33.4ms、丢 3 帧（降 67%）
             *   无选中  两者都是 33~45ms，说明只有"有选区"时才会踩到这条路径。
             *
             * 视觉上几乎没有损失：遮罩本来就只有 20~35% 不透明度，8px 模糊在这层
             * 黑色之下根本看不出来，去掉后只是背景稍微清晰一点。 */
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            className={cn(
              'relative flex max-h-[92vh] w-full flex-col rounded-t-2xl sm:rounded-2xl',
              glass ? 'glass-panel' : 'card-surface dialog-surface',
              width,
            )}
            /* 入场只做透明度，不带任何位移和缩放。
             *
             * 带 backdrop-filter 的元素，其模糊结果绑定在「自己占据的那块屏幕区域」上。
             * 只要元素几何在动画期间发生变化（scale / y 都算），每一帧的采样区域就不同，
             * Chromium 无法复用上一帧的模糊结果，只能逐帧重新裁剪 backdrop root、重新
             * 做一遍高斯模糊 —— 一个 640×700 的面板，每帧要重算约 45 万像素的多重采样。
             * 把 scale 压到 0.98 只是把幅度变小，逐帧重算的性质没变（实测仍有 5~6 帧
             * 超过 33ms）。
             *
             * 几何完全不动时，背景又是静止的（打开时 body 已锁滚动，遮罩也跟着静止），
             * 模糊只需要采样一次，后续帧全是纯透明度合成，成本接近于零。
             * 观感上少了"浮起"，但配合遮罩同步淡入，反而更干净利落。 */
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 0.61, 0.36, 1] }}
          >
            {/* 光斑层压在最底下，内容层统一抬到 z-10，避免高光盖住文字 */}
            {glass && <div className="glass-sheen" aria-hidden="true" />}
            {(title || description) && (
              <div className="relative z-10 flex items-start justify-between gap-3 border-b border-line/10 px-5 py-4">
                <div className="min-w-0">
                  {title && <h2 className="truncate text-base font-semibold tracking-tight">{title}</h2>}
                  {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
                </div>
                <IconButton onClick={onClose} title="关闭 (Esc)">
                  <X className="h-4 w-4" />
                </IconButton>
              </div>
            )}
            <div className={cn('relative z-10 min-h-0 flex-1 px-5 py-4', scroll && 'overflow-y-auto')}>
              {children}
            </div>
            {footer && (
              <div className="relative z-10 flex items-center justify-end gap-2.5 border-t border-line/10 px-5 py-3.5">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function ConfirmDialog({
  open, onClose, onConfirm, title = '确认删除', message, confirmLabel = '删除', danger = true,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title?: string
  message: string
  confirmLabel?: string
  danger?: boolean
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      width="max-w-sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>取消</Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm()
              onClose()
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-6 text-fg/80">{message}</p>
    </Dialog>
  )
}
