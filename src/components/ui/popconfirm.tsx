import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './primitives'
import { cn } from '@/lib/utils'

/**
 * 气泡确认：点一下触发元素，就地弹出「取消 / 删除」。
 *
 * 与居中的 ConfirmDialog 分工：
 *   · 删单条记录（任务、书目、Prompt、一次实验）用这个 —— 光标不用离开按钮，
 *     视线不用重新定位，高频操作下比「背景变暗 + 强制二选一」轻得多；
 *   · 清空 / 恢复演示数据这类全局且不可逆的操作用 ConfirmDialog，
 *     那种场合需要的正是阻断感。
 *
 * 定位：打开瞬间量一次锚点矩形，优先向上弹，上方高度不够就翻到下方。
 * 滚动与窗口尺寸变化时直接关闭而不是跟随重算 —— 气泡贴在行尾按钮上，
 * 位置一变就容易和光标脱节，重算还会逐帧触发布局。
 */
const PANEL_WIDTH = 236
const GAP = 10
const EST_PANEL_HEIGHT = 112

export function Popconfirm({
  message, onConfirm, children, confirmLabel = '删除', cancelLabel = '取消', danger = true, className,
}: {
  message: ReactNode
  onConfirm: () => void
  children: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null)
  const anchorRef = useRef<HTMLSpanElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (!open) {
      setPos(null)
      return
    }
    const el = anchorRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const height = panelRef.current?.offsetHeight || EST_PANEL_HEIGHT
    const up = r.top >= height + GAP + 8
    // 居中会顶到屏幕边缘时，改为与按钮左边缘对齐：
    // 贴着屏幕边弹不如顺着按钮长出来，归属关系更清楚。
    const centered = r.left + r.width / 2 - PANEL_WIDTH / 2
    const outOfBounds = centered < 8 || centered + PANEL_WIDTH > window.innerWidth - 8
    const raw = outOfBounds ? r.left : centered
    const left = Math.min(Math.max(8, raw), Math.max(8, window.innerWidth - PANEL_WIDTH - 8))
    setPos({ top: up ? r.top - GAP : r.bottom + GAP, left, up })
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return
      setOpen(false)
    }
    const close = () => setOpen(false)
    window.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  return (
    <>
      <span
        ref={anchorRef}
        className={cn('inline-flex align-middle', className)}
        onClick={(e) => {
          // 列表行本身可能绑了「打开详情」，气泡的开关不能顺带点开它
          e.stopPropagation()
          setOpen((v) => !v)
        }}
      >
        {children}
      </span>
      {open && pos &&
        createPortal(
          <div
            style={{
              top: pos.top,
              left: pos.left,
              width: PANEL_WIDTH,
              transform: pos.up ? 'translateY(-100%)' : undefined,
            }}
            className="fixed z-[60]"
          >
            <div
              ref={panelRef}
              role="dialog"
              aria-label="确认删除"
              className="popconfirm-in rounded-xl border border-line/15 bg-card p-3 text-left shadow-xl"
            >
              <p className="text-xs leading-5 text-fg/85">{message}</p>
              <div className="mt-3 flex justify-end gap-1.5">
                <Button size="sm" variant="secondary" onClick={() => setOpen(false)}>
                  {cancelLabel}
                </Button>
                <Button
                  size="sm"
                  variant={danger ? 'danger' : 'primary'}
                  onClick={() => {
                    setOpen(false)
                    onConfirm()
                  }}
                >
                  {confirmLabel}
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
