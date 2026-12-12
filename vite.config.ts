import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

/**
 * 构建号：每次 build 生成一个唯一值。
 * 同时注入 bundle（__NEXUS_BUILD_ID__）与 index.html（window.__NEXUS_HTML_BUILD__），
 * 页面启动时比对两者：HTML 是新版但 bundle 仍是浏览器缓存的旧版时，自动强制重载一次。
 *
 * 背景：部署平台的 index.html 没有 Cache-Control 头，浏览器会按 Last-Modified
 * 做启发式缓存，导致「HTML 已更新、JS 仍跑旧版」，页面功能与线上不一致
 * （曾出现：抖音视频明细按钮存在但明细加载不出来）。
 */
const buildId = Date.now().toString(36)

export default defineConfig({
  // 相对路径：桌面版通过 app://nexus/index.html 加载，绝对路径 /assets 会被解析到盘根。
  // 网站部署在域名根路径，相对路径同样能正确解析，两边共用一份产物。
  base: './',
  plugins: [
    react(),
    {
      name: 'nexus-build-stamp',
      transformIndexHtml(html) {
        return html.replace(/__NEXUS_BUILD_ID__/g, buildId)
      },
    },
  ],
  define: {
    __NEXUS_BUILD_ID__: JSON.stringify(buildId),
  },
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  build: {
    // 降低构建目标：默认 target 为 'modules'（ES2020），会把可选链 ?.、空值合并 ??
    // 等较新语法原样输出。部分桌面浏览器（旧版内核、双核浏览器的兼容模式）遇到
    // 这些语法会直接抛 SyntaxError，整个 bundle 不执行 → 页面永久白屏。
    // 降到 ES2017 由 esbuild 统一转译，兼容面更广。
    target: 'es2017',
  },
  server: { host: true, port: 5173 },
})
