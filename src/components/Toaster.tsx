import { createPortal } from 'react-dom'
import { useToastStore } from '@/store/toast'

/* ---------------- Toast 渲染 ---------------- */

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts)
  return createPortal(
    <div className="pointer-events-none fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`card-surface pointer-events-auto flex w-max max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-2xl bg-card/95 px-4 py-2.5 text-sm shadow-lg ${
            t.type === 'error' ? 'text-danger' : t.type === 'info' ? 'text-fg' : 'text-fg'
          }`}
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.type === 'error' ? 'bg-danger' : 'bg-emerald-500'}`} />
          {/* 长文案（导入/导出条数）在窄屏会折行，给个 min-w-0 让文字自己换，别去挤右边的按钮 */}
          <span className="min-w-0">{t.message}</span>
          {t.action && (
            <button
              onClick={() => {
                t.action?.onClick()
                useToastStore.getState().dismiss(t.id)
              }}
              className="focus-ring ml-1 shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent/10"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>,
    document.body,
  )
}
