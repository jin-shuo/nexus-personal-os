import { type HTMLAttributes, type MouseEvent } from 'react'
import { motion, useMotionTemplate, useMotionValue, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

/**
 * MagicCard —— 鼠标悬停时跟随指针的柔光（spotlight）。
 *
 * 适配自 Magic UI（MIT），改动：
 * - 光色用 NEXUS 的 accent token：rgb(var(--accent) / 0.10)，不写死白色
 * - 位置用 framer-motion 的 MotionValue + useMotionTemplate，鼠标移动不触发
 *   React setState，也不重排；只在卡片自身 hover 时叠加一层 pointer-events-none 的光斑
 * - 不循环、不常驻动画；移开鼠标后光斑淡出即停
 * - prefers-reduced-motion 下关闭光斑
 *
 * 用法：外层包住 Card，给外层一个圆角（如 rounded-[var(--radius-container)]），
 * 内层 Card 用 h-full 撑满，避免 grid 里高度塌陷。
 */
export function MagicCard({
  children, className, ...props
}: HTMLAttributes<HTMLDivElement>) {
  const reduce = useReducedMotion()
  const x = useMotionValue(-240)
  const y = useMotionValue(-240)
  const background = useMotionTemplate`radial-gradient(300px circle at ${x}px ${y}px, rgb(var(--accent) / 0.10), transparent 72%)`

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    x.set(e.clientX - rect.left)
    y.set(e.clientY - rect.top)
  }

  return (
    <div className={cn('group relative', className)} onMouseMove={handleMove} {...props}>
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background }}
        />
      )}
      {children}
    </div>
  )
}
