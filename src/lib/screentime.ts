import rawDays from '@/data/screentime/days.json'

/**
 * 电脑用时（ProcrastiTracker 投影）
 *
 * 数据链路：PT 常驻托盘 → db.PT（gzip 二进制）→ scripts/sync-procrastitracker.mjs
 * 解析聚合 → 写 nexus-data/screentime/days.json → 桌面版开窗直读。
 * 打包进来的 src/data/screentime/days.json 只是兜底快照。
 *
 * 只到「第一层程序名」这一级：PT 的第二层是窗口标题，那里有文件名、聊天对象、
 * 网页标题，一律不落盘 —— 见 scripts/lib/privacy.mjs。
 */
export interface ScreentimeApp {
  name: string
  minutes: number
  semiMinutes: number
  keys: number
  clicks: number
}

export interface ScreentimeDay {
  date: string
  week: string
  /** 活跃分钟（PT 的 seconds/60） */
  activeMinutes: number
  /** 判定为半空闲的分钟 */
  semiMinutes: number
  /** 当天第一次使用 HH:MM */
  firstUse: string
  /** 当天最后一次使用 HH:MM */
  lastUse: string
  keys: number
  clicks: number
  scroll: number
  apps: ScreentimeApp[]
  summary: string
}

interface InjectedScreentime {
  ok?: boolean
  dir?: string
  days?: unknown[]
  error?: string
}

const injectedScreentime = (
  globalThis as { nexusDesktop?: { screentimeBundle?: InjectedScreentime } }
).nexusDesktop?.screentimeBundle

const localDays =
  injectedScreentime?.ok && Array.isArray(injectedScreentime.days) ? injectedScreentime.days : null

/** 本地数据是否生效（页面据此提示数据来源） */
export const screentimeFromLocal = !!localDays

/** 同步脚本按日期升序写入，这里统一倒序（最新在前） */
export const screentimeDays: ScreentimeDay[] = ((localDays ?? rawDays) as unknown as ScreentimeDay[])
  .slice()
  .sort((a, b) => b.date.localeCompare(a.date))

/** 程序归类：只用于上色与汇总，不影响原始名 */
export type AppKind = 'work' | 'browse' | 'comm' | 'media' | 'system' | 'other'

const KIND_RULES: [AppKind, RegExp][] = [
  // 安装包本身不该算「工作」，先拦下来
  ['other', /^nexus-\d[\d.]*-setup$/i],
  ['work', /^(nexus|workbuddy|code|cursor|trae|antigravity|devenv|idea|webstorm|pycharm|sublime|notion|obsidian|typora|winword|excel|powerpnt|wps|acrobat|figma|photoshop|xmind)/i],
  ['browse', /^(msedge|edge|chrome|chromium|firefox|brave|opera|vivaldi|360se|360chrome|qqbrowser|sogouexplorer|arc)/i],
  ['comm', /^(weixin|wechat|qq|telegram|discord|slack|feishu|lark|dingtalk|mail|outlook|thunderbird)/i],
  ['media', /^(potplayer|vlc|mpc|bilibili|iqiyi|youku|netease|cloudmusic|spotify|steam|douyin)/i],
  ['system', /^(explorer|shellhost|searchapp|shellexperiencehost|taskmgr|settings|systemsettings|applicationframehost|runtimebroker|dwm|ctfmon|startmenuexperiencehost|procrastitracker|sihost|conhost|lockapp)/i],
]

export function appKind(name: string): AppKind {
  for (const [kind, re] of KIND_RULES) if (re.test(name)) return kind
  return 'other'
}

/**
 * 程序显示名：把 PT 记下来的进程名翻成人话。
 *
 * 只影响「给人看的那一列」—— 归类、去重、排序仍按原始进程名，
 * 这样以后改叫法不会把已有的汇总数字打散。匹配不到的保持原名（诚实优先）。
 */
const APP_LABEL_EXACT: Record<string, string> = {
  // —— 本机实际出现过的 ——
  msedge: 'Edge 浏览器',
  nexus: 'NEXUS',
  aura: 'Aura',
  'workbuddy-app': 'WorkBuddy',
  workbuddy: 'WorkBuddy',
  explorer: '资源管理器',
  procrastitracker: 'ProcrastiTracker',
  weixin: '微信',
  shellhost: '系统外壳',
  // —— 浏览器 ——
  edge: 'Edge 浏览器',
  chrome: 'Chrome 浏览器',
  chromium: 'Chromium',
  firefox: 'Firefox 浏览器',
  brave: 'Brave 浏览器',
  opera: 'Opera 浏览器',
  vivaldi: 'Vivaldi',
  '360se': '360 浏览器',
  '360chrome': '360 极速浏览器',
  qqbrowser: 'QQ 浏览器',
  sogouexplorer: '搜狗浏览器',
  // —— 开发 / 办公 ——
  code: 'VS Code',
  cursor: 'Cursor',
  trae: 'Trae',
  antigravity: 'Antigravity',
  devenv: 'Visual Studio',
  idea: 'IntelliJ IDEA',
  idea64: 'IntelliJ IDEA',
  webstorm: 'WebStorm',
  pycharm: 'PyCharm',
  sublime_text: 'Sublime Text',
  notion: 'Notion',
  obsidian: 'Obsidian',
  typora: 'Typora',
  winword: 'Word',
  excel: 'Excel',
  powerpnt: 'PowerPoint',
  wps: 'WPS',
  et: 'WPS 表格',
  wpp: 'WPS 演示',
  acrobat: 'Acrobat',
  figma: 'Figma',
  photoshop: 'Photoshop',
  xmind: 'XMind',
  windowsterminal: '终端',
  cmd: '命令提示符',
  powershell: 'PowerShell',
  pwsh: 'PowerShell',
  node: 'Node.js',
  python: 'Python',
  '7zfm': '7-Zip',
  winrar: 'WinRAR',
  everything: 'Everything',
  snipaste: 'Snipaste',
  // —— 沟通 ——
  qq: 'QQ',
  wechat: '微信',
  telegram: 'Telegram',
  discord: 'Discord',
  slack: 'Slack',
  feishu: '飞书',
  lark: '飞书',
  dingtalk: '钉钉',
  outlook: 'Outlook',
  thunderbird: 'Thunderbird',
  // —— 影音娱乐 ——
  potplayer: 'PotPlayer',
  vlc: 'VLC',
  'mpc-hc': 'MPC-HC',
  bilibili: '哔哩哔哩',
  iqiyi: '爱奇艺',
  youku: '优酷',
  cloudmusic: '网易云音乐',
  netease: '网易云音乐',
  spotify: 'Spotify',
  steam: 'Steam',
  douyin: '抖音',
  // —— 系统 ——
  taskmgr: '任务管理器',
  settings: '系统设置',
  systemsettings: '系统设置',
  applicationframehost: '应用框架',
  runtimebroker: '系统服务',
  dwm: '桌面窗口管理',
  ctfmon: '输入法',
  searchapp: '搜索',
  shellexperiencehost: '桌面外壳',
  startmenuexperiencehost: '开始菜单',
  lockapp: '锁屏',
  sihost: '系统服务宿主',
  conhost: '控制台宿主',
  // —— 网络 ——
  clash: 'Clash',
  'clash-verge': 'Clash Verge',
  'clash verge': 'Clash Verge',
}

/** 带数字或后缀的进程名用规则兜住（版本号、-setup、-x64 之类） */
const APP_LABEL_RULES: [RegExp, string][] = [
  [/^nexus-\d[\d.]*(-setup|-x64|\.\d+)?$/i, 'NEXUS 安装程序'],
  [/^nexus-/i, 'NEXUS'],
  [/^aura-\d[\d.]*(-setup|-x64|\.\d+)?$/i, 'Aura 安装程序'],
  [/^aura-/i, 'Aura'],
  [/^workbuddy/i, 'WorkBuddy'],
  [/^procrastitracker/i, 'ProcrastiTracker'],
]

export function appLabel(name: string): string {
  const raw = String(name || '').trim()
  if (!raw) return '未知程序'
  const hit = APP_LABEL_EXACT[raw.toLowerCase()]
  if (hit) return hit
  for (const [re, label] of APP_LABEL_RULES) if (re.test(raw)) return label
  return raw
}

export const KIND_LABEL: Record<AppKind, string> = {
  work: '工作',
  browse: '浏览',
  comm: '沟通',
  media: '影音',
  system: '系统',
  other: '其他',
}

/** 语义色类名，避免在页面里散落颜色值 */
export const KIND_BAR: Record<AppKind, string> = {
  work: 'bg-accent/70',
  browse: 'bg-sky-500/60',
  comm: 'bg-emerald-500/70',
  media: 'bg-amber-400/80',
  system: 'bg-muted/40',
  other: 'bg-fg/35',
}

export function fmtMinutes(v: number): string {
  const m = Number(v) || 0
  if (m <= 0) return '—'
  // 不到一分钟的按秒显示：PT 的原始精度是秒，取整成 0 分会让「用过」看起来像「没用」
  if (m < 1) return `${Math.round(m * 60)} 秒`
  const r = Math.round(m)
  if (r < 60) return `${r} 分`
  const h = Math.floor(r / 60)
  const rest = r % 60
  return rest ? `${h} 小时 ${rest} 分` : `${h} 小时`
}

export function fmtClockShort(clock: string): string {
  return clock || '—'
}

/** 把某天的程序按 工作/沟通/影音/系统/其他 汇总 */
export function kindTotals(day: ScreentimeDay): { kind: AppKind; minutes: number }[] {
  const acc = new Map<AppKind, number>()
  for (const a of day.apps) {
    const k = appKind(a.name)
    acc.set(k, (acc.get(k) || 0) + a.minutes)
  }
  return [...acc.entries()]
    .map(([kind, minutes]) => ({ kind, minutes: Math.round(minutes * 10) / 10 }))
    .filter((t) => t.minutes >= 0.5)
    .sort((a, b) => b.minutes - a.minutes)
}

/** 最近 n 天（含今天），缺失的日期补 0，横轴才连得上 */
export function recentTrend(n: number): { date: string; label: string; minutes: number; semi: number }[] {
  const map = new Map(screentimeDays.map((d) => [d.date, d]))
  const out: { date: string; label: string; minutes: number; semi: number }[] = []
  const base = screentimeDays[0] ? new Date(`${screentimeDays[0].date}T00:00:00`) : new Date()
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(base)
    d.setDate(d.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const hit = map.get(key)
    out.push({
      date: key,
      label: `${d.getMonth() + 1}/${d.getDate()}`,
      minutes: hit ? hit.activeMinutes : 0,
      semi: hit ? hit.semiMinutes : 0,
    })
  }
  return out
}
