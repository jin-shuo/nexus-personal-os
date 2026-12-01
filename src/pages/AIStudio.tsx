import { useEffect, useMemo, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Plus, Trash2, Pencil, Copy, Bot, Cpu, Sparkles, FlaskConical, Play,
  ShieldAlert, Check, Loader2, RotateCcw, Search, Boxes, Info, Compass, AlertCircle, Github,
} from 'lucide-react'
import { useDataStore } from '@/store/data'
import { toast } from '@/store/toast'
import type { PromptTemplate, Experiment, ExperimentStatus, AIModel, AIModelStatus, AgentWorkflow } from '@/types'
import {
  Card, CardBody, Button, Input, Textarea, Select, Label, Badge, Empty, Tabs,
} from '@/components/ui/primitives'
import { Dialog, ConfirmDialog } from '@/components/ui/dialog'
import { PageHeader } from '@/pages/MindSpace'
import {
  cn, uid, todayStr, fmtDate, relativeTime,
  experimentStatusMeta, aiModelStatusMeta, aiModelStatusOrder,
} from '@/lib/utils'

type Tab = 'models' | 'agents' | 'prompts' | 'experiments'

export default function AIStudio() {
  const [tab, setTab] = useState<Tab>('models')
  return (
    <div className="space-y-5">
      <PageHeader
        title="AI 实验室"
        subtitle="用过的 AI、Agent、Prompt 与实验的沉淀地"
      />

      {/* 本地履历声明 */}
      <Card className="border-amber-500/25 bg-amber-500/5 dark:bg-amber-400/10">
        <CardBody className="flex items-start gap-3 py-3.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div className="text-xs leading-relaxed text-fg/80">
            <span className="font-semibold">本地履历模式：</span>
            这里记录的是用过哪些 AI、怎么接的、踩过哪些坑——不是实时连接。
            数据只存在你的浏览器里，不收集、不存储任何 API Key。
          </div>
        </CardBody>
      </Card>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'models', label: '使用过的 AI' },
          { key: 'agents', label: 'Agent 工作流' },
          { key: 'prompts', label: 'Prompt 库' },
          { key: 'experiments', label: '实验记录' },
        ]}
      />

      {tab === 'models' && <ModelsPanel />}
      {tab === 'agents' && <AgentsPanel />}
      {tab === 'prompts' && <PromptsPanel />}
      {tab === 'experiments' && <ExperimentsPanel />}
    </div>
  )
}

/* ---------------- 使用过的 AI（履历库） ---------------- */

function ModelsPanel() {
  const models = useDataStore((s) => s.aiModels)
  const removeModel = useDataStore((s) => s.removeModel)
  const restoreExampleModels = useDataStore((s) => s.restoreExampleModels)
  const [query, setQuery] = useState('')
  const [viewing, setViewing] = useState<AIModel | null>(null)
  const [creating, setCreating] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<AIModel | null>(null)

  const q = query.trim().toLowerCase()

  // 搜索覆盖「名称 / 厂商 / 简介 / 用法 / 模型名 / 标签 / 踩坑」——
  // 记忆库里最值得被搜到的其实是踩坑关键词（errno、白嫖、限额…）
  const filtered = useMemo(() => {
    if (!q) return models
    return models.filter((m) =>
      [m.name, m.vendor, m.description, m.usage, m.config?.modelName ?? '', ...m.tags, ...m.pitfalls]
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [models, q])

  // 按档位分组，组内保持数组顺序（addItem 是前插，新收录的自然排在组首）
  const groups = useMemo(
    () =>
      aiModelStatusOrder
        .map((status) => ({ status, items: filtered.filter((m) => m.status === status) }))
        .filter((g) => g.items.length > 0),
    [filtered],
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[180px] max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜名称、用法、踩坑…"
            className="pl-9"
          />
        </div>
        <Button className="ml-auto" onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />
          收录一个 AI
        </Button>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<Cpu className="h-5 w-5" />}
            title={q ? '没有匹配的 AI' : '履历库还是空的'}
            description={
              q
                ? `没有找到与「${query}」相关的内容`
                : '把用过的 AI 记下来：用它做什么、怎么接的、踩过哪些坑'
            }
            action={
              q ? undefined : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button onClick={() => setCreating(true)}>
                    <Plus className="h-4 w-4" />
                    收录第一个
                  </Button>
                  <Button variant="secondary" onClick={restoreExampleModels}>
                    <RotateCcw className="h-4 w-4" />
                    载入示例履历
                  </Button>
                </div>
              )
            }
          />
        </Card>
      ) : (
        groups.map(({ status, items }) => {
          const meta = aiModelStatusMeta[status]
          return (
            <section key={status} className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('h-2 w-2 rounded-full', meta.dot)} />
                <h2 className="text-sm font-semibold">{meta.label}</h2>
                <span className="text-[11px] text-muted">{items.length}</span>
                <span className="hidden text-[11px] text-muted/70 sm:inline">· {meta.hint}</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((m) => (
                  <ModelCard key={m.id} model={m} onOpen={() => setViewing(m)} />
                ))}
              </div>
            </section>
          )
        })
      )}

      {viewing && (
        <ModelDialog
          model={viewing}
          onClose={() => setViewing(null)}
          onDelete={() => {
            setConfirmDelete(viewing)
            setViewing(null)
          }}
        />
      )}
      {creating && <ModelDialog model={null} onClose={() => setCreating(false)} />}

      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定从履历中删除「${confirmDelete?.name ?? ''}」吗？用法、流程与踩坑记录会一起删除。`}
        onConfirm={() => {
          if (!confirmDelete) return
          removeModel(confirmDelete.id)
          toast('已删除这条履历', 'info')
        }}
      />
    </div>
  )
}

function ModelCard({ model, onOpen }: { model: AIModel; onOpen: () => void }) {
  const meta = aiModelStatusMeta[model.status]
  return (
    <Card hover onClick={onOpen} className="group flex flex-col">
      <CardBody className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Cpu className="h-5 w-5" />
          </div>
          <Badge className={meta.badge}>{meta.label}</Badge>
        </div>

        {/* 名称独占一行、厂商单独下一行：两者挤同一行时长名字会被压成省略号 */}
        <h3 className="mt-3 min-w-0 truncate font-semibold leading-6 group-hover:text-accent">{model.name}</h3>
        <p className="truncate text-[11px] text-muted">{model.vendor}</p>
        <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">{model.description}</p>
        <p className="mt-2 line-clamp-2 text-xs leading-5 text-fg/75">
          <span className="text-muted/70">用法 · </span>
          {model.usage || '—'}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {model.tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">{t}</span>
          ))}
          {model.local && (
            <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] text-emerald-600 dark:text-emerald-400">
              <Boxes className="h-3 w-3" />本地运行
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center gap-1.5 border-t border-line/10 pt-2.5 text-[10px] text-muted/70">
          <span>{model.flow.length} 步流程</span>
          <span>·</span>
          <span>{model.pitfalls.length} 条踩坑</span>
          {model.config?.modelName && (
            <span className="ml-auto max-w-[45%] truncate font-mono">{model.config.modelName}</span>
          )}
        </div>
      </CardBody>
    </Card>
  )
}

function ModelDialog({
  model, onClose, onDelete,
}: { model: AIModel | null; onClose: () => void; onDelete?: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [mode, setMode] = useState<'view' | 'edit'>(model ? 'view' : 'edit')
  // 读 store 里的最新对象，避免编辑保存后详情还显示旧值
  const live = useDataStore((s) => (model ? s.aiModels.find((m) => m.id === model.id) : null)) ?? model

  const [name, setName] = useState(live?.name ?? '')
  const [vendor, setVendor] = useState(live?.vendor ?? '')
  const [status, setStatus] = useState<AIModelStatus>(live?.status ?? 'tried')
  const [description, setDescription] = useState(live?.description ?? '')
  const [usage, setUsage] = useState(live?.usage ?? '')
  const [flow, setFlow] = useState((live?.flow ?? []).join('\n'))
  const [pitfalls, setPitfalls] = useState((live?.pitfalls ?? []).join('\n'))
  const [tags, setTags] = useState((live?.tags ?? []).join(', '))
  const [local, setLocal] = useState(live?.local ?? false)
  const [baseUrl, setBaseUrl] = useState(live?.config?.baseUrl ?? '')
  const [modelName, setModelName] = useState(live?.config?.modelName ?? '')
  const [note, setNote] = useState(live?.config?.note ?? '')
  const [error, setError] = useState('')

  const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)

  const save = () => {
    if (!name.trim()) {
      setError('名称不能为空')
      return
    }
    const cfg = { baseUrl: baseUrl.trim(), modelName: modelName.trim(), note: note.trim() }
    const patch = {
      name: name.trim(),
      vendor: vendor.trim(),
      status,
      description: description.trim(),
      usage: usage.trim(),
      flow: lines(flow),
      pitfalls: lines(pitfalls),
      tags: tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      local,
      updatedAt: new Date().toISOString(),
      // 三个输入框全空 → 写 undefined，等于清除接入信息
      config: cfg.baseUrl || cfg.modelName || cfg.note ? cfg : undefined,
    }

    if (model) {
      updateItem('aiModels', model.id, patch)
      toast('履历已更新')
      setMode('view')
    } else {
      addItem('aiModels', { id: uid(), ...patch })
      toast('已收录')
      onClose()
    }
  }

  const meta = live ? aiModelStatusMeta[live.status] : null

  return (
    <Dialog
      open
      onClose={onClose}
      title={mode === 'view' ? (live?.name ?? '') : model ? '编辑 AI 履历' : '收录一个 AI'}
      description={
        mode === 'view'
          ? `${meta?.label ?? ''} · ${live?.vendor || '未填厂商'}${live?.config?.modelName ? ` · ${live.config.modelName}` : ''}`
          : '只记录用法与接入地址，不保存 API Key'
      }
      width="max-w-2xl"
      footer={
        mode === 'view' ? (
          <>
            <Button variant="danger" onClick={onDelete}>
              <Trash2 className="h-3.5 w-3.5" />
              删除
            </Button>
            <div className="flex-1" />
            <Button variant="secondary" onClick={() => setMode('edit')}>
              <Pencil className="h-3.5 w-3.5" />
              编辑
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={() => (model ? setMode('view') : onClose())}>取消</Button>
            <Button onClick={save}>保存</Button>
          </>
        )
      }
    >
      {mode === 'view' && live && meta && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={meta.badge}>{meta.label}</Badge>
            <span className="text-xs text-muted">{live.vendor}</span>
            {live.local && (
              <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">本地运行</Badge>
            )}
            {live.tags.map((t) => (
              <span key={t} className="rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">#{t}</span>
            ))}
          </div>

          <DetailSection icon={<Info className="h-3.5 w-3.5" />} title="简介">
            <p className="text-sm leading-6 text-fg/80">{live.description || '—'}</p>
          </DetailSection>

          <DetailSection icon={<Compass className="h-3.5 w-3.5" />} title="我的用法">
            <p className="text-sm leading-6 text-fg/80">{live.usage || '—'}</p>
          </DetailSection>

          <DetailSection icon={<Play className="h-3.5 w-3.5" />} title="使用流程">
            {live.flow.length > 0 ? (
              <ol className="space-y-2">
                {live.flow.map((s, i) => (
                  <li key={i} className="flex gap-2.5 text-xs leading-5 text-fg/80">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[10px] font-semibold text-accent">
                      {i + 1}
                    </span>
                    <span>{s}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-xs text-muted">还没有记录流程，点右下角「编辑」补上</p>
            )}
          </DetailSection>

          <DetailSection icon={<Cpu className="h-3.5 w-3.5" />} title="接入方式">
            {live.config ? (
              <div className="space-y-1.5 rounded-xl bg-fg/5 px-3.5 py-3 font-mono text-[11px] leading-5">
                {/* 只有备注、没有地址时不再硬撑两行 "—"，空行只会让信息更稀 */}
                {(live.config.baseUrl || live.config.modelName) && (
                  <>
                    {live.config.baseUrl && (
                      <div className="flex gap-2">
                        <span className="shrink-0 text-muted">接入地址</span>
                        <span className="break-all text-fg/80">{live.config.baseUrl}</span>
                      </div>
                    )}
                    {live.config.modelName && (
                      <div className="flex gap-2">
                        <span className="shrink-0 text-muted">模型名</span>
                        <span className="break-all text-fg/80">{live.config.modelName}</span>
                      </div>
                    )}
                  </>
                )}
                {live.config.note && <div className="font-sans text-muted">{live.config.note}</div>}
              </div>
            ) : (
              <p className="text-xs text-muted">未记录接入信息</p>
            )}
          </DetailSection>

          <DetailSection icon={<AlertCircle className="h-3.5 w-3.5" />} title="踩坑心得">
            {live.pitfalls.length > 0 ? (
              <ul className="space-y-1.5">
                {live.pitfalls.map((p, i) => (
                  <li key={i} className="flex gap-2 rounded-xl bg-amber-500/5 px-3 py-2 text-xs leading-5 text-fg/80">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">还没有记录踩坑</p>
            )}
          </DetailSection>

          <p className="text-[10px] text-muted/60">最近更新 {relativeTime(live.updatedAt)}</p>
        </div>
      )}

      {mode === 'edit' && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_140px]">
            <div>
              <Label>名称 *</Label>
              <Input
                value={name}
                onChange={(e) => { setName(e.target.value); setError('') }}
                placeholder="WorkBuddy / 即梦 / Ollama"
              />
            </div>
            <div>
              <Label>厂商 / 来源</Label>
              <Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="腾讯 · 智能体工作台" />
            </div>
            <div>
              <Label>档位</Label>
              <Select value={status} onChange={(e) => setStatus(e.target.value as AIModelStatus)}>
                {aiModelStatusOrder.map((s) => (
                  <option key={s} value={s}>{aiModelStatusMeta[s].label}</option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <Label>简介（这是什么）</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="min-h-[64px]"
              placeholder="一句话说清它是什么形态的产品"
            />
          </div>

          <div>
            <Label>我的用法（拿它做什么）</Label>
            <Textarea
              value={usage}
              onChange={(e) => setUsage(e.target.value)}
              className="min-h-[72px]"
              placeholder="具体到场景：长文档问答 / 社团海报 / 陪伴机器人…"
            />
          </div>

          <div>
            <Label>使用流程（一行一步，按顺序）</Label>
            <Textarea
              value={flow}
              onChange={(e) => setFlow(e.target.value)}
              className="min-h-[96px] font-mono text-xs leading-6"
              placeholder={'打开设置 → 自定义模型\n填 Base URL 与模型名\n按来源加前缀\n重启客户端'}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <Label>接入地址（Base URL / WS）</Label>
              <Input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="font-mono text-xs"
                placeholder="https://…/compatible-mode/v1"
              />
            </div>
            <div>
              <Label>模型名</Label>
              <Input
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="font-mono text-xs"
                placeholder="qwen3.8-max"
              />
            </div>
          </div>

          <div>
            <Label>接入备注</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="需补 /chat/completions、改完要重启…" />
          </div>

          <div>
            <Label>踩坑心得（一行一条）</Label>
            <Textarea
              value={pitfalls}
              onChange={(e) => setPitfalls(e.target.value)}
              className="min-h-[96px]"
              placeholder={'WAL 抢锁 errno=8 → journal_mode 改 DELETE\n改了配置必须重启'}
            />
          </div>

          <div className="grid grid-cols-[1fr_auto] items-end gap-3">
            <div>
              <Label>标签（逗号分隔）</Label>
              <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="主力, 编程 Agent, 本地" />
            </div>
            <label className="mb-2.5 flex cursor-pointer items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={local}
                onChange={(e) => setLocal(e.target.checked)}
                className="h-3.5 w-3.5 accent-current"
              />
              本地运行
            </label>
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}

          <div className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-[11px] leading-5 text-danger">
            安全提示：这里只记接入地址与模型名，请勿填写 API Key。密钥应由本地网关或服务端管理。
          </div>
        </div>
      )}
    </Dialog>
  )
}

/** 详情内的分块标题 */
function DetailSection({
  icon, title, children,
}: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-muted">
        <span className="text-accent">{icon}</span>
        {title}
      </div>
      {children}
    </section>
  )
}

/* ---------------- Agent 工作流（模拟运行） ---------------- */

function AgentsPanel() {
  const agents = useDataStore((s) => s.agents)
  const removeItem = useDataStore((s) => s.removeItem)
  const restoreExampleAgents = useDataStore((s) => s.restoreExampleAgents)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AgentWorkflow | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<AgentWorkflow | null>(null)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="hidden max-w-sm text-[11px] leading-5 text-muted sm:block">
          把反复要做的事拆成固定步骤，下次照着走。步骤编排参考了开源项目的公开流程。
        </p>
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建工作流</Button>
        </div>
      </div>

      {agents.length === 0 ? (
        <Card>
          <Empty
            icon={<Boxes className="h-5 w-5" />}
            title="还没有工作流"
            description="先从一个你每周都要做的事开始拆"
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建一个</Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    restoreExampleAgents()
                    toast('已载入示例工作流')
                  }}
                >
                  <RotateCcw className="h-4 w-4" />载入示例
                </Button>
              </div>
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {agents.map((a) => (
            <AgentCard
              key={a.id}
              agent={a}
              onEdit={() => setEditing(a)}
              onDelete={() => setConfirmDelete(a)}
            />
          ))}
        </div>
      )}

      {(creating || editing) && (
        <AgentDialog agent={editing} onClose={() => { setCreating(false); setEditing(null) }} />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除工作流「${confirmDelete?.name}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('agents', confirmDelete.id)
            toast('工作流已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function AgentCard({
  agent, onEdit, onDelete,
}: { agent: AgentWorkflow; onEdit: () => void; onDelete: () => void }) {
  const [running, setRunning] = useState(false)
  const [currentStep, setCurrentStep] = useState(-1) // -1 未运行, steps.length 完成
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const runSimulation = () => {
    if (running) return
    setRunning(true)
    setCurrentStep(0)
    timers.current.forEach(clearTimeout)
    timers.current = []
    agent.steps.forEach((_, i) => {
      const t = setTimeout(() => {
        setCurrentStep(i + 1)
        if (i === agent.steps.length - 1) {
          setRunning(false)
        }
      }, 700 * (i + 1))
      timers.current.push(t)
    })
  }

  const reset = () => {
    timers.current.forEach(clearTimeout)
    setRunning(false)
    setCurrentStep(-1)
  }

  const finished = currentStep >= agent.steps.length

  return (
    <Card>
      <CardBody>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-semibold">{agent.name}</h3>
                <Badge className="shrink-0 bg-amber-500/10 text-amber-600 dark:text-amber-400">模拟</Badge>
              </div>
              {agent.useCase && <div className="mt-0.5 truncate text-[11px] text-muted">{agent.useCase}</div>}
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            {currentStep !== -1 && !running && (
              <Button variant="ghost" size="sm" onClick={reset} title="重置">
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            )}
            <Button size="sm" variant={running ? 'secondary' : 'primary'} onClick={runSimulation} disabled={running}>
              {running ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />模拟运行中…</> : <><Play className="h-3.5 w-3.5" />{finished ? '重新运行' : '模拟运行'}</>}
            </Button>
          </div>
        </div>

        {agent.description && <p className="mt-3 text-xs leading-relaxed text-muted">{agent.description}</p>}

        <div className="mt-4 space-y-2">
          {agent.steps.map((step, i) => {
            const done = currentStep > i
            const active = running && currentStep === i
            return (
              <div
                key={`${agent.id}-${i}`}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-3 py-2 transition-all duration-300',
                  done ? 'border-accent/25 bg-accent/5' : active ? 'border-accent/40 bg-accent/10' : 'border-line/10 bg-card/40',
                )}
              >
                <span className={cn(
                  'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold transition',
                  done ? 'bg-accent text-white' : active ? 'bg-accent/20 text-accent' : 'bg-fg/10 text-muted',
                )}>
                  {done ? <Check className="h-3 w-3" /> : active ? <Loader2 className="h-3 w-3 animate-spin" /> : i + 1}
                </span>
                <span className={cn('text-xs transition', done || active ? 'text-fg' : 'text-muted/70')}>{step}</span>
                {active && (
                  <motion.span
                    className="ml-auto h-1 w-1 rounded-full bg-accent"
                    animate={{ scale: [1, 1.6, 1] }}
                    transition={{ repeat: Infinity, duration: 0.9 }}
                  />
                )}
              </div>
            )
          })}
        </div>

        {finished && !running && (
          <div className="mt-3 rounded-xl bg-emerald-500/10 px-3.5 py-2 text-[11px] text-emerald-600 dark:text-emerald-400">
            模拟运行完成（非真实模型调用）。真实执行将在未来接入本地模型后开放。
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 border-t border-line/10 pt-2.5">
          {agent.source ? (
            <span className="flex min-w-0 items-center gap-1 text-[10px] text-muted/70">
              <Github className="h-3 w-3 shrink-0" />
              <span className="truncate">{agent.source}</span>
            </span>
          ) : (
            <span className="text-[10px] text-muted/60">自建流程</span>
          )}
          <div className="ml-auto flex shrink-0 gap-0.5">
            <button onClick={onEdit} className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg" title="编辑">
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button onClick={onDelete} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="删除">
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </CardBody>
    </Card>
  )
}

function AgentDialog({ agent, onClose }: { agent: AgentWorkflow | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [name, setName] = useState(agent?.name ?? '')
  const [useCase, setUseCase] = useState(agent?.useCase ?? '')
  const [description, setDescription] = useState(agent?.description ?? '')
  const [steps, setSteps] = useState(agent?.steps.join('\n') ?? '')
  const [source, setSource] = useState(agent?.source ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!name.trim()) { setError('名称不能为空'); return }
    const stepArr = steps
      .split(/\r?\n/)
      .map((s) => s.replace(/^\s*(?:\d+[.、)]|[-*·])\s*/, '').trim())
      .filter(Boolean)
    if (stepArr.length < 2) { setError('至少写 2 个步骤，每行一个'); return }
    const src = source.trim()
    if (agent) {
      updateItem('agents', agent.id, {
        name: name.trim(),
        useCase: useCase.trim(),
        description: description.trim(),
        steps: stepArr,
        source: src || undefined,
      })
      toast('工作流已更新')
    } else {
      addItem('agents', {
        id: uid(),
        name: name.trim(),
        useCase: useCase.trim(),
        description: description.trim(),
        steps: stepArr,
        ...(src ? { source: src } : {}),
      })
      toast('工作流已创建')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={agent ? '编辑工作流' : '新建工作流'}
      description="步骤用一行一条，顺序就是执行顺序"
      width="max-w-xl"
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr]">
          <div>
            <Label>名称 *</Label>
            <Input value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="如：周报生成" />
          </div>
          <div>
            <Label>适用场景</Label>
            <Input value={useCase} onChange={(e) => setUseCase(e.target.value)} placeholder="如：每周五固定要做的事" />
          </div>
        </div>
        <div>
          <Label>这个流程解决什么问题</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="一句话说清它替你省掉了什么"
            className="min-h-[64px]"
          />
        </div>
        <div>
          <Label>步骤 *（一行一步）</Label>
          <Textarea
            value={steps}
            onChange={(e) => { setSteps(e.target.value); setError('') }}
            placeholder={'收集本周所有任务记录\n按项目归类\n挑出三个亮点\n写成一段总结'}
            className="min-h-[160px] font-mono text-xs leading-6"
          />
        </div>
        <div>
          <Label>出处（可选）</Label>
          <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="参考自哪个开源项目" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- Prompt 库 ---------------- */

function PromptsPanel() {
  const prompts = useDataStore((s) => s.prompts)
  const removeItem = useDataStore((s) => s.removeItem)
  const restoreExamplePrompts = useDataStore((s) => s.restoreExamplePrompts)
  const [query, setQuery] = useState('')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<PromptTemplate | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<PromptTemplate | null>(null)

  const filtered = [...prompts]
    .filter((p) => !query.trim() || p.title.toLowerCase().includes(query.toLowerCase()) || p.content.toLowerCase().includes(query.toLowerCase()) || p.tags.some((t) => t.toLowerCase().includes(query.toLowerCase())))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative max-w-xs flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜索 Prompt…" className="pl-9" />
        </div>
        <div className="ml-auto">
          <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />新建 Prompt</Button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <Empty
            icon={<Sparkles className="h-5 w-5" />}
            title={query ? '没有匹配的 Prompt' : 'Prompt 库还是空的'}
            description={query ? '换个关键词试试' : '沉淀那些真正好用的提示词'}
            action={!query && (
              <div className="flex flex-wrap justify-center gap-2">
                <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />创建第一个</Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    restoreExamplePrompts()
                    toast('已载入示例 Prompt')
                  }}
                >
                  <RotateCcw className="h-4 w-4" />载入示例
                </Button>
              </div>
            )}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((p) => (
            <Card key={p.id}>
              <CardBody>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 shrink-0 text-accent" />
                      <h3 className="truncate font-semibold">{p.title}</h3>
                    </div>
                    {p.source && (
                      <div className="mt-1 flex items-center gap-1 pl-6 text-[10px] text-muted/70">
                        <Github className="h-3 w-3 shrink-0" />
                        <span className="truncate">{p.source}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(p.content).then(
                          () => toast('已复制到剪贴板'),
                          () => toast('复制失败', 'error'),
                        )
                      }}
                      className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg"
                      title="复制"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => setEditing(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg" title="编辑">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => setConfirmDelete(p)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="删除">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <pre className="mt-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-fg/5 p-3.5 font-mono text-[11px] leading-5 text-fg/80">{p.content}</pre>
                <div className="mt-2.5 flex items-center gap-2">
                  {p.tags.map((t) => (
                    <span key={t} className="rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">#{t}</span>
                  ))}
                  <span className="ml-auto text-[10px] text-muted/60">{relativeTime(p.updatedAt)}</span>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <PromptDialog prompt={editing} onClose={() => { setCreating(false); setEditing(null) }} />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除 Prompt「${confirmDelete?.title}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('prompts', confirmDelete.id)
            toast('Prompt 已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function PromptDialog({ prompt, onClose }: { prompt: PromptTemplate | null; onClose: () => void }) {
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(prompt?.title ?? '')
  const [tags, setTags] = useState(prompt?.tags.join(', ') ?? '')
  const [content, setContent] = useState(prompt?.content ?? '')
  const [source, setSource] = useState(prompt?.source ?? '')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    if (!content.trim()) { setError('内容不能为空'); return }
    const now = new Date().toISOString()
    const src = source.trim()
    const tagArr = tags.split(/[,，]/).map((t) => t.trim()).filter(Boolean)
    if (prompt) {
      updateItem('prompts', prompt.id, {
        title: title.trim(), content: content.trim(), tags: tagArr,
        updatedAt: now,
        // 清空时传 undefined，落盘后该字段自然消失
        source: src || undefined,
      })
      toast('Prompt 已更新')
    } else {
      addItem('prompts', {
        id: uid(), title: title.trim(), content: content.trim(), tags: tagArr,
        createdAt: now, updatedAt: now,
        ...(src ? { source: src } : {}),
      })
      toast('Prompt 已创建')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={prompt ? '编辑 Prompt' : '新建 Prompt'}
      width="max-w-xl"
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div className="grid grid-cols-[1fr_180px] gap-3">
          <div>
            <Label>标题 *</Label>
            <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="这个 Prompt 的用途" />
          </div>
          <div>
            <Label>标签</Label>
            <Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="学习, 写作" />
          </div>
        </div>
        <div>
          <Label>内容 *（用 {'{{变量}}'} 标记占位符）</Label>
          <Textarea value={content} onChange={(e) => { setContent(e.target.value); setError('') }} placeholder={'你是…\n\n请：\n1. …\n2. …'} className="min-h-[220px] font-mono text-xs leading-6" />
        </div>
        <div>
          <Label>出处（可选）</Label>
          <Input value={source} onChange={(e) => setSource(e.target.value)} placeholder="如：GitHub · f/prompts.chat" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}

/* ---------------- 实验记录 ---------------- */

function ExperimentsPanel() {
  const experiments = useDataStore((s) => s.experiments)
  const removeItem = useDataStore((s) => s.removeItem)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Experiment | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<Experiment | null>(null)

  const sorted = [...experiments].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />记录实验</Button>
      </div>

      {sorted.length === 0 ? (
        <Card>
          <Empty
            icon={<FlaskConical className="h-5 w-5" />}
            title="还没有实验记录"
            description="像科学家一样对待你的每一次 AI 尝试"
            action={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />开始第一个实验</Button>}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {sorted.map((e) => (
            <Card key={e.id}>
              <CardBody>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FlaskConical className="h-4 w-4 shrink-0 text-accent" />
                      <h3 className="font-semibold">{e.title}</h3>
                      <Badge className={experimentStatusMeta[e.status].badge}>{experimentStatusMeta[e.status].label}</Badge>
                      <span className="rounded-full bg-fg/5 px-2 py-0.5 text-[10px] text-muted">{e.model}</span>
                      <span className="text-[10px] text-muted/70">{fmtDate(e.date)}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted/70">假设</div>
                        <p className="text-xs leading-relaxed text-fg/80">{e.hypothesis}</p>
                      </div>
                      <div>
                        <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted/70">结果</div>
                        <p className="text-xs leading-relaxed text-fg/80">{e.result || '—'}</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-0.5">
                    <button onClick={() => setEditing(e)} className="rounded-lg p-1.5 text-muted transition hover:bg-fg/10 hover:text-fg" title="编辑">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button onClick={() => setConfirmDelete(e)} className="rounded-lg p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger" title="删除">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {(creating || editing) && (
        <ExperimentDialog experiment={editing} onClose={() => { setCreating(false); setEditing(null) }} />
      )}
      <ConfirmDialog
        open={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        message={`确定删除实验「${confirmDelete?.title}」吗？`}
        onConfirm={() => {
          if (confirmDelete) {
            removeItem('experiments', confirmDelete.id)
            toast('实验记录已删除', 'info')
          }
        }}
      />
    </div>
  )
}

function ExperimentDialog({ experiment, onClose }: { experiment: Experiment | null; onClose: () => void }) {
  const models = useDataStore((s) => s.aiModels)
  const addItem = useDataStore((s) => s.addItem)
  const updateItem = useDataStore((s) => s.updateItem)
  const [title, setTitle] = useState(experiment?.title ?? '')
  const [model, setModel] = useState(experiment?.model ?? models[0]?.name ?? '')
  const [date, setDate] = useState(experiment?.date ?? todayStr())
  const [hypothesis, setHypothesis] = useState(experiment?.hypothesis ?? '')
  const [result, setResult] = useState(experiment?.result ?? '')
  const [status, setStatus] = useState<ExperimentStatus>(experiment?.status ?? 'planned')
  const [error, setError] = useState('')

  const save = () => {
    if (!title.trim()) { setError('标题不能为空'); return }
    if (!hypothesis.trim()) { setError('请描述实验假设'); return }
    if (experiment) {
      updateItem('experiments', experiment.id, { title: title.trim(), model, date, hypothesis: hypothesis.trim(), result: result.trim(), status })
      toast('实验记录已更新')
    } else {
      addItem('experiments', { id: uid(), title: title.trim(), model, date, hypothesis: hypothesis.trim(), result: result.trim(), status })
      toast('实验已记录')
    }
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={experiment ? '编辑实验' : '记录实验'}
      width="max-w-xl"
      footer={<><Button variant="secondary" onClick={onClose}>取消</Button><Button onClick={save}>保存</Button></>}
    >
      <div className="space-y-3.5">
        <div>
          <Label>标题 *</Label>
          <Input value={title} onChange={(e) => { setTitle(e.target.value); setError('') }} placeholder="要验证什么？" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <Label>模型</Label>
            <Select value={model} onChange={(e) => setModel(e.target.value)}>
              {models.map((m) => <option key={m.id} value={m.name}>{m.name}</option>)}
            </Select>
          </div>
          <div>
            <Label>日期</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>状态</Label>
            <Select value={status} onChange={(e) => setStatus(e.target.value as ExperimentStatus)}>
              <option value="planned">计划中</option>
              <option value="running">运行中</option>
              <option value="done">已完成</option>
              <option value="failed">未达预期</option>
            </Select>
          </div>
        </div>
        <div>
          <Label>假设 *</Label>
          <Textarea value={hypothesis} onChange={(e) => { setHypothesis(e.target.value); setError('') }} placeholder="预期会发生什么？为什么？" className="min-h-[80px]" />
        </div>
        <div>
          <Label>结果</Label>
          <Textarea value={result} onChange={(e) => setResult(e.target.value)} placeholder="实际观察到了什么？（可留空待补）" className="min-h-[80px]" />
        </div>
        {error && <p className="text-xs text-danger">{error}</p>}
      </div>
    </Dialog>
  )
}
