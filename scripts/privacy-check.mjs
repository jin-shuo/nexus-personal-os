#!/usr/bin/env node
/**
 * 推送前的隐私安检。扫描「即将提交的树」，不是工作区 ——
 * 工作区里本来就有本地真实数据（已 gitignore），扫它会全是误报。
 *
 * 用法：
 *   node scripts/privacy-check.mjs            # 扫描当前提交树（HEAD）
 *   node scripts/privacy-check.mjs --cached   # 扫描暂存区将要形成的树
 *
 * 退出码 0 = 干净；1 = 命中，禁止推送。
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/** Git Bash 的 tar 不认 C: 这种 Windows 盘符（会当成 remote host），统一转成 /c/... */
const posix = (p) => p.replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`).replace(/\\/g, '/')

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8', ...opts })

/** 绝不允许出现在公开仓库里的路径（正则匹配 git 路径） */
const FORBIDDEN_PATHS = [
  [/^src\/data\/gxg\/pages\.json$/, '玄学命理正文（含逐日感情、财务、出生地）'],
  [/^src\/data\/gxg\/plain\.json$/, '玄学纯文本版（含真实出生时辰与出生地坐标）'],
  [/^src\/data\/douyin-insights\//, '抖音逐日视频主旨解析'],
  [/^src\/data\/diary\//, 'Obsidian 日记投影'],
  [/^src\/data\/douyin\/(days|deep)\.json$/, '抖音账本明细'],
  [/^src\/data\/douyin\/items\//, '抖音逐日明细'],
  [/^src\/data\/screentime\//, '电脑用时（作息与程序习惯）'],
  [/^src\/data\/privacy-rules\.json$/, '脱敏词典（真实姓名）'],
  [/^src\/data\/bookmarks\.json$/, '浏览器书签'],
  [/^src\/data\/wechat\/summary\.json$/, '微信会话统计快照（含真实会话名与人名）'],
  [/^public\/sanji\/corpus\.json$/, '三纪付费课程语料'],
  [/^scripts\/gxg-add-jyotish\.mjs$/, '生成脚本写死了出生地与财务'],
  [/^public\/gxg\/yunshi2027-.*\.png$/, '2027 流年运势海报（个人命盘与逐日宜忌）'],
  [/^scripts\/add-liunian-2027\.py$/, '生成脚本写死了运势鉴定书内容'],
  [/^scripts\/patch-gxg-jan2027\.py$/, '生成脚本写死了逐日宜忌与本命盘度数'],
  [/^release\d*\//, '打包产物内嵌私人 dist'],
]

/** 内容关键词：这些词出现在任何文本文件里都要人工确认 */
const SUSPECT_WORDS = [
  '助学贷款', '冠县', '身份证号', '银行卡', '手机号',
  'Janma', 'Vimshottari', '本命盘',
]

const treeish = process.argv.includes('--cached') ? (() => {
  // 把暂存区写成一个临时 tree 对象（不改动 HEAD、不产生提交）
  return run('git', ['write-tree']).trim()
})() : 'HEAD'

const treeSha = run('git', ['rev-parse', `${treeish}^{tree}`]).trim()
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'privacy-check-'))
let failed = false
try {
  // 只导出文本，不导出图片等二进制
  const all = run('git', ['ls-tree', '-r', '-z', '--name-only', treeSha])
    .split('\0')
    .filter(Boolean)
    .filter((f) => !/\.(png|jpe?g|gif|ico|webp|exe|zip|blockmap|woff2?|ttf)$/i.test(f))

  const archive = path.join(tmp, 'tree.tar')
  execFileSync('git', ['archive', treeSha], { cwd: ROOT, stdio: ['ignore', fs.openSync(archive, 'w'), 'ignore'] })
  execFileSync('tar', ['-x', '-f', posix(archive), '-C', posix(tmp)], { cwd: ROOT, shell: false })

  console.log(`扫描 tree ${treeSha.slice(0, 8)}（${all.length} 个文本文件）`)

  const pathHits = []
  for (const f of all) {
    for (const [re, why] of FORBIDDEN_PATHS) {
      if (re.test(f)) pathHits.push([f, why])
    }
  }
  if (pathHits.length) {
    failed = true
    console.log('\n✗ 禁止入库的路径：')
    for (const [f, why] of pathHits) console.log(`   ${f}  ← ${why}`)
  } else {
    console.log('✓ 路径检查通过：没有私密文件')
  }

  const wordHits = []
  for (const f of all) {
    // 本脚本自身含关键词表，会被自己扫出来（自指），跳过
    if (f === 'scripts/privacy-check.mjs') continue
    const full = path.join(tmp, f)
    if (!fs.existsSync(full)) continue
    let text = ''
    try { text = fs.readFileSync(full, 'utf8') } catch { continue }
    // 「手机号」出现在「打码 / 脱敏」这类说明文案里属于误报，按行跳过；
    // 其余词以及不带脱敏说明的「手机号」仍严格命中。
    const lines = text.split(/\r?\n/)
    const found = SUSPECT_WORDS.filter((w) =>
      w === '手机号'
        ? lines.some((l) => l.includes(w) && !/打码|脱敏/.test(l))
        : text.includes(w))
    if (found.length) wordHits.push([f, found])
  }
  if (wordHits.length) {
    failed = true
    console.log('\n✗ 命中敏感词：')
    for (const [f, found] of wordHits) console.log(`   ${f}  ← ${found.join('、')}`)
    console.log('\n   若确认是误报（如解梦词条「狮子」），把该词从 SUSPECT_WORDS 去掉并说明理由。')
  } else {
    console.log('✓ 内容检查通过：没有敏感词')
  }

  console.log(failed ? '\n⛔ 安检未通过，禁止推送。' : '\n✅ 安检通过，可以推送。')
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}

process.exit(failed ? 1 : 0)
