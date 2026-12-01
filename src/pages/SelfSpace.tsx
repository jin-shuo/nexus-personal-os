import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Plus, Trash2, Pencil, NotebookPen, RefreshCw, Archive } from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { JournalEntry } from '@/types'
import {
  Card, CardBody, Button, Input, Textarea, Label, Empty,
} from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { Markdown } from '@/lib/markdown'
import { PageHeader } from '@/pages/MindSpace'
import { cn, uid, todayStr, excerpt } from '@/lib/utils'
import { archiveJournalLatest, archiveJournals, getArchiveDay, type ArchiveDay } from '@/lib/archive'

/**
 * 自我空间 —— 目前只保留「日记」一件事。
 *
 * 原先这里有每日打卡、情绪趋势、日记、人生时间线四个页签（2026-11-29 精简）。
 * 打卡/趋势/时间线的数据仍完整保留在 localStorage（moods、lifeEvents 等集合），
 * 只撤掉了界面入口；将来想恢复，重新加回页签即可，数据不会丢。
 */
export default function SelfSpace() {
  const journals = useDataStore((s) => s.journals)
  const syncArchiveJournals = useDataStore((s) => s.syncArchiveJournals)

  /**
   * 每日归档自动补齐：归档里有、localStorage 里没有的日期，自动补成日记。
   *
   * 触发时机刻意放在页面挂载时而不是构建时——日记存在用户浏览器里，
   * 构建机碰不到；只有等页面跑起来，才知道用户手上缺哪几天。
   * 归档数据本身在 bundle 里（src/data/diary/*.md），随站点一起更新，
   * 所以第二天打开就能看到前一天的新归档。
   *
   * 传全部归档条目进去，具体「补 / 换 / 跳过」由 store 判断：
   * 用户手写的日记不碰，内置示例换成真归档，用户删过的不再补回。
   */
  useEffect(() => {
    const n = syncArchiveJournals(archiveJournals)
    if (n > 0) toast(`已从每日归档补充 ${n} 篇日记`, 'info')
    // 只在挂载时跑一次：journals 变化不应触发重复补齐
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const manualSync = () => {
    const n = syncArchiveJournals(archiveJournals)
    toast(n > 0 ? `已补充 ${n} 篇日记` : '归档里的日记都已在册', 'info')
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="自我空间"
        subtitle="日记与只属于自己的记录 —— 每日归档自动沉淀，你也随时手写"
      />
      <JournalPanel onSync={manualSync} syncable={archiveJournals.length > 0} />
    </div>
  )
}

/* ---------------- 日记 ---------------- */

function JournalPanel({ onSync, syncable }: { onSync: () => void; syncable: boolean }) {
  const journals = useDataStore((s) => s.journals)
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const removeItem = useDataStore((s) => s.removeItem)
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<JournalEntry | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<JournalEntry | null>(null)

  // 输入框用即时值，筛选走 deferred，避免每敲一键都阻塞输入
  const deferredQuery = useDeferredValue(query)

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase()
    return [...journals]
      .filter((j) => !q || j.title.toLowerCase().includes(q) || j.content.toLowerCase().includes(q))
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [journals, deferredQuery])

  const archivedCount = journals.filter((j) => j.source === 'archive').length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="搜索日记…"
          className="max-w-xs flex-1"
        />
        {syncable && (
          <button
            onClick={onSync}
            title={`从每日归档补齐（归档最新 ${archiveJournalLatest}）`}
            className="focus-ring flex items-center gap-1.5 rounded-xl border border-line/10 px-3 py-2 text-[11px] text-muted transition-colors hover:bg-fg/[0.04] hover:text-fg"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            同步归档
          </button>
        )}
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />写日记</Button>
        </div>
      </div>

      {archivedCount > 0 && (
        <p className="flex items-center gap-1.5 text-[11px] text-muted/80">
          <Archive className="h-3.5 w-3.5" />
          其中 {archivedCount} 篇来自每日归档自动沉淀，其余为你手写
        </p>
      )}

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<NotebookPen className="h-5 w-5" />}
            title={query ? '没有匹配的日记' : '日记本还是空的'}
            description={query ? '换个关键词试试' : '把今天写下来——写给未来的自己'}
            action={!query && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />写第一篇</Button>}
          />
        </Card>
      ) : (
        /* items-start：归档日记与手写日记长度差异极大，
            网格默认会让同一行的卡片等高，短的那张会被拉出大片空白。 */
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {filtered.map((j) => (
            <JournalCard key={j.id} entry={j} onEdit={() => setEditing(j)} onDelete={() => setConfirmDelete(j)} />
          ))}
        </div>
      )}

      {(editing || creating) && (
        <JournalDialog
          entry={editing}
          onClose={() => { setEditing(null); setCreating(false) }}
        />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除日记「${confirmDelete?.title}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('journals', confirmDelete.id)
            toast('日记已删除', 'info')
          }
        }}
      />
    </div>
  )
}

/**
 * 归档来源的日记：按归档的结构化数据富呈现。
 *
 * 每日归档页并入这里后，分类标签、星级、分组小标题这些信息不能丢——
 * 归档 md 里本来就有，只是纯文本流读不出来。
 */
function ArchiveEntryView({ day, expanded }: { day: ArchiveDay; expanded: boolean }) {
  return (
    <div className="mt-2.5 space-y-3">
      {day.index.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {day.index.map((line, i) => (
            <span key={i} className="rounded-full bg-fg/[0.05] px-2 py-0.5 text-[10px] text-muted">{line}</span>
          ))}
        </div>
      )}
      {day.groups.map((g, gi) => {
        const isAdvice = g.title === '建议'
        if (!expanded && gi > 0) return null
        return (
          <section
            key={gi}
            className={isAdvice ? 'rounded-xl border-l-2 border-accent/60 bg-accent/[0.045] px-3 py-2.5' : ''}
          >
            {g.title && (
              <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold leading-5 text-fg">
                {g.no > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-fg/[0.07] px-1 text-[9px] font-medium text-muted">
                    {g.no}
                  </span>
                )}
                {g.title}
              </h4>
            )}
            <div className="space-y-1.5">
              {g.items.map((item, i) => (
                <div key={i} className="flex gap-2">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent/70" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] leading-6 text-fg/90">{item.text}</p>
                    {(item.category || item.stars > 0) && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {item.category && (
                          <span className="rounded-full bg-fg/[0.06] px-1.5 py-px text-[10px] leading-4 text-muted">{item.category}</span>
                        )}
                        {item.stars > 0 && (
                          <span className="text-[10px] leading-4 tracking-tight text-amber-500/80" title={`重要度 ${item.stars}/5`}>
                            {'★'.repeat(Math.min(item.stars, 5))}
                            <span className="text-fg/15">{'★'.repeat(Math.max(0, 5 - item.stars))}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function JournalCard({ entry, onEdit, onDelete }: { entry: JournalEntry; onEdit: () => void; onDelete: () => void }) {
  const [expanded, setExpanded] = useState(false)
  // 归档来源的日记查结构化数据；手写日记没有对应归档
  const archiveDay = entry.source === 'archive' ? getArchiveDay(entry.date) : null

  return (
    <Card>
      <CardBody>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] text-muted">{entry.date}</span>
              <h3 className="truncate font-semibold">{entry.title}</h3>
              {entry.source === 'archive' && (
                <span className="shrink-0 rounded-full bg-accent/10 px-1.5 py-px text-[10px] text-accent">归档</span>
              )}
            </div>

            {archiveDay ? (
              <>
                <ArchiveEntryView day={archiveDay} expanded={expanded} />
                {archiveDay.count > 0 && (
                  <p className="mt-2 text-[10px] text-muted/70">
                    {archiveDay.week} · 共 {archiveDay.count} 条
                    {archiveDay.groups.filter((g) => g.title).length > 0 &&
                      ` · ${archiveDay.groups.filter((g) => g.title).length} 个分组`}
                  </p>
                )}
              </>
            ) : (
              /* 手写日记：折叠时只输出纯文本，解析 Markdown 会为每篇生成几十上百个
                  React 节点，全文解析正是日记页卡顿的主因。 */
              <div className={cn('mt-2 text-xs leading-6 text-muted', !expanded && 'line-clamp-4')}>
                {expanded ? <Markdown text={entry.content} /> : <p>{excerpt(entry.content, 400)}</p>}
              </div>
            )}
          </div>
          <div className="flex shrink-0 gap-0.5">
            <button onClick={onEdit} className="rounded-lg p-1.5 text-muted transition-colors hover:bg-fg/10 hover:text-fg" title="编辑">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button onClick={onDelete} className="rounded-lg p-1.5 text-muted transition-colors hover:bg-danger/10 hover:text-danger" title="删除">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        {(archiveDay ? archiveDay.count > 1 : entry.content.length > 200) && (
          <button onClick={() => setExpanded(!expanded)} className="mt-2 text-[11px] text-accent hover:underline">
            {expanded ? '收起' : '展开全文'}
          </button>
        )}
      </CardBody>
    </Card>
  )
}

function JournalDialog({ entry, onClose }: { entry: JournalEntry | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(entry?.title ?? '')
  const [content, setContent] = useState(entry?.content ?? '')
  const [date, setDate] = useState(entry?.date ?? todayStr())
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    if (!content.trim()) { setError('内容不能为空'); return }
    if (entry) {
      updateItem('journals', entry.id, { title: title.trim(), content: content.trim(), date })
      toast('日记已更新')
    } else {
      addItem('journals', { id: uid(), title: title.trim(), content: content.trim(), date, createdAt: new Date().toISOString() })
      toast('日记已保存')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={entry ? '编辑日记' : '写日记'}
      width="max-w-xl"
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-[1fr_160px] gap-3">
          <div>
            <Label>标题 *</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="今天的关键词" />
          </div>
          <div>
            <Label>日期</Label>
            <Input type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        <div>
          <Label>内容（支持 Markdown） *</Label>
          <Textarea value={content} onChange={(e) => { setContent(e.target.value); setError('') }} placeholder="今天发生了什么？感受如何？" className="min-h-[220px]" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
