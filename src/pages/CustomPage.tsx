import { PageHeader, Card, Button } from '@/components/ui/primitives'
import { Markdown } from '@/lib/markdown'
import { useDiyStore } from '@/store/diy'
import { useAppStore } from '@/store/app'
import { Pencil } from 'lucide-react'

/** 用户自建模块页：内容用 Markdown 渲染，页头可跳去设置里编辑 */
export default function CustomPage({ pageKey }: { pageKey: string }) {
  const mod = useDiyStore((s) => s.modules.find((m) => m.key === pageKey))
  const setPage = useAppStore((s) => s.setPage)

  if (!mod) {
    return (
      <div className="space-y-5">
        <PageHeader title="自定义模块" subtitle="这个模块已被删除或改名" />
        <Card className="p-6 text-sm text-muted">
          找不到这个模块的内容。请到「设置 → 界面 DIY」检查。
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${mod.icon} ${mod.label}`}
        subtitle="我的自定义模块 · 内容可随时在设置里修改"
        action={
          <Button variant="ghost" onClick={() => setPage('settings')}>
            <Pencil className="h-4 w-4" />
            编辑模块
          </Button>
        }
      />
      <Card className="p-5 sm:p-6">
        {mod.content.trim() ? (
          <Markdown text={mod.content} />
        ) : (
          <p className="text-sm text-muted">这个模块还没有内容。到「设置 → 界面 DIY」写点什么吧。</p>
        )}
      </Card>
    </div>
  )
}
