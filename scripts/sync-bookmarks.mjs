#!/usr/bin/env node
/**
 * 浏览器书签 → src/data/bookmarks.json
 *
 * 工具聚合页里的「收藏文件夹」直接读这份数据。
 * 为什么不手写：书签是活的，手写一次就再也跟不上；这里每次跑都从
 * Edge / Chrome 的 Bookmarks 文件重新抽，结构跟着浏览器走。
 *
 * 隐私处理：
 *   - 标题里带邮箱的一律改名（Gmail 的账号名是邮箱，不进仓库）；
 *   - 只保留标题、链接、分组，不写书签 ID、添加时间、访问统计。
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
const OUT = path.join(ROOT, 'src', 'data', 'bookmarks.json')

const CANDIDATES = [
  process.env.BOOKMARKS_FILE,
  path.join(os.homedir(), 'AppData/Local/Microsoft/Edge/User Data/Default/Bookmarks'),
  path.join(os.homedir(), 'AppData/Local/Microsoft/Edge/User Data/Profile 1/Bookmarks'),
  path.join(os.homedir(), 'AppData/Local/Google/Chrome/User Data/Default/Bookmarks'),
  path.join(os.homedir(), 'AppData/Local/Google/Chrome/User Data/Profile 1/Bookmarks'),
].filter(Boolean)

/** 标题改写：长标题压短，含个人信息的换成中性名 */
const RENAME = [
  [/mail\.google\.com\/mail\/u\/(\d+)/, (_m, idx) => `Gmail 收件箱 · 账号 ${Number(idx) + 1}`],
  [/^DeepSeek - 探索未至之境$/, () => 'DeepSeek 对话'],
  [/^DeepSeek 开放平台$/, () => 'DeepSeek 开放平台'],
  [/^抖音-记录美好生活$/, () => '抖音'],
  [/^视频解析下载.*$/, () => '视频解析下载（抖音去水印）'],
  [/^MSDN系统库.*$/, () => 'MSDN 系统库'],
  [/^讯飞星辰MaaS平台-官网$/, () => '讯飞星辰 MaaS'],
  [/^Token Lab - AMD AI 笔记本$/, () => 'Token Lab（AMD）'],
  [/^TeleAgent 星辰超级智能体$/, () => 'TeleAgent 星辰智能体'],
  [/^Chat — Muse$/, () => 'Muse'],
  [/^LightVela 腾讯$/, () => 'LightVela（腾讯）'],
  [/^自己的形状$/, () => '自己的形状'],
  [/^Google Gemini$/, () => 'Google Gemini'],
  [/^Grok$/, () => 'Grok'],
  [/^API keys \| Google AI Studio$/, () => 'Google AI Studio · API Keys'],
  [/^Receive SMS Online.*$/, () => 'Receive SMS（临时号码）'],
  [/^小游戏,4399.*$/, () => '4399 小游戏'],
  [/^果核剥壳.*$/, () => '果核剥壳'],
  [/^收件箱 - .* - Gmail$/, () => 'Gmail 收件箱'],
  [/^.*\/nyxian-procursus-jailed-notes$/, () => 'nyxian-procursus-jailed-notes（仓库）'],
  [/^欧易$/, () => '欧易 OKX'],
  [/^皮肤库.*$/, () => 'XPCL 皮肤库'],
  [/^Office - 蓝点网$/, () => 'Office 下载（蓝点网）'],
  [/^Activations$/, () => '短信激活记录'],
  [/^中国铁路12306网站$/, () => '铁路 12306'],
  [/^小寂寂寂所有整合包下载.*$/, () => '整合包下载清单（腾讯文档）'],
  [/^个人空间$/, () => '学习通 · 个人空间'],
  [/^良心云$/, () => '良心云控制台'],
]

function tidyTitle(title, url) {
  for (const [re, fn] of RENAME) {
    if (re.test(title) || re.test(url)) return fn(title, url)
  }
  return title.length > 34 ? `${title.slice(0, 33)}…` : title
}

function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** 递归收集一个文件夹下的直链，子文件夹单独成组 */
function collect(node, groups, parentName) {
  const items = []
  const subfolders = []
  for (const child of node.children || []) {
    if (child.type === 'url') {
      if (!/^https?:/i.test(child.url || '')) continue
      items.push({ title: tidyTitle(child.name || '', child.url), url: child.url, host: host(child.url) })
    } else if (child.type === 'folder' && (child.children || []).length) {
      subfolders.push(child)
    }
  }
  if (items.length) groups.push({ name: parentName, items })
  for (const f of subfolders) collect(f, groups, f.name)
}

function main() {
  const file = CANDIDATES.find((p) => p && fs.existsSync(p))
  if (!file) {
    console.warn('没有找到浏览器书签文件，跳过（保留现有 bookmarks.json）')
    return
  }
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  const groups = []
  // 收藏夹栏里的子文件夹（AI）会排在收藏夹栏后面，顺序跟浏览器一致
  for (const key of ['bookmark_bar', 'other', 'synced']) {
    const root = raw.roots?.[key]
    if (root) collect(root, groups, root.name || key)
  }

  // 去重（同一链接可能同时出现在收藏夹栏和移动收藏夹）
  const seen = new Set()
  for (const g of groups) {
    g.items = g.items.filter((it) => (seen.has(it.url) ? false : (seen.add(it.url), true)))
  }
  const kept = groups.filter((g) => g.items.length)

  const payload = {
    note: '由 scripts/sync-bookmarks.mjs 从浏览器书签生成，勿手改',
    generatedAt: new Date().toISOString().slice(0, 10),
    source: path.basename(path.dirname(file)),
    groups: kept,
  }
  fs.writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`, 'utf8')
  const total = kept.reduce((s, g) => s + g.items.length, 0)
  console.log(`书签同步完成：${kept.length} 组 / ${total} 条 → ${path.relative(ROOT, OUT)}`)
}

main()
