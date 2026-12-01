import type { PersistStorage, StorageValue } from 'zustand/middleware'

const DEBOUNCE_MS = 350

/**
 * 延迟落盘的 localStorage 适配器。
 *
 * 为什么需要它：zustand 默认的 `createJSONStorage` 会在**每次 set() 时**先
 * `JSON.stringify(整个 state)` 再同步写盘。NEXUS 的数据是 130+ 人生事件、
 * 数十篇日记与思想的量级（序列化后上百 KB），于是：
 *   · 每敲一个字 → 一次全量序列化 + 同步 IO
 *   · 拖动进度条滑块 → 每个 pointermove 都来一遍
 * 主线程被同步 IO 占住，表现就是「点什么都不跟手」。
 *
 * 这里把「序列化 + 写盘」一起推迟（而不是只推迟写盘 —— 只推迟写盘省不掉
 * stringify 的成本），并在页面隐藏/关闭时立即 flush，保证不丢数据。
 *
 * 注意：不要改成 `createJSONStorage` + 节流，那样序列化仍在 set() 时发生。
 */
export function createDebouncedStorage<S>(): PersistStorage<S> {
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: { name: string; value: StorageValue<S> } | null = null

  const flush = () => {
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (!pending) return
    const { name, value } = pending
    pending = null
    try {
      localStorage.setItem(name, JSON.stringify(value))
    } catch (err) {
      // 配额溢出或隐私模式禁写：不能因为落盘失败而让 set() 抛错，
      // 否则一次编辑就会把整个应用打崩（内存里的数据仍然有效）。
      console.warn('[nexus] 本地数据写入失败：', err)
    }
  }

  if (typeof window !== 'undefined') {
    // 关页、切后台、进 bfcache 前都必须落盘，否则最多丢失 350ms 内的编辑
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush()
    })
  }

  return {
    getItem: (name) => {
      const raw = localStorage.getItem(name)
      if (!raw) return null
      try {
        return JSON.parse(raw) as StorageValue<S>
      } catch {
        return null
      }
    },
    setItem: (name, value) => {
      pending = { name, value }
      if (timer) clearTimeout(timer)
      timer = setTimeout(flush, DEBOUNCE_MS)
    },
    removeItem: (name) => {
      if (pending?.name === name) pending = null
      localStorage.removeItem(name)
    },
  }
}
