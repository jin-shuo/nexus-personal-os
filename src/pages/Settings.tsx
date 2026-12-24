import { useEffect, useRef, useState } from 'react'
import {
  User, Palette, Target, Database, FileDown, FileUp, RotateCcw,
  Trash2, Sun, Moon, Info, Keyboard, Undo2, RefreshCw, HardDrive, Video,
} from 'lucide-react'
import { useAppStore } from '@/store/app'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import { setArchiveMd } from '@/lib/archive'
import {
  buildBackup, parseBackup, fileStamp, sumCounts,
  savePreImport, readPreImport, clearPreImport, type PreImportStash,
} from '@/lib/backup'
import {
  Card, CardBody, Button, Input, Label, Select, PageHeader,
} from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Avatar } from '@/components/ui/avatar'
import { DiyPanel } from '@/components/DiyPanel'
import { cn, clamp } from '@/lib/utils'

/** 预设头像：内联 SVG data URI，不额外产生网络请求，也不占多少 localStorage */
const AVATAR_PRESETS = [
  { name: '月夜', from: '#6D8BFF', to: '#9B6DFF', glyph: '🌙' },
  { name: '灵光', from: '#FFB86B', to: '#FF7A7A', glyph: '✨' },
  { name: '思考', from: '#6EE7C7', to: '#3B82F6', glyph: '🧠' },
  { name: '生长', from: '#A3E635', to: '#14B8A6', glyph: '🌱' },
  { name: '闪电', from: '#F59E0B', to: '#EF4444', glyph: '⚡' },
  { name: '星辰', from: '#A78BFA', to: '#EC4899', glyph: '⭐' },
].map((p) => ({
  ...p,
  url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.from}"/><stop offset="1" stop-color="${p.to}"/></linearGradient></defs><rect width="64" height="64" rx="32" fill="url(#g)"/><text x="32" y="43" font-size="30" text-anchor="middle">${p.glyph}</text></svg>`,
  )}`,
}))

/** 上传图片居中裁成正方形并压缩，避免 base64 大图撑爆 localStorage */
function compressAvatar(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('图片格式不支持'))
      img.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = 128
        canvas.height = 128
        const ctx = canvas.getContext('2d')
        if (!ctx) { reject(new Error('浏览器不支持图片处理')); return }
        const side = Math.min(img.width, img.height)
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

export default function SettingsPage() {
  return (
    <div className="space-y-5">
      <PageHeader title="设置" subtitle="外观、偏好与数据管理" />
      <ProfileSection />
      <AppearanceSection />
      <LearningSection />
      <DiyPanel />
      <DataSection />
      <ShortcutsSection />
    </div>
  )
}

function Section({
  icon, title, description, children,
}: { icon: React.ReactNode; title: string; description: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardBody className="space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent">{icon}</span>
          <div>
            <div className="text-sm font-semibold">{title}</div>
            <div className="text-[11px] text-muted">{description}</div>
          </div>
        </div>
        {children}
      </CardBody>
    </Card>
  )
}

/* ---------------- 个人资料 ---------------- */

function ProfileSection() {
  const profile = useDataStore((s) => s.profile)
  const setProfile = useDataStore((s) => s.setProfile)
  const [name, setName] = useState(profile.name)
  const [tagline, setTagline] = useState(profile.tagline)
  const [error, setError] = useState('')

  // draft 只在挂载时取一次值，导入备份后 profile 变了输入框却还是旧的，
  // 看起来像"导入没生效"。跟着 store 走，外部改了才同步。
  useEffect(() => {
    setName(profile.name)
    setTagline(profile.tagline)
  }, [profile.name, profile.tagline])

  const save = () => {
    if (!name.trim()) { setError('名字不能为空'); return }
    setProfile({
      name: name.trim(),
      tagline: tagline.trim(),
      avatarInitials: name.trim().slice(0, 2).toUpperCase(),
    })
    toast('资料已保存')
  }

  return (
    <Section icon={<User className="h-4 w-4" />} title="个人资料" description="问候语与个人标识">
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-[1fr_2fr]">
        <div>
          <Label>昵称 *</Label>
          <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="你的名字" />
        </div>
        <div>
          <Label>个人签名</Label>
          <Input value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="一句话介绍自己" />
        </div>
      </div>
      {error && <p className="text-xs text-danger">{error}</p>}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-accent/80 to-accent text-xs font-semibold text-white">
            {(name || profile.name).slice(0, 2).toUpperCase()}
          </span>
          <span className="text-[11px] text-muted">头像将显示在顶栏</span>
        </div>
        <Button variant="secondary" onClick={save} disabled={!name.trim()}>保存资料</Button>
      </div>
    </Section>
  )
}

/* ---------------- 外观 ---------------- */

function AppearanceSection() {
  const theme = useAppStore((s) => s.theme)
  const toggleTheme = useAppStore((s) => s.toggleTheme)

  return (
    <Section icon={<Palette className="h-4 w-4" />} title="外观" description="浅色 / 深色主题">
      <div className="grid grid-cols-2 gap-3">
        {(['light', 'dark'] as const).map((t) => (
          <button
            key={t}
            onClick={() => { if (theme !== t) toggleTheme() }}
            className={cn(
              'focus-ring overflow-hidden rounded-xl border p-3 text-left transition',
              theme === t ? 'border-accent/50 bg-accent/5' : 'border-line/15 hover:border-line/30',
            )}
          >
            <div className={cn('mb-2.5 h-16 rounded-lg border', t === 'light' ? 'border-[#3e481d]/10 bg-[#F0F0E0]' : 'border-[#c0cba9]/10 bg-[#12140E]')}>
              <div className={cn('m-2 h-4 w-20 rounded-md', t === 'light' ? 'bg-white' : 'bg-[#1E2016]')} />
              <div className={cn('m-2 h-2 w-14 rounded-full', t === 'light' ? 'bg-black/10' : 'bg-white/15')} />
            </div>
            <div className="flex items-center gap-2 text-sm font-medium">
              {t === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {t === 'light' ? '浅色模式' : '深色模式'}
            </div>
          </button>
        ))}
      </div>
    </Section>
  )
}

/* ---------------- 学习偏好 ---------------- */

function LearningSection() {
  const settings = useDataStore((s) => s.settings)
  const setSettings = useDataStore((s) => s.setSettings)
  const [draft, setDraft] = useState(String(settings.dailyLearningGoal))

  const commit = () => {
    const n = parseInt(draft, 10)
    const v = clamp(Number.isFinite(n) ? n : 20, 5, 480)
    setSettings({ dailyLearningGoal: v })
    setDraft(String(v))
    toast(`每日目标已设为 ${v} 分钟`)
  }

  return (
    <Section icon={<Target className="h-4 w-4" />} title="学习偏好" description="每日学习目标（分钟）">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32">
          <Label>每日目标（分钟）</Label>
          <Input
            type="number"
            min={5}
            max={480}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => e.key === 'Enter' && commit()}
          />
        </div>
        <div className="flex gap-1.5 pb-0.5">
          {[10, 20, 30, 45, 60].map((v) => (
            <button
              key={v}
              onClick={() => { setSettings({ dailyLearningGoal: v }); setDraft(String(v)) }}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-medium transition',
                settings.dailyLearningGoal === v ? 'bg-accent/10 text-accent' : 'bg-fg/5 text-muted hover:text-fg',
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>
    </Section>
  )
}

/* ---------------- 数据管理 ---------------- */

/** 备份时间戳：本地时间、短格式，够看清"什么时候导的"就行 */
const fmtStamp = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function DataSection() {
  const importData = useDataStore((s) => s.importData)
  const resetDemo = useDataStore((s) => s.resetDemo)
  const clearAll = useDataStore((s) => s.clearAll)
  const clearAllHard = useDataStore((s) => s.clearAllHard)
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmHard, setConfirmHard] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  /** 导入前留档：从 localStorage 读，导入成功后刷新，回滚后清空 */
  const [stash, setStash] = useState<PreImportStash | null>(() => readPreImport())
  const [syncing, setSyncing] = useState(false)
  /** 桌面版桥；网页版是 undefined，所有操作自动回落浏览器行为 */
  const desktop = typeof window !== 'undefined' ? window.nexusDesktop : undefined
  /** 抖音账本来源信息：桌面版启动时由 preload 预取，换目录后刷新 */
  const [douyinBundle, setDouyinBundle] = useState(() => desktop?.douyinBundle)
  const [pickingDouyin, setPickingDouyin] = useState(false)

  /** 当前数据整份快照——只剔除函数，以后加集合自动带上，不用再回来改清单 */
  const snapshot = () => buildBackup(useDataStore.getState() as unknown as Record<string, unknown>)

  /** 用一份备份覆盖当前数据；撤销与回滚都走这里，两条路逻辑一致 */
  const applyBackup = (text: string): boolean => {
    const parsed = parseBackup(text)
    if (!parsed.ok) { toast(`导入失败：${parsed.error}`, 'error'); return false }
    const err = importData(parsed.data)
    if (err) { toast(`导入失败：${err}`, 'error'); return false }
    return true
  }

  const rollback = (source: PreImportStash | null) => {
    if (!source) { toast('没有可回滚的备份', 'error'); return }
    if (!applyBackup(source.json)) return
    clearPreImport()
    setStash(null)
    toast('已恢复到导入前的数据')
  }

  /** 导入正文：桌面（原生对话框）与浏览器（FileReader）共用这一条路 */
  const applyImportedText = (text: string, fileName: string) => {
    // 先解析：解析不过就不该碰任何数据，也不该留档
    const parsed = parseBackup(text)
    if (!parsed.ok) { toast(`导入失败：${parsed.error}`, 'error'); return }

    const { json } = snapshot()
    const saved = savePreImport({ at: new Date().toISOString(), json, fileName })
    const err = importData(parsed.data)
    if (err) { toast(`导入失败：${err}`, 'error'); return }

    const next = readPreImport()
    setStash(next)
    toast(`已导入 ${sumCounts(parsed.counts)} 条记录`, 'success', saved && next ? {
      label: '撤销',
      onClick: () => rollback(next),
    } : undefined)
    if (!saved) toast('当前数据量较大，未能自动留存导入前备份，建议先手动导出', 'info')
  }

  const exportData = async () => {
    const { json, meta } = snapshot()
    const total = sumCounts(meta.counts)

    // 桌面版走系统「另存为」：位置自选，也不受浏览器下载策略影响
    if (desktop) {
      const res = await desktop.saveBackup(json, `nexus-backup-${fileStamp()}.json`)
      if (res.canceled) return
      if (!res.ok) { toast(`导出失败：${res.error ?? '未知错误'}`, 'error'); return }
      toast(`已保存 ${total} 条记录（含 ${meta.counts.books ?? 0} 本书）`)
      return
    }

    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexus-backup-${fileStamp()}.json`
    a.click()
    // 立刻 revoke 会让部分浏览器把下载截成 0 字节，等一拍再释放
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast(`已导出 ${total} 条记录（含 ${meta.counts.books ?? 0} 本书）`)
  }

  const startImport = async () => {
    if (!desktop) {
      fileRef.current?.click()
      return
    }
    const res = await desktop.openBackup()
    if (res.canceled) return
    if (!res.ok || typeof res.text !== 'string') {
      toast(`读取失败：${res.error ?? '未知错误'}`, 'error')
      return
    }
    applyImportedText(res.text, res.path ?? '备份文件')
  }

  const onImportFile = (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      toast('文件超过 20MB，可能不是备份文件', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => applyImportedText(String(reader.result), file.name)
    reader.onerror = () => toast('读取文件失败', 'error')
    reader.readAsText(file)
  }

  /** 桌面版：直接读 Obsidian 目录，刷新归档页（不经过网站、不重新构建） */
  const syncLocalArchive = async () => {
    if (!desktop) return
    setSyncing(true)
    try {
      const res = await desktop.syncArchive()
      if (!res.ok) { toast(`同步失败：${res.error ?? '未知错误'}`, 'error'); return }
      const applied = setArchiveMd(res.items ?? [])
      if (!applied) { toast('目录里没有可解析的归档文件', 'info'); return }
      toast(`已同步 ${applied} 篇归档${res.latest ? `，最新 ${res.latest}` : ''}`)
    } finally {
      setSyncing(false)
    }
  }

  /**
   * 桌面版：换抖音账本目录。
   * 换完直接 reload —— 抖音天数是模块级常量，preload 也只在页面加载时读一次，
   * 不刷新就看不到新目录的数据。
   */
  const pickDouyinDir = async () => {
    if (!desktop) return
    setPickingDouyin(true)
    try {
      const res = await desktop.pickDouyinDir()
      if (res.canceled) { setPickingDouyin(false); return }
      if (!res.ok) { toast('更换目录失败', 'error'); setPickingDouyin(false); return }
      if (res.meta) setDouyinBundle(res.meta)
      toast('已更换账本目录，正在重新加载', 'info')
      setTimeout(() => window.location.reload(), 700)
    } catch (e) {
      toast(`更换目录失败：${(e as Error).message}`, 'error')
      setPickingDouyin(false)
    }
  }

  return (
    <Section icon={<Database className="h-4 w-4" />} title="数据管理" description={desktop ? '全部数据保存在本机应用目录，与网站互不影响' : '全部数据保存在本地浏览器（localStorage）'}>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <DataAction
          icon={<FileDown className="h-4 w-4" />}
          title="导出数据"
          desc={desktop ? '保存完整备份到本地（含书架）' : '下载完整备份（含书架）'}
          onClick={exportData}
        />
        <DataAction
          icon={<FileUp className="h-4 w-4" />}
          title="导入数据"
          desc="从备份恢复（可撤销）"
          onClick={startImport}
        />
        <DataAction
          icon={<RotateCcw className="h-4 w-4" />}
          title="恢复演示数据"
          desc="重置为初始示例内容"
          onClick={() => setConfirmReset(true)}
        />
        <DataAction
          icon={<Trash2 className="h-4 w-4" />}
          title="清空本地数据"
          desc="删除所有个人记录（保留 AI 履历、工作流与 Prompt）"
          danger
          onClick={() => setConfirmClear(true)}
        />
        {/* 独占一行：这是"迁移完成后清场"的最后一击，与上面四个常规操作分开 */}
        <div className="sm:col-span-2">
          <DataAction
            icon={<Trash2 className="h-4 w-4" />}
            title="清空全部（含书架）"
            desc="迁移到桌面版后，给网站清场用——连藏书阁一起清，之后刷新不会再长回来"
            danger
            onClick={() => setConfirmHard(true)}
          />
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onImportFile(f)
          e.target.value = ''
        }}
      />
      <div className="flex items-start gap-2 rounded-xl bg-fg/5 px-3 py-2.5 text-[11px] leading-5 text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          备份包含全部模块（任务、目标、日记、藏书等）。导入前会自动留存一份当前数据，误导了可以随时回滚；
          老备份里缺失的模块会保留现状，不会被清空。
        </span>
      </div>

      {stash && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-line/15 bg-fg/[0.03] px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2 text-[11px] text-muted">
            <Undo2 className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              导入前备份 · {fmtStamp(stash.at)}
              {stash.fileName ? ` · 来自 ${stash.fileName}` : ''}
            </span>
          </span>
          <button
            onClick={() => rollback(stash)}
            className="focus-ring shrink-0 rounded-full bg-fg/[0.06] px-2.5 py-1 text-[11px] font-medium text-fg/80 transition-colors hover:bg-fg/10 hover:text-fg"
          >
            回滚
          </button>
        </div>
      )}

      {desktop && (
        <div className="rounded-xl border border-line/15 bg-fg/[0.02] p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] text-muted">
                <HardDrive className="h-3.5 w-3.5" /> 本地归档目录
              </p>
              <p className="mt-0.5 truncate text-[12px] text-fg/80" title={desktop.archiveBundle?.dir || ''}>
                {desktop.archiveBundle?.dir || '未读取到目录'}
              </p>
              <p className="mt-1 text-[11px] text-muted/80">
                {desktop.archiveBundle?.ok
                  ? `${desktop.archiveBundle.count ?? 0} 篇，最新 ${desktop.archiveBundle.latest || '—'}`
                  : (desktop.archiveBundle?.error || '归档目录不可用')}
              </p>
            </div>
            <button
              onClick={syncLocalArchive}
              disabled={syncing}
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-fg/[0.06] px-3 py-1.5 text-[12px] font-medium text-fg/85 transition-colors hover:bg-fg/10 disabled:opacity-40"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', syncing && 'animate-spin')} />
              {syncing ? '同步中' : '立即同步'}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted/70">
            桌面版直接读取本机目录，不再经过网站构建；这里显示的就是磁盘上的当前内容。
          </p>
        </div>
      )}

      {desktop && (
        <div className="rounded-xl border border-line/15 bg-fg/[0.02] p-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[11px] text-muted">
                <Video className="h-3.5 w-3.5" /> 抖音账本目录
              </p>
              <p className="mt-0.5 truncate text-[12px] text-fg/80" title={douyinBundle?.dir || ''}>
                {douyinBundle?.dir || '未读取到目录'}
              </p>
              <p className="mt-1 text-[11px] text-muted/80">
                {douyinBundle?.ok
                  ? `${douyinBundle.count ?? 0} 天，最新 ${douyinBundle.latest || '—'}，深度吸收 ${douyinBundle.deep?.length ?? 0} 条`
                  : `${douyinBundle?.error || '账本目录不可用'} · 当前用打包快照`}
              </p>
            </div>
            <button
              onClick={pickDouyinDir}
              disabled={pickingDouyin}
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-fg/[0.06] px-3 py-1.5 text-[12px] font-medium text-fg/85 transition-colors hover:bg-fg/10 disabled:opacity-40"
            >
              <RefreshCw className={cn('h-3.5 w-3.5', pickingDouyin && 'animate-spin')} />
              {pickingDouyin ? '切换中' : '更换目录'}
            </button>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted/70">
            每天同步完账本会镜像到这里，打开应用即是最新数据，不用重装。目录里需要含 days.json。
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="恢复演示数据"
        message="当前所有数据将被演示数据覆盖，且无法撤销。确定继续吗？"
        confirmLabel="恢复演示数据"
        onConfirm={() => { resetDemo(); toast('已恢复演示数据') }}
      />
      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title="清空本地数据"
        message="将删除全部任务、目标、项目等个人记录（保留 AI 实验室的履历、工作流、Prompt 库与藏书阁）。此操作无法撤销。"
        confirmLabel="全部清空"
        onConfirm={() => { clearAll(); toast('本地数据已清空', 'info') }}
      />
      <ConfirmDialog
        open={confirmHard}
        onClose={() => setConfirmHard(false)}
        title="清空全部个人数据"
        message="将删除任务、目标、项目、心情、事件、日记，以及整张书架。AI 实验室的示例内容会保留。此操作无法撤销——如果还没把数据导入桌面版，请先导出备份。"
        confirmLabel="全部清空"
        onConfirm={() => {
          clearAllHard()
          // 导入前留档里也有一份个人数据，清场时一并抹掉，别留尾巴
          clearPreImport()
          setStash(null)
          toast('已清空全部个人数据', 'info')
        }}
      />
    </Section>
  )
}

function DataAction({
  icon, title, desc, onClick, danger,
}: { icon: React.ReactNode; title: string; desc: string; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'focus-ring flex w-full items-center gap-3 rounded-xl border border-line/15 px-4 py-3 text-left transition hover:border-line/30',
        danger && 'hover:border-danger/40 hover:bg-danger/5',
      )}
    >
      <span className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
        danger ? 'bg-danger/10 text-danger' : 'bg-fg/5 text-muted',
      )}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{title}</span>
        <span className="block truncate text-[11px] text-muted">{desc}</span>
      </span>
    </button>
  )
}

/* ---------------- 快捷键 ---------------- */

function ShortcutsSection() {
  const rows = [
    { keys: '⌘ / Ctrl + K', desc: '打开全局搜索' },
    { keys: '⌘ / Ctrl + N', desc: '新建任务' },
    { keys: 'Esc', desc: '关闭弹窗' },
  ]
  return (
    <Section icon={<Keyboard className="h-4 w-4" />} title="快捷键" description="键盘优先的操作效率">
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.keys} className="flex items-center justify-between text-xs">
            <span className="text-muted">{r.desc}</span>
            <kbd className="rounded-lg border border-line/15 bg-fg/5 px-2 py-1 font-mono text-[10px] text-fg/80">{r.keys}</kbd>
          </div>
        ))}
      </div>
    </Section>
  )
}
