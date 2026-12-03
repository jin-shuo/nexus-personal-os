import { forwardRef } from 'react'
import type {
  ButtonHTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes,
  SelectHTMLAttributes, HTMLAttributes, ReactNode,
} from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'

/* ---------------- Button ---------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
type ButtonSize = 'sm' | 'md' | 'icon'

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-white shadow-sm hover:brightness-110 active:brightness-95',
  secondary: 'border border-line/15 bg-card/80 text-fg hover:bg-card shadow-sm',
  ghost: 'text-muted hover:bg-fg/5 hover:text-fg',
  danger: 'bg-danger/10 text-danger hover:bg-danger/15',
}

const buttonSizes: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-10 px-4 text-sm gap-2',
  icon: 'h-9 w-9',
}

export function Button({
  className, variant = 'primary', size = 'md', ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      className={cn(
        'focus-ring inline-flex shrink-0 select-none items-center justify-center rounded-xl font-medium transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40',
        buttonVariants[variant],
        buttonSizes[size],
        className,
      )}
      {...props}
    />
  )
}

/* ---------------- Card ---------------- */

export function Card({
  className, hover, children, ...props
}: HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div
      className={cn(
        'card-surface',
        hover && 'cursor-pointer transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-lg',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('flex items-start justify-between gap-3 px-5 pt-4', className)} {...props}>
      {children}
    </div>
  )
}

export function CardTitle({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('text-sm font-semibold tracking-tight', className)} {...props}>
      {children}
    </div>
  )
}

export function CardBody({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('px-5 pb-4 pt-3', className)} {...props}>
      {children}
    </div>
  )
}

/* ---------------- Input / Textarea / Select ---------------- */

const fieldBase =
  'focus-ring w-full rounded-xl border border-line/15 bg-card/60 px-3.5 py-2.5 text-sm text-fg transition-colors placeholder:text-muted/70 focus:border-accent/60 disabled:opacity-50'

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, className)} {...props} />
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, ...props }, ref) {
    return <textarea ref={ref} className={cn(fieldBase, 'min-h-[100px] resize-y leading-6', className)} {...props} />
  },
)

export function Select({
  className, children, wrapperClassName, ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { wrapperClassName?: string }) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select className={cn(fieldBase, 'appearance-none pr-9', className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
    </div>
  )
}

export function Label({ className, children, ...props }: HTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('mb-1.5 block text-xs font-medium text-muted', className)} {...props}>
      {children}
    </label>
  )
}

/* ---------------- Badge ---------------- */

export function Badge({
  className, children, ...props
}: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4',
        'bg-fg/5 text-muted',
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}

export function DotBadge({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
      <span className={cn('h-1.5 w-1.5 rounded-full', dot)} />
      {label}
    </span>
  )
}

/* ---------------- Progress ---------------- */

export function Progress({
  value, className, barClassName,
}: { value: number; className?: string; barClassName?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-fg/10', className)}>
      {/* 用 scaleX 代替 width 动画：width 每帧都触发布局（reflow），
          scaleX 只在合成器上变换。代价是右侧圆角会被压扁，
          所以填充条圆角从 rounded-full 降到 3px，形变在视觉上不可辨。 */}
      <div
        className={cn('h-full w-full origin-left rounded-[3px] bg-accent transition-transform duration-500 ease-out', barClassName)}
        style={{ transform: `scaleX(${v / 100})` }}
      />
    </div>
  )
}

/* ---------------- Tabs ---------------- */

export interface TabItem<T extends string> {
  key: T
  label: string
  count?: number
}

export function Tabs<T extends string>({
  tabs, value, onChange, className,
}: {
  tabs: TabItem<T>[]
  value: T
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={cn('inline-flex flex-wrap gap-1 rounded-xl bg-fg/5 p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            'focus-ring rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-150',
            value === t.key
              ? 'bg-card text-fg shadow-sm'
              : 'text-muted hover:text-fg',
          )}
        >
          {t.label}
          {typeof t.count === 'number' && (
            <span className="ml-1 opacity-60">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  )
}

/* ---------------- Empty ---------------- */

export function Empty({
  icon, title, description, action, className,
}: {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}>
      {icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-fg/5 text-muted">
          {icon}
        </div>
      )}
      <div className="text-sm font-medium text-fg/80">{title}</div>
      {description && <div className="mt-1.5 max-w-xs text-xs leading-5 text-muted">{description}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/* ---------------- 页头 ---------------- */

export function PageHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {action}
    </div>
  )
}

/* ---------------- 图标按钮 ---------------- */

export function IconButton({
  className, children, title, ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      title={title}
      className={cn(
        'focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-[color,background-color,transform] duration-150 hover:bg-fg/10 hover:text-fg active:scale-95',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
