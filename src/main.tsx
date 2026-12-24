import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
// Astryx (meta/astryx) 官方 Matcha 主题：离线字体 + CSS 设计令牌。
// 必须在 index.css 之前引入，让 NEXUS 的液态玻璃层与 Tailwind 工具类保持更高优先级。
import '@astryxdesign/theme-matcha/fonts.css'
import '@astryxdesign/theme-matcha/theme.css'
import './index.css'

/**
 * 版本自愈：部署平台的 index.html 没有 Cache-Control 头，浏览器会启发式缓存它。
 * 若 HTML 是新版、bundle 却是缓存的旧版，页面功能会与线上不一致
 * （曾出现「按钮在但明细加载不出来」）。这里检测到不一致就强制重载一次。
 */
declare const __NEXUS_BUILD_ID__: string
;(function guardBuildVersion() {
  try {
    const htmlBuild = (window as unknown as { __NEXUS_HTML_BUILD__?: string }).__NEXUS_HTML_BUILD__
    if (!htmlBuild || htmlBuild === '__NEXUS_BUILD_ID__') return
    if (typeof __NEXUS_BUILD_ID__ === 'undefined' || __NEXUS_BUILD_ID__ === htmlBuild) return
    const KEY = '__nexus_ver_guard__'
    if (sessionStorage.getItem(KEY) === htmlBuild) return // 本次已重试过，别循环
    sessionStorage.setItem(KEY, htmlBuild)
    const u = new URL(location.href)
    u.searchParams.set('_v', Date.now().toString(36))
    location.replace(u.toString())
  } catch {
    /* 忽略：自愈失败不应阻断渲染 */
  }
})()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
)
