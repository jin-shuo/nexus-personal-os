import { useEffect, useRef, type HTMLAttributes } from 'react'
import { useInView, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { cn } from '@/lib/utils'

/**
 * NumberTicker —— 数字进入视口后从 startValue 滚到 value。
 *
 * 适配自 Magic UI（MIT），改动：
 * - 动画引擎统一走 framer-motion（项目已装，不额外引入 motion 包）
 * - 去掉写死的 text-black / dark:text-white，颜色交给 className 的 NEXUS token
 * - 支持自定义 format：时长（6 小时 32 分）、百分比、s 后缀都能滚
 * - prefers-reduced-motion 下直接显示终值，不做动画
 *
 * 只做「进视口一次」，不循环；spring 停在终值后不再产生帧。
 */
interface NumberTickerProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  value: number
  /** 小数位，默认 0；传了 format 时忽略 */
  decimals?: number
  /** 延迟秒数 */
  delay?: number
  /** 自定义格式化，例如 fmtMinutes / v => `${v}%` */
  format?: (v: number) => string
  startValue?: number
}

export function NumberTicker({
  value, decimals = 0, delay = 0, format, startValue = 0, className, ...props
}: NumberTickerProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduce = useReducedMotion()
  const motionValue = useMotionValue(reduce ? value : startValue)
  const spring = useSpring(motionValue, { damping: 60, stiffness: 100, mass: 0.6 })
  const inView = useInView(ref, { once: true, margin: '0px' })

  const fmtRef = useRef<(v: number) => string>(() => '')
  fmtRef.current = (v: number) => {
    if (format) return format(v)
    const rounded = Number(v.toFixed(decimals))
    return new Intl.NumberFormat('zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(rounded)
  }

  useEffect(() => {
    if (reduce || !inView) return
    const timer = setTimeout(() => motionValue.set(value), delay * 1000)
    return () => clearTimeout(timer)
  }, [inView, value, delay, motionValue, reduce])

  useEffect(() => {
    return spring.on('change', (latest) => {
      if (ref.current) ref.current.textContent = fmtRef.current(latest)
    })
  }, [spring])

  return (
    <span ref={ref} className={cn('inline-block tabular-nums', className)} {...props}>
      {fmtRef.current(reduce ? value : startValue)}
    </span>
  )
}
