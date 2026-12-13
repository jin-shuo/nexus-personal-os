# NEXUS — Personal Intelligence System

一个只给自己用的个人情报系统：把每天的生活记录、注意力账本、学习进度和知识笔记，
收进同一个入口。前端是纯静态的 React 应用，数据在构建时由本地脚本从各种源头同步进来，
站点本身只读，不需要后端。

> 这里是一个**代码仓库**。日记、注意力账本、书签、姓名脱敏词典、课程语料、
> 玄学命理正文（含吠陀占星逐日感情）都属于个人数据，不随仓库分发，见下方「数据与隐私」。

---

## 站点内容

五个主模块，加两个辅助页：

| 模块 | 说明 |
| --- | --- |
| 总览 Overview | 聚焦页兼管理入口：今日任务（行内编辑 / 删除 / 完成可撤销）、今日焦点、持续推进、全部任务弹窗、五空间入口 |
| AI 实验室 AILab | 用过的 AI 履历（接入方式 / 流程 / 踩坑）、Agent、Prompt、实验记录 |
| 抖音时间线 Douyin | 注意力账本：每日聚合指标、七层分布、48 格热力、当日明细、深度吸收内嵌模块 |
| 电脑用时 ScreenTime | ProcrastiTracker 的本地投影：每日活跃/半空闲、程序排行、时间投向、历史明细；只到程序名这一层，窗口标题不落盘，**仅桌面版可见** |
| 玄学知识库 Guanxingge | 相术 / 命理知识库（手相九宫、面相识人、星盘、紫微、吠陀占星）与课程笔记 |
| 藏书阁 BookCollection | 书架、阅读状态、分类与读书笔记 |
| 每日归档 Archive | Obsidian 日记的只读投影，**仅桌面版可见**（网页版不加载，避免日记上公网） |
| 工具箱 Tools | 真实可用的本地文本工具（字数统计 / 清洗 / JSON / Base64，结果可复制下载）+ 可增删改的常用站点 |
| 设置 Settings | 数据导入导出、备份回滚、目录设置、主题 |

## 两种形态

同一份代码，两种跑法：

- **网页版**（`vite build` + 静态托管）：只读展示，数据在构建时由本地脚本同步进 bundle。
- **桌面版**（Electron，`npm run desktop`）：`app://nexus` 自定义协议，独立 origin，
  localStorage 与网页版天然隔离；归档与抖音账本改为**启动时直读本地目录**，
  不再依赖重新打包，也不用把日记塞进 bundle。

```bash
npm run desktop        # 开发态起窗口
npm run dist           # 出 Windows 安装包（release/）
```

## 技术栈

- React 18 + TypeScript + Vite 5
- Tailwind CSS（自定义 `bg/fg/muted/accent/card/line/danger` 色板，走 CSS 变量 + `rgb(var(--x) / <alpha-value>)`，暗色模式挂 `.dark` 类）
- Zustand 状态管理，localStorage 持久化（带防抖写入与版本迁移）
- Recharts 图表、Framer Motion 过渡、lucide-react 图标

## 本地开始

```bash
npm install --legacy-peer-deps   # liquid-glass-react 的 peer 声明较新，需要放宽
node scripts/init-local-data.mjs # 补齐不含个人数据的占位文件
npm run dev
```

构建与部署：

```bash
node node_modules/typescript/bin/tsc --noEmit   # 类型检查
node node_modules/vite/bin/vite.js build        # 产物在 dist/
```

## 数据与隐私

站点遵循一条原则：**代码公开，数据不进仓库。**

| 数据 | 来源 | 生成方式 |
| --- | --- | --- |
| `src/data/diary/*.md` | Obsidian 每日归档目录 | `scripts/sync-archive.mjs` |
| `src/data/douyin/days.json`、`items/`、`deep.json`、`public/douyin/` | 注意力账本 `data/daily/*.json` | `scripts/sync-douyin.mjs` |
| `src/data/douyin-insights/` | 逐日视频主旨解析 | `scripts/merge-douyin-insights.mjs` |
| `src/data/bookmarks.json` | 浏览器书签文件 | `scripts/sync-bookmarks.mjs` |
| `src/data/privacy-rules.json` | 手写脱敏词典 | 复制 `privacy-rules.example.json` 自行填写 |
| `public/sanji/corpus.json` | 本地《倪师三纪》笔记库 | `scripts/build-sanji.mjs` |
| `src/data/screentime/` | ProcrastiTracker 本机数据库 | `scripts/sync-procrastitracker.mjs` |
| `src/data/gxg/pages.json` | 本地玄学资料（含个人命理、逐日感情） | 从 `pages.example.json` 起手自行填写 |

玄学知识库的正文里包含出生地、财务与逐日感情等私人推演，因此公开仓库只保留一份空占位。
`scripts/init-local-data.mjs` 会在新环境里自动按 example 补一份，保证构建通过；
本地有真实数据时不覆盖。

两个源目录都支持环境变量覆盖，默认值指向作者本机：

```bash
ARCHIVE_SRC="D:/notes/日记" DOUYIN_DAILY_SRC="D:/ledger/daily" node scripts/sync-site.mjs
```

`scripts/sync-site.mjs` 是每日同步的唯一入口：一次调度归档与账本两条链路，
共用同一份脱敏实现（`scripts/lib/privacy.mjs`）和同一份规则（`src/data/privacy-rules.json`）。

**脱敏**：日记与账本在写入前端数据前会过一遍「整句 → 姓名」的替换表，
长键优先，避免短名字吃掉长名字。真实姓名只存在于本地词典，永远不进 bundle。

**视频明细**：抖音的标题/作者/链接属于公开内容，原样保留；视频 ID 与作者 ID 不写入。
聚合指标照旧脱敏。

## 构建号守卫

部署平台的 `index.html` 没有 `Cache-Control` 头，浏览器会按 Last-Modified 做启发式缓存，
可能出现「HTML 已更新、JS 还是旧版」。构建时 `vite.config.ts` 生成一个构建号，
同时注入 bundle（`__NEXUS_BUILD_ID__`）与 HTML（`window.__NEXUS_HTML_BUILD__`），
页面启动时比对两者，不一致就自动强制重载一次。

浏览器把 HTML 与 bundle 一起缓存住时，守卫无能为力——页面里的启动自愈脚本会在 8 秒内
检测到未渲染，附加时间戳参数重载。仍不生效就手动强制刷新（Ctrl+Shift+R）。

## 目录结构

```
electron/           Electron 主进程与 preload（app:// 协议、本地目录直读、原生对话框）
build/              应用图标（scripts/make-icon.py 生成，含多尺寸 ico）
scripts/            同步与生成脚本（Node，零外部依赖）
  lib/privacy.mjs   脱敏实现，归档与账本共用
  sync-site.mjs     每日同步唯一入口
src/
  components/       UI 组件（layout / ui / dialogs / 全局搜索 / 快速创建）
  data/             静态数据与脱敏规则（个人数据不入库）
  lib/              纯逻辑：存储、备份、归档投影、账本解析、电脑用时、文本工具、Markdown 渲染
  pages/            页面（总览 / AI / 抖音 / 电脑用时 / 玄学 / 藏书阁 / 归档 / 工具箱 / 设置）
  store/            Zustand store（app / data / links / toast）
  types/            全局类型
```

## 出厂状态

首次启动是**空白骨架**：没有示例任务、目标、书，各页显示自己的空状态引导。
想看例子走设置页「恢复演示数据」（`createDemoSeed()`），它不会自动播种。

玄学知识库、工具箱、抖音时间线、每日归档不属于 seed——它们是静态内容或磁盘投影，
空装同样可见。

## 许可

MIT，见 [LICENSE](LICENSE)。

