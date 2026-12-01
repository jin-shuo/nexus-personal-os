# NEXUS — Personal Intelligence System

一个只给自己用的个人情报系统：把每天的生活记录、注意力账本、学习进度和知识笔记，
收进同一个入口。前端是纯静态的 React 应用，数据在构建时由本地脚本从各种源头同步进来，
站点本身只读，不需要后端。

> 这里是一个**代码仓库**。日记、注意力账本、书签、姓名脱敏词典、课程语料都属于个人数据，
> 不随仓库分发，见下方「数据与隐私」。

---

## 站点内容

| 模块 | 说明 |
| --- | --- |
| 总览 Overview | 今日任务、习惯、学习时长、注意力分数的聚合视图 |
| 学习 Learning | 课程、学习记录、错题本、每日目标 |
| 自我空间 SelfSpace | 日记、心情、目标；缺的日期会从「每日归档」自动补齐 |
| 思维空间 MindSpace | 想法、概念、联系，支持标签与检索 |
| 生活空间 LifeSpace | 生活侧的目标与记录 |
| AI 工作室 AIStudio | 使用过的 AI 履历（接入方式/流程/踩坑）、Agent、Prompt、实验记录 |
| 抖音时间线 DouyinTimeline | 注意力账本：每日聚合指标、七层分布、48 格热力、当日视频明细 |
| 三纪 Sanji | 《倪师三纪》语料阅读器，带小节存档点与全文检索 |
| 观星阁 Guanxingge | 相术/命理知识库（手相九宫、面相识人、星盘、紫微） |
| 每日归档 Archive | Obsidian 日记的脱敏投影，只读 |
| 工具箱 Tools | 自制工具索引 + 浏览器书签 |
| 设置 Settings | 数据导入导出、主题、示例数据 |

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
| `src/data/douyin/days.json`、`src/data/douyin/items/`、`public/douyin/` | 注意力账本 `data/daily/*.json` | `scripts/sync-douyin.mjs` |
| `src/data/bookmarks.json` | 浏览器书签文件 | `scripts/sync-bookmarks.mjs` |
| `src/data/privacy-rules.json` | 手写脱敏词典 | 复制 `privacy-rules.example.json` 自行填写 |
| `public/sanji/corpus.json` | 本地《倪师三纪》笔记库 | `scripts/build-sanji.mjs` |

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
scripts/            同步与生成脚本（Node，零外部依赖）
  lib/privacy.mjs   脱敏实现，归档与账本共用
  sync-site.mjs     每日同步唯一入口
src/
  components/       UI 组件（layout / ui / 全局搜索 / 快速创建）
  data/             静态数据与脱敏规则（个人数据不入库）
  lib/              纯逻辑：存储、归档投影、账本解析、Markdown 渲染
  pages/            13 个页面
  store/            Zustand store（app / data / toast）
  types/            全局类型
```
