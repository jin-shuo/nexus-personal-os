/**
 * 抖音「未分类」人工补标
 *
 * 采集器（douyin_keeper/classifier.py）只按「话题标签 + 正文关键词」打分，
 * 两边都没命中就记「未分类」。这类大多是短文案、口语标题、无话题内容，
 * 关键词表再长也抓不住，只能靠人眼判断——但判断一次就该固定下来，
 * 不能每天重复判断。
 *
 * 所以有一张补标表 scripts/data/douyin-topic-overrides.json：
 *   { "AI与科技": ["<链接 sha1 前 10 位>", ...], ... }
 *
 * 用链接哈希做键而不是视频 ID / URL 本身，是为了不把视频 ID 写进仓库。
 * 哈希只在构建期比对，既不在产物里，也无法反推出链接。
 *
 * 规则：只填空，不覆盖。采集器已经给出分类的条目保持原样，
 * 这样以后 classifier.py 补了关键词，手工结论不会跟它打架。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

/** 视频链接 → 10 位短哈希（补标表的键） */
export function topicKey(url) {
  return crypto.createHash('sha1').update(String(url || '')).digest('hex').slice(0, 10)
}

/**
 * 读补标表，压成 { 哈希: 分类 }。
 * 表按分类分组写，读进来再拍平——分组是为了人能一眼看清「哪些归到哪」。
 */
export function loadTopicOverrides(root) {
  const file = path.join(root, 'scripts', 'data', 'douyin-topic-overrides.json')
  if (!fs.existsSync(file)) return new Map()
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (e) {
    console.warn(`补标表解析失败，本次不做补标：${e.message}`)
    return new Map()
  }
  const map = new Map()
  for (const [category, keys] of Object.entries(raw)) {
    if (category.startsWith('__') || !Array.isArray(keys)) continue
    for (const k of keys) map.set(String(k), category)
  }
  return map
}

/** 采集器给的是「未分类」时才用补标结论，其余保持原样 */
export function refineCategory(original, url, overrides) {
  if (original && original !== '未分类') return original
  return overrides.get(topicKey(url)) || original
}
