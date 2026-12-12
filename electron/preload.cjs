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
  /** 备份：系统「另存为」/「打开」对话框 */
  saveBackup: (text, defaultName) => ipcRenderer.invoke('nexus:backup:save', { text, defaultName }),
  openBackup: () => ipcRenderer.invoke('nexus:backup:open'),
  appInfo: () => ipcRenderer.invoke('nexus:app:info'),
  openUserData: () => ipcRenderer.invoke('nexus:app:open-user-data'),
})
