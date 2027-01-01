/**
 * 部署 dist 到已安装的 Aura：node scripts/deploy-dist.mjs
 *
 * 规则（2027-01-01 定）：
 * - 先备份目标 dist 到 D:/Aura/resources/dist-backup-<时间戳>（robocopy /E）
 * - assets/ 用镜像 /MIR：带哈希的旧 chunk 必须清掉，否则越积越多
 * - 其余目录用增量 /E（只增不删）：用户手动放进 D:/Aura/resources/dist 的
 *   额外文件（如 gxg/yunshi2027-*.png）不会被清掉
 * - 只同步 dist；改了 electron/*.cjs 时要另外重打 app.asar（见项目 MEMORY）
 *
 * 退出码：0 成功；非 0 失败。
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'dist')
const TARGET = process.env.AURA_DIST || 'D:/Aura/resources/dist'

function stamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

function robocopy(args, label) {
  const res = spawnSync('robocopy', args, { encoding: 'utf8', windowsHide: true })
  const code = res.status === null ? 1 : res.status
  if (code > 7) {
    console.error(`[失败] ${label}（robocopy 退出码 ${code}）`)
    console.error((res.stdout || '').slice(-800))
    console.error((res.stderr || '').slice(-400))
    process.exit(code)
  }
  console.log(`[完成] ${label}`)
}

if (!fs.existsSync(path.join(SRC, 'index.html'))) {
  console.error(`[失败] 找不到 ${SRC}/index.html，先 npm run build`)
  process.exit(1)
}
if (!fs.existsSync(TARGET)) {
  console.error(`[失败] 目标目录不存在：${TARGET}`)
  process.exit(1)
}

const backup = `${TARGET}-backup-${stamp()}`
robocopy([TARGET, backup, '/E', '/NFL', '/NDL', '/NJH', '/NP'], `备份旧 dist → ${path.basename(backup)}`)

// 1) assets 镜像：旧哈希文件清掉
if (fs.existsSync(path.join(SRC, 'assets'))) {
  robocopy([path.join(SRC, 'assets'), path.join(TARGET, 'assets'), '/MIR', '/NFL', '/NDL', '/NJH', '/NP'], 'assets 镜像（清旧 chunk）')
}

// 2) 其余目录增量：只增不删，保留用户手动放的额外文件
robocopy([SRC, TARGET, '/E', '/XD', 'assets', '/NFL', '/NDL', '/NJH', '/NP'], '其余文件增量（不删用户文件）')

console.log('部署完成。完全退出 Aura 再重开即可看到改动。')
