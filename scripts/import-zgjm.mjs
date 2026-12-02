/**
 * 《周公解梦》古籍整理脚本：从 GitHub 古籍底本 → Obsidian 规范 md。
 *
 * 来源：github.com/mahavivo/scripta-sinica
 *   01易藏-0195部/02术数-146部/周公解梦--佚名.txt（23.5 KB，27 门类）
 * 取法：GitHub API 原始内容（raw.githubusercontent 直连在本机超时）。
 *
 * 整理规则：
 *   - 首行书名 → 统一 H1（脚本生成）；「诗曰」四句 → 引用块（人工标点）
 *   - 「一、天地 日月 星辰」等门类 → H2 章节
 *   - 每行若干条「梦象+断语」→ 拆成独立无序列表项（利于全文检索精确命中）
 *   - 去掉行首全角空格、重复空行等排版噪音，但一字不改正文
 *
 * 用法：node scripts/import-zgjm.mjs [--file <本地txt>]
 *   带 --file 时直接读本地底本，否则走 GitHub API 在线拉取。
 */
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'

const REPO = 'mahavivo/scripta-sinica'
const FILE = '01易藏-0195部/02术数-146部/周公解梦--佚名.txt'
const OUT = 'C:/Users/Administrator/Desktop/玄学/倪海厦三纪/周公解梦/周公解梦.md'

const args = process.argv.slice(2)
let raw
const fileIdx = args.indexOf('--file')
if (fileIdx >= 0 && args[fileIdx + 1]) {
  raw = fs.readFileSync(args[fileIdx + 1], 'utf8')
  console.log('底本：本地文件', args[fileIdx + 1])
} else {
  raw = execFileSync('gh', ['api', '-H', 'Accept: application/vnd.github.raw', `repos/${REPO}/contents/${FILE}`], {
    encoding: 'utf8', maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, https_proxy: '', HTTPS_PROXY: '' },
  })
  console.log('底本：GitHub API', `${REPO}/${FILE}`)
}

const header = [
  '# 周公解梦',
  '',
  '> 古籍底本，佚名。按原书门类分章，梦象与断语逐条列出，未作改写。',
  '> 来源：GitHub · mahavivo/scripta-sinica（易藏·术数）。',
  '',
  '## 题诗',
  '',
  '> 夜有纷纷梦，神魂预吉凶。',
  '> 庄周虚化蝶，吕望兆飞熊。',
  '> 丁固生松贵，江海得笔聪。',
  '> 黄粱巫峡事，非此莫能穷。',
  '',
]

const lines = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
const body = []
const numRe = /^[一二三四五六七八九十百]+、/
let inPoem = false
let chapterCount = 0
let itemCount = 0

for (const rawLine of lines) {
  const line = rawLine.replace(/^[\u3000\s]+|[\u3000\s]+$/g, '')
  if (!line) continue
  if (line === '周公解梦' || line === '诗曰:') { inPoem = true; continue }
  if (inPoem) {
    // 底本诗两行（夜有纷纷梦…/丁固生松贵…）已在 header 标点重写，跳过
    if (numRe.test(line)) inPoem = false
    else continue
  }
  if (numRe.test(line)) {
    chapterCount++
    body.push(`## ${line.replace(/\s+/g, ' ')}`, '')
    continue
  }
  for (const it of line.split(/\s+/).filter(Boolean)) {
    body.push(`- ${it}`)
    itemCount++
  }
}

const final = [...header, ...body].join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n'
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, final, 'utf8')
console.log(`生成 ${OUT}`)
console.log(`章节 ${chapterCount} / 条目 ${itemCount} / 体积 ${(Buffer.byteLength(final) / 1024).toFixed(1)} KB`)
