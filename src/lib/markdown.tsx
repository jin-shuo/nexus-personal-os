import { Fragment, useState, type ReactNode } from 'react'

/** 梦象解析：白话翻译 / 象征含义 / 生活提示；tone 为吉/凶/平 */
export interface DreamExplain {
  w: string
  s: string
  p: string
  tone?: '吉' | '凶' | '平'
}

/**
 * 可展开的梦象条目：点「解」展开三段白话解读。
 * 原文始终原样显示，解析只是增层。
 */
function DreamItem({
  text, ex, kp,
}: { text: string; ex: DreamExplain; kp: string }) {
  const [open, setOpen] = useState(false)
  const toneCls = ex.tone === '凶' ? 'zgjm-tone-bad' : ex.tone === '吉' ? 'zgjm-tone-good' : 'zgjm-tone-flat'
  return (
    <li className="zgjm-item">
      <div className="zgjm-item-row">
        <span className="zgjm-item-text">{renderInline(text, kp)}</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="zgjm-explain-toggle"
        >
          {open ? '收起' : '解'}
        </button>
      </div>
      {open && (
        <div className="zgjm-explain">
          <div className="zgjm-explain-line">
            <span className="zgjm-explain-label">白话</span>
            <span>{ex.w}</span>
          </div>
          <div className="zgjm-explain-line">
            <span className="zgjm-explain-label">象征</span>
            <span>{ex.s}</span>
          </div>
          <div className="zgjm-explain-line">
            <span className="zgjm-explain-label">提示</span>
            <span>{ex.p}</span>
          </div>
          {ex.tone && <span className={`zgjm-tone ${toneCls}`}>{ex.tone}兆</span>}
        </div>
      )}
    </li>
  )
}

/**
 * 轻量 Markdown 渲染器（无第三方依赖）
 * 支持：标题 h1-h3、粗体、斜体、行内代码、代码块、有序/无序列表、
 * 引用、分隔线、链接、段落。
 *
 * 与标准 Markdown 的差异（有意为之）：
 * 1. 单个换行即换行，不折叠成空格。中文笔记习惯用单换行分行，
 *    若按标准处理，一整篇分条笔记会被压成一坨。
 * 2. ①—⑳ 开头的行视为条目起点，独立成块并加粗编号，
 *    避免"分条内容挤成一段"。
 */

/** 圈码 ①—⑳ 开头的行 */
const CIRCLED = /^\s*[①-⑳]/
/** 会打断普通段落的行（除段落自身） */
const BLOCK_START = /^(#{1,3}\s|>|```|\s*[-*]\s|\s*\d+\.\s)/

/** 多行渲染，行间插入 <br />，保留原始分行 */
function renderLines(lines: string[], keyPrefix: string): ReactNode {
  return lines.map((ln, j) => (
    <Fragment key={j}>
      {j > 0 && <br />}
      {renderInline(ln.replace(/^\s+/, ''), `${keyPrefix}-${j}`)}
    </Fragment>
  ))
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = []
  // ==高亮== 纳入行内解析：术语重点标注
  const regex = /(==[^=\n]+==|\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[[^\]]+\]\([^)\s]+\))/g
  let last = 0
  let m: RegExpExecArray | null
  let i = 0
  while ((m = regex.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index))
    const token = m[0]
    const key = `${keyPrefix}-i${i++}`
    if (token.startsWith('==')) {
      nodes.push(<mark key={key} className="sanji-mark">{token.slice(2, -2)}</mark>)
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={key}>{token.slice(2, -2)}</strong>)
    } else if (token.startsWith('`')) {
      nodes.push(<code key={key}>{token.slice(1, -1)}</code>)
    } else if (token.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)\s]+)\)/.exec(token)
      if (mm) {
        nodes.push(
          <a key={key} href={mm[2]} target="_blank" rel="noreferrer">
            {mm[1]}
          </a>,
        )
      } else nodes.push(token)
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>)
    }
    last = m.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function Markdown({ text, explain }: { text: string; explain?: Record<string, DreamExplain> }) {
  if (!text?.trim()) return <p className="text-muted">（无内容）</p>
  const lines = text.split('\n')
  const blocks: ReactNode[] = []
  let i = 0
  let key = 0

  while (i < lines.length) {
    const line = lines[i]

    // 代码块
    if (line.trim().startsWith('```')) {
      const buf: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i])
        i++
      }
      i++
      blocks.push(
        <pre key={key++}>
          <code>{buf.join('\n')}</code>
        </pre>,
      )
      continue
    }

    // 空行
    if (!line.trim()) {
      i++
      continue
    }

    // 分隔线
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      blocks.push(<hr key={key++} />)
      i++
      continue
    }

    // 存档点：⟦存档点·标题⟧ —— 三纪语料的分节标记
    // 渲染成带锚点的分节标题，阅读端据此生成小节导航
    const cp = /^⟦存档点·(.*)⟧$/.exec(line.trim())
    if (cp) {
      blocks.push(
        <div key={key++} className="sanji-checkpoint" id={`cp-${key}`}>
          <span className="sanji-checkpoint-dot" />
          <span className="sanji-checkpoint-title">{renderInline(cp[1], `cp${key}`)}</span>
        </div>,
      )
      i++
      continue
    }

    // 标题
    const h = /^(#{1,3})\s+(.*)$/.exec(line)
    if (h) {
      const level = h[1].length
      const content = renderInline(h[2], `h${key}`)
      blocks.push(
        level === 1 ? <h1 key={key++}>{content}</h1> : level === 2 ? <h2 key={key++}>{content}</h2> : <h3 key={key++}>{content}</h3>,
      )
      i++
      continue
    }

    // 引用
    if (line.trim().startsWith('>')) {
      const buf: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        buf.push(lines[i].replace(/^\s*>\s?/, ''))
        i++
      }
      blocks.push(<blockquote key={key++}>{renderInline(buf.join(' '), `q${key}`)}</blockquote>)
      continue
    }

    // 无序列表
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ''))
        i++
      }
      blocks.push(
        <ul key={key++}>
          {items.map((it, j) => {
            const ex = explain?.[it]
            return ex
              ? <DreamItem key={j} text={it} ex={ex} kp={`ul${key}-${j}`} />
              : <li key={j}>{renderInline(it, `ul${key}-${j}`)}</li>
          })}
        </ul>,
      )
      continue
    }

    // 有序列表
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''))
        i++
      }
      blocks.push(
        <ol key={key++}>
          {items.map((it, j) => (
            <li key={j}>{renderInline(it, `ol${key}-${j}`)}</li>
          ))}
        </ol>,
      )
      continue
    }

    // ① 式分条：编号行自成一条，后续行作为它的正文
    if (CIRCLED.test(line)) {
      const head = line.trim()
      const idx = /^([①-⑳])\s*(.*)$/.exec(head)
      const body: string[] = []
      i++
      while (
        i < lines.length &&
        lines[i].trim() &&
        !CIRCLED.test(lines[i]) &&
        !BLOCK_START.test(lines[i]) &&
        !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
      ) {
        body.push(lines[i])
        i++
      }
      blocks.push(
        <div key={key++} className="md-enum">
          <p className="md-enum-head">
            <span className="md-enum-idx">{idx?.[1] ?? ''}</span>
            <span>{renderInline(idx?.[2] ?? head, `eh${key}`)}</span>
          </p>
          {body.length > 0 && <p className="md-enum-body">{renderLines(body, `eb${key}`)}</p>}
        </div>,
      )
      continue
    }

    // 段落（连续非格式行合并，逐行保留换行）
    const buf = [line]
    i++
    while (
      i < lines.length &&
      lines[i].trim() &&
      !BLOCK_START.test(lines[i]) &&
      !CIRCLED.test(lines[i]) &&
      !/^(-{3,}|\*{3,})$/.test(lines[i].trim())
    ) {
      buf.push(lines[i])
      i++
    }
    blocks.push(<p key={key++}>{renderLines(buf, `p${key}`)}</p>)
  }

  return <div className="md-body">{blocks}</div>
}
