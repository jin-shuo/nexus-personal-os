import { Bot, Sparkles, Video, BookMarked, Wrench, Info, MonitorSmartphone } from 'lucide-react'
import { Card, CardBody, Badge, PageHeader } from '@/components/ui/primitives'

const PRINCIPLES = [
  {
    title: 'Less clutter, more clarity',
    zh: '更少杂乱，更多清晰',
    desc: '界面只为理解服务。每一个元素都要为自己占据的空间给出理由。',
  },
  {
    title: 'Less decoration, more meaning',
    zh: '更少装饰，更多意义',
    desc: '不做无意义的炫技。动效与色彩只在传达信息时出现。',
  },
  {
    title: 'Technology serves the person',
    zh: '技术服务于人',
    desc: 'AI 是辅助，不是主人。你的数据属于你，永远保存在你手里。',
  },
]

const MODULES = [
  { icon: <Bot className="h-4 w-4" />, name: 'AI 实验室', desc: '模型、Agent、Prompt 与实验的探索基地' },
  { icon: <Sparkles className="h-4 w-4" />, name: '玄学知识库', desc: '命理档案与倪师三纪，当镜子不当铁律' },
  { icon: <BookMarked className="h-4 w-4" />, name: '藏书阁', desc: '书架实拍书目与阅读入口，可自行添加、编辑、删除' },
  { icon: <Video className="h-4 w-4" />, name: '抖音注意力账本', desc: '每日观看明细与主旨解析，看清时间流向哪里' },
  { icon: <MonitorSmartphone className="h-4 w-4" />, name: '电脑用时', desc: 'ProcrastiTracker 投影，只到程序名这一层，窗口标题不记录；仅桌面版可见' },
  { icon: <Wrench className="h-4 w-4" />, name: '工具箱', desc: '本地文本处理（统计 / 清洗 / JSON / Base64）与自维护的常用站点' },
]

const STACK = ['React 18', 'TypeScript', 'Vite', 'Tailwind CSS', 'Framer Motion', 'Zustand', 'Recharts', 'Lucide']

export default function About() {
  return (
    <div className="space-y-5">
      <PageHeader title="关于 Aura" subtitle="设计理念、模块说明与数据边界" />

      {/* Hero */}
      <Card className="overflow-hidden">
        <div className="flex flex-col items-center gap-4 px-6 py-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-accent to-accent/70 shadow-lg shadow-accent/20">
            <svg viewBox="0 0 64 64" className="h-9 w-9 text-white" aria-hidden="true">
              <ellipse cx="32" cy="32" rx="20" ry="8.4" fill="none" stroke="currentColor" strokeWidth="3" transform="rotate(-28 32 32)" />
              <circle cx="49.6" cy="22.6" r="3.8" fill="#f2c66d" />
              <circle cx="32" cy="32" r="2.2" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Aura</h2>
            <p className="mt-1 font-mono text-xs text-muted">Personal Intelligence System · V1.0</p>
          </div>
          <p className="max-w-md text-sm leading-7 text-fg/80">
            Know yourself. Understand the world. Build your own future.
            <br />
            <span className="text-muted">认识自己，理解世界，构建自己的未来。</span>
          </p>
          <p className="max-w-lg text-xs leading-6 text-muted">
            Aura 不是一个笔记软件，也不是一个待办清单。它是一个以人为中心、AI 为辅助的个人数字操作系统——
            把执行、技术、注意力与知识放进同一个连贯的空间，让长期主义变得可以操作。
          </p>
        </div>
      </Card>

      {/* 设计原则 */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PRINCIPLES.map((p) => (
          <Card key={p.title}>
            <CardBody>
              <div className="flex items-center gap-2 text-accent">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold">{p.title}</span>
              </div>
              <div className="mt-2 text-sm font-medium">{p.zh}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.desc}</p>
            </CardBody>
          </Card>
        ))}
      </div>

      {/* 模块 */}
      <Card>
        <CardBody>
          <div className="mb-3.5 text-sm font-semibold">五个空间</div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m) => (
              <div key={m.name} className="flex items-start gap-3 rounded-xl bg-fg/5 p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                  {m.icon}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold">{m.name}</div>
                  <div className="mt-0.5 text-[11px] leading-tight text-muted">{m.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {/* 技术栈 */}
      <Card>
        <CardBody>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Info className="h-4 w-4 text-accent" />
            技术栈
          </div>
          <div className="flex flex-wrap gap-2">
            {STACK.map((s) => (
              <Badge key={s} className="bg-accent/10 text-accent">{s}</Badge>
            ))}
          </div>
          <div className="mt-4 space-y-1.5 text-[11px] leading-5 text-muted">
            <p>· 数据 100% 保存在本地浏览器（localStorage），不经过任何服务器</p>
            <p>· AI 实验室当前为本地模拟，未连接任何真实模型，不存储任何 API Key</p>
            <p>· 深浅色主题、移动端响应式布局与键盘快捷键开箱即用</p>
          </div>
        </CardBody>
      </Card>
    </div>
  )
}
