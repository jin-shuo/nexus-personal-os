/**
 * Aura 桌面版主进程
 *
 * 为什么不用 file:// 直接打开 dist：
 *   1) file:// 下 /assets/xxx.js 会被解析到盘根 → 白屏；
 *   2) 动态 import 的 chunk（抖音 deep.json 等）会被 CORS 拦掉；
 *   3) file:// 的 origin 是 opaque，localStorage 不持久 —— 数据每次重启就没了。
 * 所以自定义 app:// 协议，注册成 standard + secure，得到一个稳定 origin：
 *   app://nexus  →  localStorage 独立于网站（网站是 https://…workbuddy.host），
 *   两份数据天然隔离，这正是「exe 自成一派」的实现方式。
 */
const { app, BrowserWindow, protocol, net, dialog, ipcMain, shell, Menu } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const fsp = require('node:fs/promises')
const { pathToFileURL } = require('node:url')
const { buildWechatSnapshot, queryWechatMessages, DEFAULT_OUT_DIR: DEFAULT_WECHAT_DIR, DEFAULT_ANALYSIS_DIR: DEFAULT_WECHAT_ANALYSIS_DIR } =
  require(path.join(__dirname, '..', 'scripts', 'lib', 'wechat-core.cjs'))

const isDev = !app.isPackaged
/** 打包后 dist 作为 extraResources 放在 asar 外，走真实文件路径，避免 asar 读取的边界问题 */
const DIST = isDev
  ? path.join(__dirname, '..', 'dist')
  : path.join(process.resourcesPath, 'dist')

const STATE_FILE = () => path.join(app.getPath('userData'), 'window-state.json')
const CONFIG_FILE = () => path.join(app.getPath('userData'), 'config.json')

/** Obsidian 每日归档目录：按年分目录，默认指向当年；可在 userData/config.json 里用 archiveDir 覆盖 */
const DEFAULT_ARCHIVE_DIR =
  `C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/每日总结归档与记忆/Obsidian试点/日记/大学日记/${new Date().getFullYear()}`

/**
 * 抖音账本目录：由 scripts/sync-douyin.mjs 每日镜像写入。
 * 放 userData 之外、桌面工作目录下，好处是不随安装/卸载消失、自己看得见也能备份；
 * 换机器时在设置页选一次新目录即可（config.json 的 douyinDir）。
 */
const DEFAULT_DOUYIN_DIR =
  'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/nexus-data/douyin'

/**
 * 电脑用时目录：由 scripts/sync-procrastitracker.mjs 每日镜像写入（days.json）。
 * 与抖音同一套模式 —— 打包进程序的只是兜底快照，日常靠这个文件更新。
 */
const DEFAULT_SCREENTIME_DIR =
  'C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/nexus-data/screentime'

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

function writeJson(file, value) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, JSON.stringify(value, null, 2), 'utf8')
  } catch (e) {
    console.error('[nexus] 写入失败', file, e.message)
  }
}

function archiveDir() {
  return readJson(CONFIG_FILE(), {}).archiveDir || DEFAULT_ARCHIVE_DIR
}

function douyinDir() {
  return readJson(CONFIG_FILE(), {}).douyinDir || DEFAULT_DOUYIN_DIR
}

function screentimeDir() {
  return readJson(CONFIG_FILE(), {}).screentimeDir || DEFAULT_SCREENTIME_DIR
}

/* ---------------- app:// 协议 ---------------- */
// 必须在 ready 之前注册；secure 让 localStorage、crypto 等能力按安全上下文走
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true },
  },
])

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    const url = new URL(request.url)
    // app://nexus/assets/x.js → url.pathname = /assets/x.js
    let rel = decodeURIComponent(url.pathname || '/')
    if (!rel || rel === '/') rel = '/index.html'

    const full = path.normalize(path.join(DIST, rel))
    // 路径穿越防护：解析后必须仍在 dist 内
    const rootWithSep = DIST.endsWith(path.sep) ? DIST : DIST + path.sep
    if (full !== DIST && !full.startsWith(rootWithSep)) {
      return new Response('Forbidden', { status: 403 })
    }

    let target = full
    try {
      if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html')
    } catch {
      // 不存在：无扩展名当 SPA 入口兜底，带扩展名就老实 404
      if (!path.extname(rel)) target = path.join(DIST, 'index.html')
    }

    if (!fs.existsSync(target)) return new Response('Not Found', { status: 404 })

    const res = await net.fetch(pathToFileURL(target).toString())
    const type = MIME[path.extname(target).toLowerCase()] || 'application/octet-stream'
    // 用 file 的响应流重新包一层，显式给 Content-Type：
    // .js 若被当成 application/octet-stream，浏览器会拒绝执行 ESM
    return new Response(res.body, {
      status: 200,
      headers: { 'Content-Type': type, 'Cache-Control': 'no-cache' },
    })
  })
}

/* ---------------- 窗口 ---------------- */
/** @type {BrowserWindow | null} */
let mainWindow = null

function loadWindowState() {
  const saved = readJson(STATE_FILE(), {}).window || {}
  const width = Number(saved.width) > 600 ? Math.round(saved.width) : 1280
  const height = Number(saved.height) > 400 ? Math.round(saved.height) : 880
  return { width, height, x: saved.x, y: saved.y, maximized: !!saved.maximized }
}

function saveWindowState(win) {
  if (!win || win.isDestroyed()) return
  const bounds = win.getNormalBounds()
  writeJson(STATE_FILE(), {
    window: { ...bounds, maximized: win.isMaximized() },
  })
}

function createWindow() {
  const state = loadWindowState()

  mainWindow = new BrowserWindow({
    icon: isDev
      ? path.join(__dirname, '..', 'build', 'icon.ico')
      : path.join(process.resourcesPath, 'aura.ico'),
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0b0d12',
    show: false,
    autoHideMenuBar: true,
    title: 'Aura',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  })

  if (state.maximized) mainWindow.maximize()

  // 首帧画完再显示，避免白屏闪一下
  mainWindow.once('ready-to-show', () => mainWindow?.show())

  mainWindow.on('close', () => saveWindowState(mainWindow))

  // 渲染进程里的 console 打到终端，出问题时不用开 devtools
  mainWindow.webContents.on('console-message', (...args) => {
    const e = args[0]
    const msg = typeof e === 'object' && e !== null && 'message' in e ? e.message : args[2]
    const level = typeof e === 'object' && e !== null && 'level' in e ? e.level : args[1]
    if (level === 3 || level === 'error') console.error('[renderer]', msg)
  })

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, url) => {
    console.error('[nexus] 页面加载失败', code, desc, url)
  })

  mainWindow.webContents.on('render-process-gone', (_e, details) => {
    console.error('[nexus] 渲染进程退出', details.reason)
  })

  // 外链一律用系统浏览器打开，不在应用内导航走
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('app://')) {
      event.preventDefault()
      if (/^https?:/.test(url)) shell.openExternal(url)
    }
  })

  mainWindow.loadURL('app://nexus/index.html')

  // 一次性迁移：清除「恢复演示数据」遗留的示例待办并写回 localStorage。
  // 以本地电脑当前资料为准，磁盘快照也不留已删条目；标记位保证只跑一次。
  mainWindow.webContents.once('did-finish-load', () => {
    mainWindow.webContents.executeJavaScript(`(() => {
      try {
        const raw = localStorage.getItem('nexus-data');
        if (!raw) return 'none';
        const obj = JSON.parse(raw);
        const st = obj && obj.state;
        if (!st || st.demoTasksPruned) return 'already';
        const demo = new Set(['晨间散步 30 分钟', '整理九月的读书清单']);
        st.tasks = (Array.isArray(st.tasks) ? st.tasks : []).filter((t) => !demo.has(t && t.title));
        st.demoTasksPruned = true;
        localStorage.setItem('nexus-data', JSON.stringify(obj));
        return 'migrated';
      } catch (e) { return 'err:' + e.message; }
    })()`).then((r) => console.log('[nexus] demo-task migration', r)).catch(() => {})
  })

  // 自测钩子：NEXUS_SMOKE_SHOT 指向文件时，加载完截一张图就退出
  const shot = process.env.NEXUS_SMOKE_SHOT
  if (shot) {
    mainWindow.webContents.once('did-finish-load', async () => {
      await new Promise((r) => setTimeout(r, 3000))
      const js = (code) => mainWindow.webContents.executeJavaScript(code)

      // 可选：自动走一遍「设置 → 导入数据」，验证 IPC + 落盘真的通
      if (process.env.NEXUS_SMOKE_IMPORT) {
        try {
          const diag = await js(`(() => {
            return JSON.stringify([...document.querySelectorAll('button')]
              .map((e, i) => ({ i, t: (e.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 24) }))
              .filter((x) => x.t.includes('设置') || x.t.includes('导入')))
          })()`)
          console.log('[nexus] button candidates', diag)

          // 侧栏按钮是 button > span.truncate，按这个结构精确定位，避免点到别的同名文本
          const navClicked = await js(`(() => {
            const el = [...document.querySelectorAll('button')]
              .find((e) => e.querySelector('span.truncate')?.textContent?.trim() === '设置')
            if (el) { el.click(); return true }
            return false
          })()`)
          console.log('[nexus] nav 设置 clicked', navClicked)
          await new Promise((r) => setTimeout(r, 1500))
          console.log('[nexus] page after nav', await js(`(() => { const h = document.querySelector('h1'); return h ? h.textContent : '' })()`))

          const clicked = await js(`(() => { const el=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').includes('导入数据')); if(el){el.click();return true} return false })()`)
          console.log('[nexus] import clicked', clicked)
          await new Promise((r) => setTimeout(r, 2500))
          const state = await js(`(() => { const s = JSON.parse(localStorage.getItem('nexus-data')||'{}').state || {}; return JSON.stringify({ books: (s.books||[]).length, tasks: (s.tasks||[]).length, name: s.profile && s.profile.name }) })()`)
          console.log('[nexus] after import', state)
          console.log('[nexus] profile input value', await js(`document.querySelector('input')?.value || ''`))
          console.log('[nexus] toast', await js(`(() => { const m = document.body.innerText.match(/已导入[^\\n]*|导入失败[^\\n]*/); return m ? m[0] : '' })()`))
        } catch (e) {
          console.error('[nexus] smoke import 失败', e.message)
        }
      }

      try {
        // 截图前滚到数据管理区：窗口只有一屏高，不滚会把关键区域截在外面
        await js(`(() => {
          const t = [...document.querySelectorAll('h3,div')].find((e) => (e.textContent || '').trim().startsWith('数据管理'))
          if (t) t.scrollIntoView({ block: 'center' })
          return true
        })()`)
        await new Promise((r) => setTimeout(r, 500))
        const image = await mainWindow.webContents.capturePage()
        fs.writeFileSync(shot, image.toPNG())
        console.log('[nexus] smoke shot saved', shot)
        console.log('[nexus] origin', await mainWindow.webContents.executeJavaScript('location.origin'))
        console.log('[nexus] userData', app.getPath('userData'))
        console.log('[nexus] resources', isDev ? DIST : process.resourcesPath)
        // localStorage 持久化探针：先写一个值，下次启动读它，能读回来才算真的持久
        console.log('[nexus] probe before', await mainWindow.webContents.executeJavaScript('localStorage.getItem("__nexus_probe__")'))
        await mainWindow.webContents.executeJavaScript('localStorage.setItem("__nexus_probe__", new Date().toISOString())')
        console.log('[nexus] probe after', await mainWindow.webContents.executeJavaScript('localStorage.getItem("__nexus_probe__")'))
        console.log('[nexus] localStorage keys', await mainWindow.webContents.executeJavaScript('Object.keys(localStorage).join(",")'))
        console.log('[nexus] body head', await mainWindow.webContents.executeJavaScript('document.body.innerText.slice(0,120)'))
        console.log('[nexus] archive', await mainWindow.webContents.executeJavaScript(
          'JSON.stringify({ ok: window.nexusDesktop?.archiveBundle?.ok, count: window.nexusDesktop?.archiveBundle?.count, latest: window.nexusDesktop?.archiveBundle?.latest })',
        ))
      } catch (e) {
        console.error('[nexus] smoke 失败', e.message)
      }
      app.quit()
    })
  }

  return mainWindow
}

/* ---------------- IPC ---------------- */
/** 读归档目录，返回每天一份 md 原文；同步与异步两个入口共用
 *  日记按册分文件夹时自动取最新日期最大的一册（大学日记 / 高中日记 / 以后新增的分册），
 *  不把旧册散记混进来。若目录本身直接放着日期 md（旧配置），仍照旧读根目录。 */
function readArchive() {
  const dir = archiveDir()
  try {
    if (!fs.existsSync(dir)) return { ok: false, error: `归档目录不存在：${dir}` }
    const isDate = (f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)
    let scanDir = dir
    let bestLatest = ''
    if (!fs.readdirSync(dir).some(isDate)) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue
        let names
        try {
          names = fs.readdirSync(path.join(dir, entry.name)).filter(isDate).sort()
        } catch {
          continue
        }
        const latest = names.at(-1)?.slice(0, 10) || ''
        if (latest > bestLatest) {
          bestLatest = latest
          scanDir = path.join(dir, entry.name)
        }
      }
    }
    const names = fs.readdirSync(scanDir).filter(isDate).sort()
    const items = names.map((name) => ({
      date: name.slice(0, 10),
      md: fs.readFileSync(path.join(scanDir, name), 'utf8'),
    }))
    return { ok: true, dir: scanDir, items, count: items.length, latest: items.at(-1)?.date || '' }
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

/**
 * 抖音账本：days.json（每日汇总）+ deep.json（深度吸收索引）体积小，启动时一次读完；
 * 按天的视频明细 items/<date>.json 体积大，等页面展开那天再单独取。
 * 目录里没有文件时返回 ok:false，前端自动回落到打包时内联的快照。
 */
function readDouyinMeta() {
  const dir = douyinDir()
  try {
    const daysFile = path.join(dir, 'days.json')
    if (!fs.existsSync(daysFile)) {
      return { ok: false, dir, error: `账本目录缺少 days.json：${dir}` }
    }
    const days = JSON.parse(fs.readFileSync(daysFile, 'utf8'))
    if (!Array.isArray(days)) return { ok: false, dir, error: 'days.json 不是数组' }
    let deep = []
    const deepFile = path.join(dir, 'deep.json')
    if (fs.existsSync(deepFile)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(deepFile, 'utf8'))
        if (Array.isArray(parsed)) deep = parsed
      } catch (e) {
        console.error('[nexus] deep.json 解析失败', e.message)
      }
    }
    const dates = days.map((d) => d && d.date).filter(Boolean).sort()
    return { ok: true, dir, days, deep, count: days.length, latest: dates.at(-1) || '' }
  } catch (e) {
    return { ok: false, dir, error: e.message }
  }
}

/**
 * 电脑用时：单一 days.json，一天约 1KB，启动时一次读完即可。
 * 目录或文件缺失时返回 ok:false，前端自动回落到打包时内联的快照。
 */
function readScreentime() {
  const dir = screentimeDir()
  try {
    const file = path.join(dir, 'days.json')
    if (!fs.existsSync(file)) {
      return { ok: false, dir, days: [], error: `电脑用时目录缺少 days.json：${dir}` }
    }
    const days = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(days)) return { ok: false, dir, days: [], error: 'days.json 不是数组' }
    const dates = days.map((d) => d && d.date).filter(Boolean).sort()
    return { ok: true, dir, days, count: days.length, latest: dates.at(-1) || '' }
  } catch (e) {
    return { ok: false, dir, days: [], error: e.message }
  }
}

/** 浏览器窗口标题明细（网页级）：同目录 titles.json，只在本机读，不进打包快照 */
function readScreentimeTitles() {
  const dir = screentimeDir()
  try {
    const file = path.join(dir, 'titles.json')
    if (!fs.existsSync(file)) {
      return { ok: false, dir, days: [], error: `还没有 titles.json：跑一次 node scripts/sync-procrastitracker.mjs 生成` }
    }
    const days = JSON.parse(fs.readFileSync(file, 'utf8'))
    if (!Array.isArray(days)) return { ok: false, dir, days: [], error: 'titles.json 不是数组' }
    const dates = days.map((d) => d && d.date).filter(Boolean).sort()
    return { ok: true, dir, days, count: days.length, latest: dates.at(-1) || '' }
  } catch (e) {
    return { ok: false, dir, days: [], error: e.message }
  }
}

function readDouyinItems(date) {
  const dir = douyinDir()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date ?? ''))) {
    return { ok: false, error: '日期格式不对' }
  }
  const file = path.join(dir, 'items', `${date}.json`)
  try {
    if (!fs.existsSync(file)) return { ok: false, error: `未收录 ${date} 的明细` }
    const items = JSON.parse(fs.readFileSync(file, 'utf8'))
    return { ok: true, items: Array.isArray(items) ? items : [] }
  } catch (e) {
    return { ok: false, error: e.message }
  }
}

/**
 * 微信分析：读每日自动化已经导出的聊天记录与摘要，压成只含统计的快照。
 * 消息原文不进页面、不进 localStorage。
 */
function readWechatMeta() {
  try {
    return buildWechatSnapshot({
      outDir: readJson(CONFIG_FILE(), {}).wechatDir || DEFAULT_WECHAT_DIR,
      analysisDir: DEFAULT_WECHAT_ANALYSIS_DIR,
    })
  } catch (e) {
    return { ok: false, error: e.message, recent: { rooms: [], hours: Array(24).fill(0), types: [], days: [] }, digests: [], longTerm: null }
  }
}

function setupIpc() {
  // 导出：走系统「另存为」，比浏览器下载更适合桌面
  ipcMain.handle('nexus:backup:save', async (event, payload) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: '保存 Aura 备份',
      defaultPath: payload?.defaultName || 'nexus-backup.json',
      filters: [{ name: 'JSON 备份', extensions: ['json'] }],
    })
    if (canceled || !filePath) return { ok: false, canceled: true }
    try {
      await fsp.writeFile(filePath, String(payload?.text ?? ''), 'utf8')
      return { ok: true, path: filePath }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  })

  ipcMain.handle('nexus:backup:open', async (event) => {
    // 自测通道：NEXUS_SMOKE_IMPORT 指向文件时直接读，不弹对话框。
    // 只在显式设了自测变量时生效，正常使用永远走系统对话框。
    if (process.env.NEXUS_SMOKE_IMPORT) {
      try {
        const text = await fsp.readFile(process.env.NEXUS_SMOKE_IMPORT, 'utf8')
        return { ok: true, path: process.env.NEXUS_SMOKE_IMPORT, text, size: Buffer.byteLength(text, 'utf8') }
      } catch (e) {
        return { ok: false, error: e.message }
      }
    }

    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '选择 Aura 备份文件',
      properties: ['openFile'],
      filters: [{ name: 'JSON 备份', extensions: ['json'] }],
    })
    if (canceled || !filePaths?.length) return { ok: false, canceled: true }
    try {
      const text = await fsp.readFile(filePaths[0], 'utf8')
      return { ok: true, path: filePaths[0], text, size: Buffer.byteLength(text, 'utf8') }
    } catch (e) {
      return { ok: false, error: e.message }
    }
  })

  // 归档：直接读 Obsidian 目录，原文返回（本地私密环境，不做脱敏改写）
  ipcMain.handle('nexus:archive:sync', () => readArchive())

  // 同步版本：preload 在页面脚本之前取一次，供 lib/archive.ts 的模块级常量使用
  ipcMain.on('nexus:archive:sync-sync', (event) => {
    event.returnValue = readArchive()
  })

  ipcMain.handle('nexus:archive:pick-dir', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '选择 Obsidian 日记目录',
      properties: ['openDirectory'],
      defaultPath: archiveDir(),
    })
    if (canceled || !filePaths?.length) return { ok: false, canceled: true }
    const cfg = readJson(CONFIG_FILE(), {})
    writeJson(CONFIG_FILE(), { ...cfg, archiveDir: filePaths[0] })
    return { ok: true, dir: filePaths[0] }
  })

  ipcMain.handle('nexus:archive:dir', () => ({ dir: archiveDir() }))

  // 抖音账本：启动预取一份汇总（同步，preload 在页面脚本前调用），明细按天异步取
  ipcMain.handle('nexus:douyin:meta', () => readDouyinMeta())
  ipcMain.on('nexus:douyin:meta-sync', (event) => {
    event.returnValue = readDouyinMeta()
  })
  ipcMain.handle('nexus:douyin:items', (_event, date) => readDouyinItems(date))
  ipcMain.handle('nexus:douyin:dir', () => ({ dir: douyinDir() }))

  // 电脑用时：同样启动预取，单文件无需按天取
  ipcMain.handle('nexus:screentime:meta', () => readScreentime())
  ipcMain.on('nexus:screentime:meta-sync', (event) => {
    event.returnValue = readScreentime()
  })
  ipcMain.handle('nexus:screentime:dir', () => ({ dir: screentimeDir() }))
  // 浏览器窗口标题明细：体积可能不小，页面展开浏览器行时才按需来取
  ipcMain.handle('nexus:screentime:titles', () => readScreentimeTitles())

  // 微信分析：启动预取一份统计快照，页面可按需重新读取
  ipcMain.handle('nexus:wechat:meta', () => readWechatMeta())
  ipcMain.on('nexus:wechat:meta-sync', (event) => {
    event.returnValue = readWechatMeta()
  })
  ipcMain.handle('nexus:wechat:dir', () => ({ dir: readJson(CONFIG_FILE(), {}).wechatDir || DEFAULT_WECHAT_DIR }))
  // 原文按需查询：只读本机原始记录，只把结果返回给当前页面，不落盘
  ipcMain.handle('nexus:wechat:messages', (_event, query) => {
    try {
      return queryWechatMessages({
        ...(query && typeof query === 'object' ? query : {}),
        outDir: readJson(CONFIG_FILE(), {}).wechatDir || DEFAULT_WECHAT_DIR,
        analysisDir: DEFAULT_WECHAT_ANALYSIS_DIR,
      })
    } catch (e) {
      return { ok: false, error: e.message, total: 0, messages: [], hasMore: false }
    }
  })

  ipcMain.handle('nexus:douyin:pick-dir', async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender) || mainWindow
    const { canceled, filePaths } = await dialog.showOpenDialog(win, {
      title: '选择抖音账本目录（含 days.json）',
      properties: ['openDirectory'],
      defaultPath: douyinDir(),
    })
    if (canceled || !filePaths?.length) return { ok: false, canceled: true }
    const cfg = readJson(CONFIG_FILE(), {})
    writeJson(CONFIG_FILE(), { ...cfg, douyinDir: filePaths[0] })
    return { ok: true, dir: filePaths[0], meta: readDouyinMeta() }
  })

  // 应用信息
  ipcMain.handle('nexus:app:info', () => ({
    version: app.getVersion(),
    userData: app.getPath('userData'),
    archiveDir: archiveDir(),
    douyinDir: douyinDir(),
    screentimeDir: screentimeDir(),
    wechatDir: readJson(CONFIG_FILE(), {}).wechatDir || DEFAULT_WECHAT_DIR,
    dist: DIST,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  }))

  ipcMain.handle('nexus:app:open-user-data', async () => {
    await shell.openPath(app.getPath('userData'))
  })
}

/* ---------------- 启动 ---------------- */
if (!app.requestSingleInstanceLock()) {
  // 第二个实例直接退出，避免两个窗口抢同一份 localStorage
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(() => {
    // 显示名改为 Aura 后，显式锁住 userData，避免 productName 变化导致旧 localStorage / 配置失联
    app.setPath('userData', path.join(app.getPath('appData'), 'nexus-personal-intelligence-system'))
    app.setAppUserModelId('com.jinshuo.nexus')
    Menu.setApplicationMenu(null)
    registerAppProtocol()
    setupIpc()
    createWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
