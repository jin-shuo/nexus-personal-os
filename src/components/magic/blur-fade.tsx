import { useRef, type CSSProperties, type ReactNode } from 'react'
import { motion, useInView, useReducedMotion, type MotionStyle } from 'framer-motion'
import { cn } from '@/lib/utils'

/**
 * BlurFade —— 元素进入视口时做一次「模糊 + 淡入 + 轻微上移」。
 *
 * 适配自 Magic UI（MIT），改动：
 * - 用 framer-motion 的 useInView + motion.div，once 只播一次
 * - 默认 blur 6px / 位移 6px，跟 NEXUS 现有 .page-enter 的幅度对齐
 * - prefers-reduced-motion 下不位移不模糊，直接可见
 *
 * 注意：filter: blur 会触发栅格化，只适合少量区块入场，别铺在长列表每一行上。
 */
export function BlurFade({
  children,
  className,
  delay = 0,
  duration = 0.4,
  yOffset = 6,
  blur = '6px',
  once = true,
  style,
}: {
  children: ReactNode
  className?: string
  /** 透传给 motion.div，用于首页 DIY 的 order / display */
  style?: CSSProperties
  delay?: number
  duration?: number
  yOffset?: number
  blur?: string
  once?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once, margin: '0px 0px -24px 0px' })
  const reduce = useReducedMotion()

  return (
    <motion.div
      ref={ref}
      className={cn(className)}
      style={style as MotionStyle}
      initial={reduce ? false : { opacity: 0, y: yOffset, filter: `blur(${blur})` }}
      animate={inView || reduce ? { opacity: 1, y: 0, filter: 'blur(0px)' } : undefined}
      transition={{ duration, delay, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {children}
    </motion.div>
  )
}
