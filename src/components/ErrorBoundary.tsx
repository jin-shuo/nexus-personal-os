import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * 全局错误边界：任何渲染期异常都会在这里被接住，
 * 显示可操作的恢复界面，而不是让整站变成空白页。
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // 保留控制台信息，便于排查
    console.error('[NEXUS] 渲染异常已被 ErrorBoundary 捕获：', error, info)
  }

  /** 清除本地数据（保留 UI 偏好）后重载，回到演示数据 */
  private resetData = () => {
    try {
      localStorage.removeItem('nexus-data')
    } catch {
      /* localStorage 不可用时忽略 */
    }
    window.location.reload()
  }

  private reload = () => {
    window.location.reload()
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children

    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-4 text-fg">
        <div className="w-full max-w-md rounded-2xl border border-line/15 bg-card p-6 shadow-sm">
          <div className="mb-2 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-danger/10 text-lg text-danger">
              !
            </span>
            <h1 className="text-base font-semibold">页面加载出错</h1>
          </div>
          <p className="text-xs leading-6 text-muted">
            数据可能不完整或格式异常，导致页面无法渲染。你可以尝试清除本地数据恢复到演示状态，或刷新重试。
          </p>
          <pre className="mt-3 max-h-28 overflow-auto rounded-xl bg-fg/5 p-3 text-[11px] leading-5 text-danger/80">
            {error.message}
          </pre>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={this.resetData}
              className="focus-ring inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white transition hover:brightness-110"
            >
              恢复演示数据
            </button>
            <button
              onClick={this.reload}
              className="focus-ring inline-flex items-center gap-2 rounded-xl border border-line/20 px-4 py-2 text-sm font-medium text-fg/80 transition hover:bg-fg/5"
            >
              刷新重试
            </button>
          </div>
        </div>
      </div>
    )
  }
}
