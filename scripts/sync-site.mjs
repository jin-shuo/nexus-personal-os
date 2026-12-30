/**
 * 每日站点的唯一同步入口：归档日记 + 抖音账本 + 电脑用时 → 前端静态数据。
 *
 * 三个数据源共用同一份脱敏规则、同一次构建、同一次部署，
 * 避免过去「21:50 同步归档、23:45 抖音只发聊天汇报」两套重复流程。
 *
 * 判断「今日无新增」时必须三个源都为无变化——只看其中两个会漏掉电脑用时。
 *
 * 用法：node scripts/sync-site.mjs
 */
import { loadPrivacyRules, makeScrubber } from './lib/privacy.mjs'
import { syncArchive, ROOT } from './sync-archive.mjs'
import { syncDouyin } from './sync-douyin.mjs'
import { syncProcrastiTracker } from './sync-procrastitracker.mjs'

const scrubber = makeScrubber(loadPrivacyRules(ROOT))
const archive = syncArchive({ scrubber })
const douyin = syncDouyin({ scrubber })
const screentime = syncProcrastiTracker({ scrubber })

console.log('站点数据同步完成：')
if (archive.skipped) {
  console.log('  归档：跳过（源目录不存在，保留已有文件）')
} else {
  console.log(`  归档：${archive.files} 篇，新增 ${archive.added}，更新 ${archive.updated}，${archive.changed ? '已更新' : '无变化'}，最新 ${archive.latest || '无'}`)
}
if (douyin.skipped) {
  console.log('  抖音：跳过（无有效账本 JSON，保留已有数据）')
} else {
  console.log(`  抖音：${douyin.days} 天，${douyin.changed ? '已更新' : '无变化'}，最新 ${douyin.latest || '无'}`)
}
if (screentime.skipped) {
  console.log('  电脑用时：跳过（PT 未安装 / 尚未落盘 / 数据库不可读，保留已有数据）')
} else {
  console.log(`  电脑用时：${screentime.days} 天，${screentime.changed ? '已更新' : '无变化'}，最新 ${screentime.latest || '无'}`)
}
