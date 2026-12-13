import { useMemo, useState } from 'react'
import {
  Braces, Check, Copy, Download, ExternalLink, FileJson, Globe2, Link2,
  Pencil, Plus, RefreshCw, Search, Sparkles, Trash2, Type, Wand2, X, ArrowRightLeft,
} from 'lucide-react'
import {
  Badge, Button, Card, CardBody, CardHeader, CardTitle, Empty, PageHeader, Tabs,
} from '@/components/ui/primitives'
import { Popconfirm } from '@/components/ui/popconfirm'
import { SiteLinkDialog, type SiteDraft } from '@/components/dialogs/SiteLinkDialog'
import { useLinksStore, hostOf, normalizeUrl, type SiteLink } from '@/store/links'
import { toast } from '@/store/toast'
import {
  DEFAULT_CLEAN, base64Decode, base64Encode, cleanText, copyText,
  downloadText, formatJson, textStats, type CleanOptions, type TextStats,
} from '@/lib/textkit'
import { cn } from '@/lib/utils'

type Tab = 'text' | 'sites'

export default function Tools() {
  const [tab, setTab] = useState<Tab>('text')
  const linkCount = useLinksStore((s) => s.links.length)

  return (
    <div className="space-y-5">
      <PageHeader
        title="工具箱"
        subtitle="本地文本处理 + 常用站点 —— 每个按钮都会真的算出结果，不联网也能用"
      />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'text', label: '文本工具' },
          { key: 'sites', label: '常用站点', count: linkCount },
        ]}
      />
      {tab === 'text' ? <TextPanel /> : <SitesPanel />}
    </div>
  )
}

/* ================= 文本工具 ================= */

const SAMPLE = `NEXUS 工具箱
第一行  有  多余空格
第一行  有  多余空格

最后一行`
const INDENT = 2

function TextPanel() {
  const [input, setInput] = useState('')
  const [output, setOutput] = useState('')
  const [stats, setStats] = useState<TextStats | null>(null)
  const [error, setError] = useState('')
  const [cleanOpts, setCleanOpts] = useState<CleanOptions>(DEFAULT_CLEAN)
  const [lastLabel, setLastLabel] = useState('')

  const reset = () => {
    setOutput('')
    setStats(null)
    setError('')
    setLastLabel('')
  }

  const apply = (label: string, text: string) => {
    setStats(null)
    setError('')
    setOutput(text)
    setLastLabel(label)
  }

  const fail = (msg: string, label: string) => {
    setOutput('')
    setStats(null)
    setError(msg)
    setLastLabel(label)
  }

  const runStats = () => {
    if (!input.trim()) { fail('先粘一段文字进来', '字数统计'); return }
    setStats(textStats(input))
    setOutput('')
    setError('')
    setLastLabel('字数统计')
  }

  const runClean = () => {
    if (!input.trim()) { fail('先粘一段文字进来', '文本清洗'); return }
    const out = cleanText(input, cleanOpts)
    if (!out) { fail('清洗后什么都不剩了，检查一下筛选条件', '文本清洗'); return }
    apply('文本清洗', out)
    toast(`清洗完成 · ${out.split('\n').length} 行`)
  }

  const runJson = (mode: 'pretty' | 'minify') => {
    const label = mode === 'pretty' ? 'JSON 美化' : 'JSON 压缩'
    const r = formatJson(input, mode, INDENT)
    if (!r.ok) { fail(r.error, label); return }
    apply(label, r.out)
    toast(`${label}完成 · ${r.out.length} 字符`)
  }

  const runEncode = () => {
    if (!input) { fail('内容为空', 'Base64 编码'); return }
    apply('Base64 编码', base64Encode(input))
    toast('已编码')
  }

  const runDecode = () => {
    const r = base64Decode(input)
    if (!r.ok) { fail(r.error, 'Base64 解码'); return }
    apply('Base64 解码', r.out)
    toast('已解码')
  }

  const doCopy = async () => {
    const ok = await copyText(output)
    toast(ok ? '已复制到剪贴板' : '复制失败，手动选中吧', ok ? 'success' : 'error')
  }

  const doDownload = () => {
    if (!output) return
    const ext = lastLabel.includes('JSON') ? 'json' : 'txt'
    const mime = ext === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8'
    const stamp = new Date().toISOString().slice(0, 10)
    downloadText(`nexus-${ext === 'json' ? 'json' : 'text'}-${stamp}.${ext}`, output, mime)
    toast('已开始下载')
  }

  const toggleOpt = (key: keyof CleanOptions) =>
    setCleanOpts((o) => ({ ...o, [key]: !o[key] }))

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Type className="h-4 w-4 text-accent" />
            输入
          </CardTitle>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => { setInput(SAMPLE); reset() }}
              className="focus-ring rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/5 hover:text-fg"
            >
              填入示例
            </button>
            <button
              onClick={() => { setInput(''); reset() }}
              className="focus-ring rounded-lg px-2 py-1 text-[11px] text-muted transition-colors hover:bg-fg/5 hover:text-fg"
            >
              清空
            </button>
          </div>
        </CardHeader>
        <CardBody className="space-y-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="把要处理的文字粘进来…"
            spellCheck={false}
            className="focus-ring min-h-[160px] w-full resize-y rounded-xl border border-line/15 bg-card/60 px-3.5 py-3 font-mono text-[12.5px] leading-6 text-fg outline-none placeholder:text-muted/60"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="secondary" onClick={runStats}>
              <Type className="h-3.5 w-3.5" />字数统计
            </Button>
            <Button size="sm" variant="secondary" onClick={runClean}>
              <Wand2 className="h-3.5 w-3.5" />清洗
            </Button>
            <Button size="sm" variant="secondary" onClick={() => runJson('pretty')}>
              <Braces className="h-3.5 w-3.5" />JSON 美化
            </Button>
            <Button size="sm" variant="secondary" onClick={() => runJson('minify')}>
              <FileJson className="h-3.5 w-3.5" />JSON 压缩
            </Button>
            <Button size="sm" variant="secondary" onClick={runEncode}>
              <ArrowRightLeft className="h-3.5 w-3.5" />Base64 编码
            </Button>
            <Button size="sm" variant="secondary" onClick={runDecode}>
              <ArrowRightLeft className="h-3.5 w-3.5" />Base64 解码
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 border-t border-line/10 pt-3">
            <span className="mr-1 text-[10px] text-muted/70">清洗规则</span>
            {([
              ['trimLines', '去行尾空格'],
              ['dropEmpty', '去空行'],
              ['dedupe', '去重复行'],
              ['sortLines', '按字排序'],
              ['collapseSpaces', '合并空格'],
            ] as [keyof CleanOptions, string][]).map(([key, label]) => (
              <button
                key={key}
                onClick={() => toggleOpt(key)}
                className={cn(
                  'focus-ring inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition-colors',
                  cleanOpts[key]
                    ? 'border-accent/30 bg-accent/10 text-accent'
                    : 'border-line/15 text-muted hover:bg-fg/5',
                )}
              >
                {cleanOpts[key] && <Check className="h-2.5 w-2.5" />}
                {label}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {(output || stats || error) && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent" />
              结果
              {lastLabel && <Badge className="bg-accent/10 text-accent">{lastLabel}</Badge>}
            </CardTitle>
            <div className="flex flex-wrap items-center gap-1.5">
              {output && (
                <>
                  <Button size="sm" variant="secondary" onClick={doCopy}>
                    <Copy className="h-3.5 w-3.5" />复制
                  </Button>
                  <Button size="sm" variant="secondary" onClick={doDownload}>
                    <Download className="h-3.5 w-3.5" />下载
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => { setInput(output); reset(); toast('结果已放回输入框') }}>
                    <RefreshCw className="h-3.5 w-3.5" />放回输入
                  </Button>
                </>
              )}
              <button
                onClick={reset}
                className="focus-ring rounded-lg p-1.5 text-muted transition-colors hover:bg-fg/5 hover:text-fg"
                title="清除结果"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </CardHeader>
          <CardBody className="space-y-3">
            {error && (
              <p className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-xs leading-5 text-danger">{error}</p>
            )}
            {stats && (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {([
                  ['字符数', stats.chars],
                  ['不含空白', stats.charsNoSpace],
                  ['汉字', stats.han],
                  ['英文词', stats.words],
                  ['行数', stats.lines],
                  ['非空行', stats.nonEmptyLines],
                  ['去重后行', stats.uniqueLines],
                  ['段落', stats.paragraphs],
                ] as [string, number][]).map(([label, v]) => (
                  <div key={label} className="rounded-xl border border-line/10 bg-fg/[0.02] px-3 py-2">
                    <div className="font-mono text-base font-semibold tabular-nums">{v}</div>
                    <div className="mt-0.5 text-[10px] text-muted">{label}</div>
                  </div>
                ))}
                <div className="col-span-2 rounded-xl border border-line/10 bg-accent/[0.05] px-3 py-2 sm:col-span-4">
                  <div className="text-[11px] text-muted">
                    按每分钟 400 字估算，读完大约
                    <span className="mx-1 font-mono font-semibold text-accent">
                      {stats.readingMinutes < 1 ? '<1' : stats.readingMinutes}
                    </span>
                    分钟
                  </div>
                </div>
              </div>
            )}
            {output && (
              <textarea
                value={output}
                readOnly
                spellCheck={false}
                className="min-h-[140px] w-full resize-y rounded-xl border border-line/15 bg-fg/[0.02] px-3.5 py-3 font-mono text-[12.5px] leading-6 text-fg outline-none"
              />
            )}
          </CardBody>
        </Card>
      )}
    </div>
  )
}

/* ================= 常用站点 ================= */

function SitesPanel() {
  const links = useLinksStore((s) => s.links)
  const addLink = useLinksStore((s) => s.addLink)
  const updateLink = useLinksStore((s) => s.updateLink)
  const removeLink = useLinksStore((s) => s.removeLink)
  const restorePresets = useLinksStore((s) => s.restorePresets)

  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<SiteLink | null>(null)

  const groups = useMemo(() => {
    const set = new Set<string>()
    for (const l of links) if (l.group) set.add(l.group)
    return [...set].sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'))
  }, [links])

  const q = query.trim().toLowerCase()
  const filtered = useMemo(
    () => links.filter((l) => {
      if (group && l.group !== group) return false
      if (!q) return true
      return [l.name, l.url, l.note, l.group].some((v) => v.toLowerCase().includes(q))
    }),
    [links, q, group],
  )

  const save = (draft: SiteDraft) => {
    if (editing) {
      updateLink(editing.id, draft)
      toast('站点已保存')
    } else {
      addLink(draft)
      toast('站点已添加')
    }
  }

  const remove = (l: SiteLink) => {
    removeLink(l.id)
    toast(`已删除：${l.name}`, 'info', {
      label: '撤销',
      onClick: () => addLink({ name: l.name, url: l.url, group: l.group, note: l.note }),
    })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted/60" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜名称、域名或备注…"
            className="focus-ring w-full rounded-xl border border-line/15 bg-card/60 py-2.5 pl-9 pr-3 text-sm text-fg placeholder:text-muted/60"
          />
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />新建站点
        </Button>
      </div>

      {(groups.length > 0 || group) && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setGroup('')}
            className={cn(
              'focus-ring rounded-full border px-2.5 py-1 text-[11px] transition-colors',
              group === '' ? 'border-accent/30 bg-accent/10 text-accent' : 'border-line/15 text-muted hover:bg-fg/5',
            )}
          >
            全部 <span className="opacity-60">{links.length}</span>
          </button>
          {groups.map((g) => (
            <button
              key={g}
              onClick={() => setGroup(g === group ? '' : g)}
              className={cn(
                'focus-ring rounded-full border px-2.5 py-1 text-[11px] transition-colors',
                group === g ? 'border-accent/30 bg-accent/10 text-accent' : 'border-line/15 text-muted hover:bg-fg/5',
              )}
            >
              {g} <span className="opacity-60">{links.filter((l) => l.group === g).length}</span>
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<Globe2 className="h-5 w-5" />}
            title={links.length === 0 ? '还没有站点' : '没有匹配的站点'}
            description={links.length === 0 ? '把常去的地方收进来，下次一点就到' : '换个关键词试试'}
            action={
              links.length === 0 ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => setCreating(true)}><Plus className="h-3.5 w-3.5" />新建站点</Button>
                  <Button size="sm" variant="secondary" onClick={() => { restorePresets(); toast('已放回预置站点') }}>
                    <Sparkles className="h-3.5 w-3.5" />放回预置
                  </Button>
                </div>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((l) => (
            <Card key={l.id} className="group">
              <CardBody className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-[11px] font-semibold uppercase text-accent">
                  {(l.name.match(/[A-Za-z\u4e00-\u9fa5]/)?.[0] ?? '·')}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <a
                      href={normalizeUrl(l.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring truncate rounded text-sm font-medium transition-colors hover:text-accent"
                      title={l.url}
                    >
                      {l.name}
                    </a>
                    {l.group && <Badge className="shrink-0">{l.group}</Badge>}
                  </div>
                  <a
                    href={normalizeUrl(l.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted transition-colors hover:text-fg"
                    title={l.url}
                  >
                    <Link2 className="h-3 w-3" />
                    {hostOf(l.url)}
                    <ExternalLink className="h-2.5 w-2.5 opacity-0 transition-opacity group-hover:opacity-60" />
                  </a>
                  {l.note && <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-muted/85">{l.note}</p>}
                </div>
                <div className="flex shrink-0 gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <button
                    onClick={() => setEditing(l)}
                    className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                    title="编辑"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <Popconfirm message={`确定删除「${l.name}」吗？`} onConfirm={() => remove(l)}>
                    <button
                      className="focus-ring rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                      title="删除"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Popconfirm>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[10px] leading-5 text-muted/60">
        <Globe2 className="h-3 w-3 shrink-0" />
        站点存在本机分开的存储里（nexus-links），导出的主数据不含这些书签。
      </p>

      {(creating || editing) && (
        <SiteLinkDialog
          link={editing}
          groups={groups}
          onClose={() => { setCreating(false); setEditing(null) }}
          onSave={save}
          onDelete={editing ? () => remove(editing) : undefined}
        />
      )}
    </div>
  )
}
