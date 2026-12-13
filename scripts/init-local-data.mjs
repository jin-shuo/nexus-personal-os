#!/usr/bin/env node
/**
 * 新环境初始化：把仓库里不含个人数据的占位文件补齐，
 * 让 `npm install && npm run build` 能直接跑通。
 *
 * 仓库可以公开，但本站的数据源（日记、注意力账本、书签、姓名脱敏词典、
 * 三纪语料）都是个人内容，不进版本库。缺了它们，前端那几个直连 import
 * 会在构建期解析失败，所以这里按 example 补一份空壳。
 *
 * 已有文件不会被覆盖；有本地真实数据的机器上直接跳过。
 *
 * 用法：node scripts/init-local-data.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** [目标文件, 缺失时写入的默认内容, 说明] */
const PLAN = [
  [
    'src/data/douyin/days.json',
    '[]\n',
    '抖音账本聚合（跑 scripts/sync-douyin.mjs 从本地账本生成）',
  ],
  [
    'src/data/douyin/deep.json',
    '[]\n',
    '抖音深度吸收条目（tier=吸收 且停留≥20s，180 天窗口；同样是 sync-douyin.mjs 产出）',
  ],
  [
    'src/data/privacy-rules.json',
    null, // 从 example 复制
    '姓名/事件脱敏词典（含真实姓名，只能本地保留）',
  ],
  [
    'src/data/gxg/pages.json',
    null, // 从 pages.example.json 复制
    '玄学知识库正文（含个人命理与逐日感情，从本地资料生成；公开仓库只有占位）',
  ],
  [
    'src/data/screentime/days.json',
    '[]\n',
    '电脑用时聚合（跑 scripts/sync-procrastitracker.mjs 从 PT 数据库生成）',
  ],
  [
    'src/data/bookmarks.json',
    null,
    '浏览器书签（跑 scripts/sync-bookmarks.mjs 生成）',
  ],
  [
    'public/sanji/corpus.json',
    '{"version":1,"builtAt":"","articleCount":0,"books":[]}\n',
    '三纪语料（跑 scripts/build-sanji.mjs 从本地笔记库生成）',
  ],
]

let created = 0
for (const [rel, content, desc] of PLAN) {
  const dst = path.join(ROOT, rel)
  if (fs.existsSync(dst)) {
    console.log(`  = 已存在 ${rel}`)
    continue
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true })
  if (content === null) {
    const example = dst.replace(/\.json$/, '.example.json')
    if (fs.existsSync(example)) {
      fs.copyFileSync(example, dst)
    } else {
      fs.writeFileSync(dst, '{}\n', 'utf8')
    }
  } else {
    fs.writeFileSync(dst, content, 'utf8')
  }
  created++
  console.log(`  + 新建 ${rel}  ← ${desc}`)
}

for (const dir of ['src/data/diary', 'src/data/douyin/items', 'src/data/douyin-insights', 'public/douyin']) {
  const dst = path.join(ROOT, dir)
  if (!fs.existsSync(dst)) {
    fs.mkdirSync(dst, { recursive: true })
    console.log(`  + 新建目录 ${dir}/`)
  }
}

console.log(created ? `\n补齐 ${created} 个占位文件，现在可以构建。` : '\n本地数据齐全，无需补齐。')
