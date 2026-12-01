import { useRef, useState } from 'react'
import {
  User, Palette, Target, Database, FileDown, FileUp, RotateCcw,
  Trash2, Sun, Moon, Info, Keyboard,
} from 'lucide-react'
import { useAppStore } from '@/store/app'
import { useDataStore, validateData } from '@/store/data'
import { toast } from '@/store/toast'
import {
  Card, CardBody, Button, Input, Label, Select,
} from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Avatar } from '@/components/ui/avatar'
import { PageHeader } from '@/pages/MindSpace'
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
            <div className={cn('mb-2.5 h-16 rounded-lg border', t === 'light' ? 'border-black/10 bg-[#F5F6F8]' : 'border-white/10 bg-[#111318]')}>
              <div className={cn('m-2 h-4 w-20 rounded-md', t === 'light' ? 'bg-white' : 'bg-[#1C1F26]')} />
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

function DataSection() {
  const importData = useDataStore((s) => s.importData)
  const resetDemo = useDataStore((s) => s.resetDemo)
  const clearAll = useDataStore((s) => s.clearAll)
  const fileRef = useRef<HTMLInputElement>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const exportData = () => {
    const s = useDataStore.getState()
    const data = {
      version: s.version, profile: s.profile, settings: s.settings,
      thoughts: s.thoughts, journals: s.journals, moods: s.moods, lifeEvents: s.lifeEvents,
      courses: s.courses, learningRecords: s.learningRecords, mistakes: s.mistakes,
      tasks: s.tasks, projects: s.projects, goals: s.goals,
      aiModels: s.aiModels, aiModelsSeeded: s.aiModelsSeeded,
      agents: s.agents, agentsSeeded: s.agentsSeeded,
      prompts: s.prompts, promptsSeeded: s.promptsSeeded,
      experiments: s.experiments, weeklyReviews: s.weeklyReviews,
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    toast('数据已导出')
  }

  const onImportFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const raw = JSON.parse(String(reader.result))
        // 双重校验：导出器 + 结构校验
        const err = validateData(raw)
        if (err) {
          toast(`导入失败：${err}`, 'error')
          return
        }
        const err2 = importData(raw)
        if (err2) {
          toast(`导入失败：${err2}`, 'error')
          return
        }
        toast('数据已导入')
      } catch {
        toast('导入失败：文件不是有效的 JSON', 'error')
      }
    }
    reader.onerror = () => toast('读取文件失败', 'error')
    reader.readAsText(file)
  }

  return (
    <Section icon={<Database className="h-4 w-4" />} title="数据管理" description="全部数据保存在本地浏览器（localStorage）">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <DataAction
          icon={<FileDown className="h-4 w-4" />}
          title="导出数据"
          desc="下载完整 JSON 备份"
          onClick={exportData}
        />
        <DataAction
          icon={<FileUp className="h-4 w-4" />}
          title="导入数据"
          desc="从 JSON 备份恢复（会覆盖当前数据）"
          onClick={() => fileRef.current?.click()}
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
        导入前会进行结构校验（版本、必需字段），非法文件将被拒绝。建议先导出当前数据作为备份。
      </div>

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
        message="将删除全部思想、日记、任务、课程等个人记录（保留 AI 实验室的履历、工作流与 Prompt 库）。此操作无法撤销。"
        confirmLabel="全部清空"
        onConfirm={() => { clearAll(); toast('本地数据已清空', 'info') }}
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
        'focus-ring flex items-center gap-3 rounded-xl border border-line/15 px-4 py-3 text-left transition hover:border-line/30',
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
    { keys: '⌘ / Ctrl + N', desc: '快速创建（思想 / 任务 / 日记）' },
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
