/**
 * 每日归档 → NEXUS 网站
 *
 * 把 Obsidian 日记目录里的 YYYY-MM-DD.md 同步到前端 src/data/diary/，
 * 由 Vite 打包进 bundle，网站「每日归档」页直接读这些文件。
 * 这样网站只读、不碰 localStorage，用户自己记录的数据不会被覆盖。
 *
 * 脱敏规则与前端共用 src/data/privacy-rules.json（单一来源，不会漂移），
 * 实现收敛到 scripts/lib/privacy.mjs，供归档与抖音同步共同调用。
 *
 * 用法：node scripts/sync-archive.mjs
 * 也可作为模块：import { syncArchive } from './sync-archive.mjs'
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { loadPrivacyRules, makeScrubber } from './lib/privacy.mjs'

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
/** 日记按年分目录（大学日记/2027/YYYY-MM-DD.md），默认指向当年目录，跨年自动切换 */
export const ARCHIVE_SRC = process.env.ARCHIVE_SRC ||
  `C:/Users/Administrator/Desktop/AI工作台/WorkBuddy工作台/每日总结归档与记忆/Obsidian试点/日记/大学日记/${new Date().getFullYear()}`

const isDateFile = (f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)

/** 日记按册分目录时自动挑最新日期最大的一册；目录本身直接放日期 md（旧配置）则照旧读根目录 */
export function resolveDiaryDir(src) {
  try {
    if (fs.readdirSync(src).some(isDateFile)) return src
    let best = src
    let bestLatest = ''
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      let names
      try {
        names = fs.readdirSync(path.join(src, entry.name)).filter(isDateFile).sort()
      } catch {
        continue
      }
      const latest = names.at(-1)?.slice(0, 10) || ''
      if (latest > bestLatest) {
        bestLatest = latest
        best = path.join(src, entry.name)
      }
    }
    return best
  } catch {
    return src
  }
}

export function syncArchive({
  root = ROOT,
  src = ARCHIVE_SRC,
  dst = path.join(root, 'src', 'data', 'diary'),
  scrubber = makeScrubber(loadPrivacyRules(root)),
} = {}) {
  const stats = { files: 0, added: 0, updated: 0, scrubbed: 0, totalChars: 0, latest: '', skipped: false, changed: false }

  if (!fs.existsSync(src)) {
    console.warn(`归档源目录不存在，跳过：${src}`)
    stats.skipped = true
    return stats
  }

  fs.mkdirSync(dst, { recursive: true })

  const diaryDir = resolveDiaryDir(src)
  const files = fs.readdirSync(diaryDir)
    .filter(isDateFile)
    .sort()

  for (const name of files) {
    const raw = fs.readFileSync(path.join(diaryDir, name), 'utf8')
    const out = scrubber(raw)
    const target = path.join(dst, name)

    if (out !== raw) stats.scrubbed++
    stats.totalChars += out.length

    if (fs.existsSync(target)) {
      if (fs.readFileSync(target, 'utf8') !== out) {
        fs.writeFileSync(target, out, 'utf8')
        stats.updated++
      }
    } else {
      fs.writeFileSync(target, out, 'utf8')
      stats.added++
    }
  }

  // 不删除目标里的旧文件：归档只增不删，历史记录不该因为源目录整理而消失。
  stats.files = files.length
  stats.latest = files.length ? files[files.length - 1].replace('.md', '') : ''
  stats.changed = !!(stats.added || stats.updated)
  return stats
}

function report(s) {
  if (s.skipped) return
  console.log(`归档同步完成：源 ${s.files} 篇，新增 ${s.added}，更新 ${s.updated}，脱敏 ${s.scrubbed}，共 ${s.totalChars} 字`)
  if (s.latest) console.log(`  最新 ${s.latest}`)
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  report(syncArchive())
}
