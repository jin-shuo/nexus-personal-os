#!/usr/bin/env node
/**
 * 免安装更新：把最新的界面产物与主进程推进「已安装」的 NEXUS 目录。
 *
 * 为什么需要它：electron-builder 打一次安装包要几分钟、产物 112MB，
 * 但绝大多数改动只落在两处 —— dist（界面，13MB）和 app.asar（主进程，24KB）。
 * 直接覆盖这两样，效果等同于覆盖安装，且完全不碰 userData，数据零风险。
 *
 *   node scripts/push-update.mjs                    # 默认推到 D:/NEXUS
 *   node scripts/push-update.mjs --target E:/NEXUS  # 指定别的安装目录
 *   node scripts/push-update.mjs --rollback         # 回滚到上次推送前
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const argOf = (name, dflt) => {
  const i = argv.indexOf(name)
  return i >= 0 && argv[i + 1] ? argv[i + 1] : dflt
}

const TARGET = path.resolve(argOf('--target', 'D:/NEXUS'))
const RES = path.join(TARGET, 'resources')
const DEST = path.join(RES, 'dist')
const DEST_ASAR = path.join(RES, 'app.asar')
const BAK = path.join(RES, 'dist.bak')
const BAK_ASAR = path.join(RES, 'app.asar.bak')
const SRC = path.join(ROOT, 'dist')
const rollback = argv.includes('--rollback')

const log = (m) => console.log(m)
const die = (m) => {
  console.error(`\n[x] ${m}\n`)
  process.exit(1)
}

/* ---------- 前置检查 ---------- */
if (!fs.existsSync(path.join(TARGET, 'NEXUS.exe'))) {
  die(`目标不是 NEXUS 安装目录：${TARGET}\n    用 --target 指定，例如 --target "C:/Program Files/NEXUS"`)
}

/**
 * 判断「这个目录的程序」是否在跑，而不是全机同名进程 —— 装了多份时才能分清。
 * 注意：Windows 允许重命名正在运行的 exe，所以不能靠 rename 探测，
 * 必须问系统要进程路径再比对。
 */
const exe = path.join(TARGET, 'NEXUS.exe')
const samePath = (a) => path.resolve(a).toLowerCase() === path.resolve(exe).toLowerCase()
let busy = false
try {
  const out = execFileSync(
    'powershell',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      "(Get-Process NEXUS -ErrorAction SilentlyContinue).Path",
    ],
    { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'ignore'] },
  )
  busy = out
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .some(samePath)
} catch {
  /* 查不到进程列表（极罕见）就放行，写入失败会再兜底报错 */
}
if (busy) {
  die(
    `${TARGET} 里的 NEXUS 正在运行。\n    请先完全退出（关窗口后确认任务栏/托盘没有残留），再执行本脚本。`,
  )
}

/* ---------- 回滚 ---------- */
if (rollback) {
  if (!fs.existsSync(BAK)) die('没有可回滚的备份（resources/dist.bak 不存在）')
  fs.rmSync(DEST, { recursive: true, force: true })
  fs.cpSync(BAK, DEST, { recursive: true })
  log(`[ok] 界面已回滚到 ${BAK}`)
  if (fs.existsSync(BAK_ASAR)) {
    fs.copyFileSync(BAK_ASAR, DEST_ASAR)
    log('[ok] 主进程 asar 已一并回滚')
  }
  log('\n重开 NEXUS 生效。')
  process.exit(0)
}

/* ---------- 校验构建产物 ---------- */
if (!fs.existsSync(path.join(SRC, 'index.html'))) {
  die('项目里没有 dist，先跑：node node_modules/vite/bin/vite.js build')
}
const assetDir = path.join(SRC, 'assets')
if (!fs.existsSync(assetDir) || fs.readdirSync(assetDir).length === 0) {
  die('dist/assets 是空的，构建可能失败了')
}

/* ---------- 备份旧版 ---------- */
for (const p of [BAK, BAK_ASAR]) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true })
}
if (fs.existsSync(DEST)) {
  fs.cpSync(DEST, BAK, { recursive: true })
  log(`[1/4] 旧界面已备份 → ${BAK}`)
} else {
  log('[1/4] 目标目录里没有旧 dist，跳过备份')
}
if (fs.existsSync(DEST_ASAR)) fs.copyFileSync(DEST_ASAR, BAK_ASAR)

/* ---------- 换界面 ---------- */
fs.rmSync(DEST, { recursive: true, force: true })
fs.cpSync(SRC, DEST, { recursive: true })
const count = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).reduce(
    (n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1),
    0,
  )
log(`[2/4] 界面已更新：${count(DEST)} 个文件`)

/* ---------- 换主进程 ---------- */
const { createPackage } = await import('@electron/asar')
const staging = fs.mkdtempSync(path.join(os.tmpdir(), 'nexus-asar-'))
fs.cpSync(path.join(ROOT, 'electron'), path.join(staging, 'electron'), { recursive: true })
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
fs.writeFileSync(
  path.join(staging, 'package.json'),
  JSON.stringify(
    { name: pkg.name, version: pkg.version, description: pkg.description, main: pkg.main, author: pkg.author },
    null,
    2,
  ),
)
const tmpAsar = path.join(staging, 'app.asar')
await createPackage(staging, tmpAsar)
fs.copyFileSync(tmpAsar, DEST_ASAR)
log(`[3/4] 主进程已更新：${(fs.statSync(DEST_ASAR).size / 1024).toFixed(0)} KB`)

/* ---------- 校验 ---------- */
const html = fs.readFileSync(path.join(DEST, 'index.html'), 'utf8')
const refs = [...html.matchAll(/assets\/([\w.-]+\.js)/g)].map((m) => m[1])
const missing = refs.filter((f) => !fs.existsSync(path.join(DEST, 'assets', f)))
if (!refs.length) die('新 index.html 里找不到脚本引用，产物异常')
if (missing.length) die(`新产物不完整，缺：${missing.join(', ')}`)
log(`[4/4] 校验通过：入口脚本 ${refs.join(', ')}`)

fs.rmSync(staging, { recursive: true, force: true })
log(`\n[ok] ${TARGET} 已是新版。重开 NEXUS 即可，不需要安装包，数据不受影响。`)
log(`     回滚：node scripts/push-update.mjs --rollback`)
