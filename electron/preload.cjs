/**
 * 预览层（preload）
 *
 * contextIsolation + sandbox 下只通过 contextBridge 暴露一组白名单方法，
 * 页面拿不到 require / ipcRenderer 本身。
 *
 * 有一处刻意用了同步 IPC：归档 md 在页面脚本执行前就取好，
 * 这样 lib/archive.ts 里的模块级常量可以直接用本地目录的数据，
 * 不用把整个归档页改成异步加载。47 篇文件读下来是毫秒级，启动无感。
 */
const { contextBridge, ipcRenderer } = require('electron')

let archiveBundle = { ok: false, items: [] }
try {
  archiveBundle = ipcRenderer.sendSync('nexus:archive:sync-sync') || archiveBundle
} catch (e) {
  console.error('[preload] 归档预取失败', e && e.message)
}

/** 抖音账本汇总（days + deep，约 170KB）同样在页面脚本前取好，页面直接用 */
let douyinBundle = { ok: false, days: [], deep: [] }
try {
  douyinBundle = ipcRenderer.sendSync('nexus:douyin:meta-sync') || douyinBundle
} catch (e) {
  console.error('[preload] 抖音账本预取失败', e && e.message)
}

/** 电脑用时（days.json，一年约 400KB）同样预取 —— 单文件，不需要按天取 */
let screentimeBundle = { ok: false, days: [] }
try {
  screentimeBundle = ipcRenderer.sendSync('nexus:screentime:meta-sync') || screentimeBundle
} catch (e) {
  console.error('[preload] 电脑用时预取失败', e && e.message)
}

/** 微信分析：每日归档自动导出的聊天记录聚合（只含统计，不含消息原文） */
let wechatBundle = { ok: false, recent: { rooms: [], hours: Array(24).fill(0), types: [], days: [] }, digests: [], longTerm: null }
try {
  wechatBundle = ipcRenderer.sendSync('nexus:wechat:meta-sync') || wechatBundle
} catch (e) {
  console.error('[preload] 微信分析预取失败', e && e.message)
}

contextBridge.exposeInMainWorld('nexusDesktop', {
  isDesktop: true,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
  },
  /** 启动时预取的归档（只读快照） */
  archiveBundle,
  /** 重新读一次归档目录（用户点「同步归档」时） */
  syncArchive: () => ipcRenderer.invoke('nexus:archive:sync'),
  archiveDir: () => ipcRenderer.invoke('nexus:archive:dir'),
  pickArchiveDir: () => ipcRenderer.invoke('nexus:archive:pick-dir'),
  /** 启动时预取的抖音账本汇总（days + deep） */
  douyinBundle,
  /** 按天取视频明细，缺失时 reject 由页面提示 */
  douyinItems: async (date) => {
    const res = await ipcRenderer.invoke('nexus:douyin:items', date)
    if (!res || !res.ok) throw new Error(res?.error || `未收录 ${date} 的明细`)
    return res.items
  },
  douyinDir: () => ipcRenderer.invoke('nexus:douyin:dir'),
  pickDouyinDir: () => ipcRenderer.invoke('nexus:douyin:pick-dir'),
  reloadDouyin: () => ipcRenderer.invoke('nexus:douyin:meta'),
  /** 启动时预取的电脑用时 */
  screentimeBundle,
  reloadScreentime: () => ipcRenderer.invoke('nexus:screentime:meta'),
  screentimeDir: () => ipcRenderer.invoke('nexus:screentime:dir'),
  /** 浏览器窗口标题明细（网页级）：按需取，展开浏览器行时才调用 */
  screentimeTitles: () => ipcRenderer.invoke('nexus:screentime:titles'),
  /** 启动时预取的微信统计快照 */
  wechatBundle,
  reloadWechat: () => ipcRenderer.invoke('nexus:wechat:meta'),
  wechatDir: () => ipcRenderer.invoke('nexus:wechat:dir'),
  /** 按日期 / 群聊 / 人查原文（只读本机，返回给当前页面） */
  wechatMessages: (query) => ipcRenderer.invoke('nexus:wechat:messages', query),
  /** 备份：系统「另存为」/「打开」对话框 */
  saveBackup: (text, defaultName) => ipcRenderer.invoke('nexus:backup:save', { text, defaultName }),
  openBackup: () => ipcRenderer.invoke('nexus:backup:open'),
  appInfo: () => ipcRenderer.invoke('nexus:app:info'),
  openUserData: () => ipcRenderer.invoke('nexus:app:open-user-data'),
})
