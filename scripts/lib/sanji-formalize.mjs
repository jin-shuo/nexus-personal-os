/**
 * 三纪语料书面化改写
 *
 * 源文件是课堂实录的原始转写，口语痕迹很重：
 *   · 课堂互动语（"懂不懂我的意思"、"对不对"、"是不是这样子"）
 *   · 语气词（"呢"、"啊"、"啦"、"嘛"）
 *   · 流水句连接（"那"、"然后"、"就是说"）
 *   · 一段到底（最长 2824 字，逗号连缀）
 *
 * 这一层只做**表达层**的规范化，不改内容：
 *   · 去掉互动语与语气词 → 书面语
 *   · 长段按句切分 → 段落分明
 *   · 关键术语加高亮标记 ==…==
 *   · 按内容节律插入存档点 ⟦存档点⟧
 *
 * 源文件（Obsidian 库）不改动，改写只发生在站点语料里。
 */

/* ---------- 一、术语表：用于高亮 ---------- */

/**
 * 高亮术语分三类，避免"到处都在高亮"反而失去重点：
 *   1. 核心体系名（六经、汤方、十二宫、卦名）——全文最核心的锚点
 *   2. 专有概念（正气、经方、八纲…）——出现即重要
 *   3. 具体方剂与穴道——检索价值高
 */
const HIGHLIGHT_TERMS = [
  // 六经
  '太阳经', '阳明经', '少阳经', '太阴经', '少阴经', '厥阴经',
  // 核心概念
  '六经辨证', '六经辨症', '正气', '邪气', '经方', '汤方', '八纲',
  '寸口', '脉浮', '脉沉', '脉迟', '脉数', '脉滑', '脉涩', '脉紧',
  '君臣佐使', '升降浮沉', '寒热温凉', '提纲', '条辨',
  // 脏腑
  '心包经', '三焦经', '肝气', '脾气', '肾气', '肺气', '心气',
  // 十二宫
  '命宫', '财帛宫', '官禄宫', '迁移宫', '父母宫', '夫妻宫',
  '子女宫', '兄弟宫', '福德宫', '田宅宫', '仆役宫', '疾厄宫',
  // 汤方
  '桂枝汤', '麻黄汤', '白虎汤', '大承气汤', '小承气汤', '调胃承气汤',
  '承气汤', '小柴胡汤', '大柴胡汤', '逍遥散', '半夏泻心汤',
  '四物汤', '补中益气汤', '六味地黄丸', '肾气丸', '理中汤',
  '当归补血汤', '乌梅丸', '吴茱萸汤', '四逆汤', '真武汤', '苓桂术甘汤',
  '桂枝甘草汤', '桂枝芍药知母汤', '麻黄附子细辛汤', '大黄牡丹汤',
  // 本草药名（正文里常以别名出现，如「丹砂即朱砂」）
  '朱砂', '黄连', '黄芩', '黄柏', '知母', '石膏', '附子', '干姜',
  '当归', '川芎', '白芍', '甘草', '人参', '白术', '茯苓', '陈皮',
  '半夏', '厚朴', '枳实', '枳壳', '麻黄', '桂枝', '生姜', '大枣',
  '柴胡', '芍药', '牡蛎', '龙骨', '龟板', '鳖甲', '阿胶', '麦冬',
  '天冬', '玉竹', '沙参', '麦门冬', '枸杞子', '菊花', '薄荷', '连翘',
  '金银花', '蒲公英', '紫苏', '荆芥', '防风', '羌活', '独活', '秦艽',
  '苍术', '白芷', '藿香', '佩兰', '砂仁', '陈皮', '枳实', '木香',
  '香附', '川楝子', '乌梅', '五味子', '天麻', '钩藤', '石决明', '决明子',
  // 穴道
  '合谷', '曲池', '三阴交', '足三里', '神门', '太冲', '阳陵泉',
  '百会', '关元', '气海', '中脘', '内关', '太溪', '太白',
  // 卦象
  '乾为天', '坤为地', '乾卦', '坤卦', '震卦', '巽卦', '坎卦',
  '离卦', '艮卦', '兑卦', '姤卦', '豫卦', '复卦', '颐卦', '蛊卦',
  '泰卦', '否卦', '既济卦', '未济卦',
  // 命理要素
  '年柱', '月柱', '日柱', '时柱', '用神', '忌神', '喜神', '财星',
  '食神', '伤官', '七杀', '正官', '正印', '偏印', '比肩', '劫财',
  // 紫微
  '紫微斗数', '十二宫', '三方四正', '飞星', '四化',
  // 堪舆
  '罗经', '二十八宿', '来龙', '入穴', '明堂',
  // 注：「青龙」「白虎」在堪舆指砂兽、在星命指四神，含义随语境而变，
  // 一律高亮会误导，故不纳入术语表。
]

/* ---------- 二、口语清理规则 ---------- */

/**
 * 课堂互动语与反问句。
 * 这些是"授课现场"的痕迹，转写成书面材料时应删去，
 * 但要把它们承载的陈述句保留下来。
 */
const INTERACTIVE_PATTERNS = [
  // 句末反问/确认：连同前导的逗号一起吃掉，避免留下"我的意思"这种断尾
  /[，,。]?\s*(?:懂不懂(?:我的意思)?|明不明白|知不知道|对不对|是不是这样(?:子)?|好不好|可不可以|行不行|对吧|是吧)[?？。]*/g,
  // 提问引导
  /[，,。\s]*(?:那(?:老师)?你说|你说对不对|那我们|那这个|那诸位|那接下来)[，,]?/g,
  // 招呼语：课堂实录里的称呼。
  // 「诸位/各位/大家」在倪师讲义里基本是称呼语气（"诸位不要急"、"诸位想想看"），
  // 书面化时应删去；偶尔作定语（"诸位手上拿到"）删后语义也不受影响。
  // 例外：「诸位所」「各位所」是古语固定说法，保留。
  /(?:跟|给|向|对|和|与)(?:诸位|各位|大家)/g,
  /^(?:诸位|各位|大家)[，,。：:]/g,
  /(?:诸位|各位|大家)(?=看|要知道|要记住|请|听|注意|知道|明白|想|要|拿|可以|不|不晓得|需要|接受|手上|拿到|从)/g,
  // 自我指涉的课堂腔
  /我(?=跟诸位|跟各位|跟你们|要跟你)/g,
  // 语气助词（句末/分句末）
  // 注意：「…呢？」是反问语气。若连问号一起删，疑问句会变成陈述句，
  // 属于语义改动，不可接受。所以：
  //   · 语气词后紧跟问号/叹号 → 保留问号，只删语气词（疑问语义不变）
  //   · 语气词后跟逗号/句号/空白 → 纯语气助词，直接删
  /(?<=[一-龥])([呢啊啦嘛哦喔咯])(?=[？?！!])/g,
  /(?<=[一-龥])[呢啊啦嘛哦喔咯](?=[，,。；;、\s]|$)/g,
  // 口语连接词
  /就是说/g,
  /然后呢/g,
  /这样讲/g,
  /我跟你讲/g,
  /我告诉你/g,
  /我先讲/g,
  /很好玩/g,
]

/**
 * 口语 → 书面的成对替换。
 * 注意顺序：长模式在前，避免短模式先吃掉长模式。
 */
const WORD_REPLACEMENTS = [
  ['也就是说', '亦即'],
  ['换句话说', '亦即'],
  ['简单说', '简言之'],
  ['简单讲', '简言之'],
  ['基本上', '大体上'],
  ['反正是', '无论如何'],
  ['反正', '无论如何'],
  ['如果说是', '若论'],
  ['所以说', '因此'],
  ['接下来我们', '下文将'],
  ['我们接下来', '下文将'],
  ['下面我们', '下文将'],
  ['现在我们', '此处'],
  ['这个时候', '此时'],
  ['那个东西', '此物'],
  ['这种东西', '此类'],
  ['什么东西', '何物'],
  ['必须要注意', '须留意'],
  ['要注意的是', '须留意'],
  ['很重要的一点', '要紧者'],
  ['第一个问题', '问题一'],
  ['第二个问题', '问题二'],
  ['第三个问题', '问题三'],
  ['说实在的', '实而言之'],
  ['讲真的', '实而言之'],
  ['很好看', '颇为美观'],
  ['很有趣', '颇为有趣'],
  // 注意：「很好玩」不替换——样本「古人很好玩」说的是行为，
  // 换成「颇为有趣」变成评价，语义已变。
  // 「很难」同理：「很难自愈」换成「颇为繁复」会改变句意，
  // 只替换后面跟「的」的情况。
  ['很简单的', '其理简明的'],
  ['很复杂的', '颇为繁复的'],
  ['这个就是', '此即'],
  ['怎么样', '如何'],
  // 「为什么」数量极大（1200+），是口语反问的主力。
  // 只替换成书面疑问词，不改句法，语义安全。
  ['为什么', '何以'],
  ['可以这样讲', '可如此言'],
  // 口语词的规范化（长词在前，避免短词先吃掉长词）
  ['不晓得', '不知道'],
  ['晓得', '知道'],
  ['想想看', '试想'],
  ['那么样', '如此'],
  ['这么讲', '如此而言'],
  ['一句话', '一言'],
  ['打个比方', '举例而言'],
  ['比方说', '例如'],
  ['换句话说', '亦即'],
]

/* ---------- 三、段落切分 ---------- */

/** 句子终止标点（中英文） */
const SENT_END = /[。！？；]/

/**
 * 把长段按句切分成更细的段落。
 *
 * 策略：在一个自然段内，累积句子直到超过目标长度，
 * 就在最近的句末标点后断开，避免出现孤零零一句话。
 *
 * @param text   自然段文本
 * @param target 目标段长（字）
 * @returns 切分后的段数组
 */
export function splitParagraph(text, target = 160) {
  const t = String(text || '').trim()
  if (!t) return []
  if (t.length <= target * 1.6) return [t]

  // 切成句子（保留终止符）
  const sentences = []
  let buf = ''
  for (const ch of t) {
    buf += ch
    if (SENT_END.test(ch)) {
      sentences.push(buf.trim())
      buf = ''
    }
  }
  if (buf.trim()) sentences.push(buf.trim())
  if (sentences.length <= 1) return [t]

  const out = []
  let cur = ''
  for (const s of sentences) {
    cur += s
    if (cur.length >= target) {
      out.push(cur.trim())
      cur = ''
    }
  }
  if (cur.trim()) {
    // 尾巴太短就并回上一段
    if (out.length && cur.length < 40) out[out.length - 1] += cur
    else out.push(cur.trim())
  }
  return out.filter(Boolean)
}

/* ---------- 四、高亮标记 ---------- */

/** 转义正则元字符 */
function esc(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** 术语按长度倒序 */
const SORTED_TERMS = HIGHLIGHT_TERMS.slice().sort((a, b) => b.length - a.length)

/** 同一篇里同一个术语最多高亮几次（超过就只标前面几次） */
const MAX_HIGHLIGHT_PER_TERM = 3

/** 一次扫描完成高亮，天然避免重叠嵌套 */
export function markTerms(text) {
  let out = String(text || '')
  const holes = []
  const stash = (s) => {
    holes.push(s)
    return ` ${holes.length - 1} `
  }
  // 先把已有的标记与行内代码挖走，避免二次包裹
  out = out.replace(/==[^=\n]+==/g, stash)
  out = out.replace(/`[^`\n]+`/g, stash)

  // 【…】：倪师讲义里的重点标注（如【甘、微寒】），本身已带强调语义，
  // 直接转成高亮标记，既保留原意又统一视觉。
  // 但【本经原文】【别录】【甄权】这类是**书名/出处标签**，高亮它们没有意义，
  // 反而让真正的重点淹没，故排除。
  const SOURCE_LABELS = ['本经原文', '别录', '甄权', '大明', '灵贻', '徐灵胎', '产地', '性味', '主治', '用量', '禁忌', '炮制', '采集', '产地']
  out = out.replace(/【([^【】\n]{1,24})】/g, (_, inner) =>
    SOURCE_LABELS.includes(inner) ? `【${inner}】` : stash(`==${inner}==`))

  // 收集所有匹配：(起点, 长度)
  const marks = []
  for (const term of SORTED_TERMS) {
    const re = new RegExp(esc(term), 'g')
    let m
    let hits = 0
    while ((m = re.exec(out)) !== null) {
      const start = m.index
      const end = start + m[0].length
      // 边界保护：术语前后若紧邻中文数字，说明它只是更长词的一部分
      // （如「四七二十八宿」里的「八宿」），此时不标高亮
      const before = start > 0 ? out[start - 1] : ''
      const after = end < out.length ? out[end] : ''
      if (/[一二三四五六七八九十百千万零两]/.test(before) || /[一二三四五六七八九十百千万零两]/.test(after)) {
        if (start === re.lastIndex) re.lastIndex++
        continue
      }
      // 同篇频次上限：一篇里同一个词最多高亮 3 次。
      // 「朱砂」在一篇里出现十几次，全标就等于没标，反而淹没真正的重点。
      if (hits >= MAX_HIGHLIGHT_PER_TERM) {
        if (start === re.lastIndex) re.lastIndex++
        continue
      }
      hits++
      marks.push({ start, len: m[0].length })
      if (start === re.lastIndex) re.lastIndex++
    }
  }
  if (!marks.length) return out.replace(/ (\d+) /g, (_, i) => holes[Number(i)])

  // 同一位置只保留最长词；被别的词覆盖的短词丢弃
  marks.sort((a, b) => a.start - b.start || b.len - a.len)
  const kept = []
  let cursor = -1
  for (const mk of marks) {
    if (mk.start < cursor) continue // 与已保留的词重叠
    kept.push(mk)
    cursor = mk.start + mk.len
  }

  // 从后往前替换，位移不影响前面的下标
  let result = out
  for (let i = kept.length - 1; i >= 0; i--) {
    const { start, len } = kept[i]
    result = result.slice(0, start) + `==${result.slice(start, start + len)}==` + result.slice(start + len)
  }

  return result.replace(/ (\d+) /g, (_, i) => holes[Number(i)])
}

/* ---------- 五、存档点 ---------- */

/**
 * 存档点：按内容节律把长文切成若干节，节首插入 ⟦存档点⟧ 标记，
 * 供阅读端生成小节导航与定位。
 *
 * 判定依据：
 *   1. 原文自带的小标题——天然的分节
 *   2. 长度达到阈值的长段——按段切分后自然成节
 */
/**
 * 存档点：按内容节律把长文切成若干节，节首插入 ⟦存档点⟧ 标记，
 * 供阅读端生成小节导航与定位。
 *
 * 判定依据：
 *   1. 原文自带的小标题——天然的分节
 *   2. 长度达到阈值的长段——按段切分后自然成节
 *
 * 关于标题行的去留（三纪的标题有两种截然不同的用法）：
 *   · 「#### 【本经原文】」「### 桂枝汤方」——**章节名**，短。
 *     这类标题已由存档点呈现，正文里不再重复。
 *   · 「#### 师曰:夫治未病者，见肝之病，知肝传脾…」——**标题即正文**，
 *     是倪师原文引述，长。这类必须原样留在正文里，
 *     否则整段经典会被吃掉。
 *
 * 阈值取 24 字：短于它视为章节名，长于它视为正文。
 */
const TITLE_IS_BODY_THRESHOLD = 24

export function buildSections(text, { minSectionChars = 600 } = {}) {
  const lines = String(text || '').split('\n')
  const sections = []
  let cur = []
  let curTitle = ''

  const flush = () => {
    const body = cur.join('\n').trim()
    if (body) sections.push({ title: curTitle || '', body })
    cur = []
  }

  for (const line of lines) {
    const h = /^#{1,6}\s+(.*)$/.exec(line.trim())
    if (h) {
      const title = h[1].trim()
      flush()
      // 短标题是章节名（如「【本经原文】」「桂枝汤方」），已由存档点承载，正文不重复；
      // 长标题是正文本身（标题即正文），必须保留全文，
      // 但存档点标题改从正文首句提炼，否则导航里会出现一整段话。
      if (title.length > TITLE_IS_BODY_THRESHOLD) {
        curTitle = ''
        cur.push(line)
      } else {
        curTitle = title
      }
      continue
    }
    cur.push(line)
    const len = cur.join('\n').trim().length
    if (len >= minSectionChars) {
      flush()
      curTitle = ''
    }
  }
  flush()

  return sections.map((s, i) => ({
    // 标题为空时，从正文提炼；提炼不出就用序号兜底——
    // 空标题会渲染成「⟦存档点·⟧」，在页面上是个空锚点
    title: s.title || deriveTitle(s.body, i) || `第 ${i + 1} 节`,
    body: s.body,
  }))
}

/**
 * 从正文提炼小节标题。
 *
 * 三纪的正文有个特点：段落开头往往先复述一句结论，
 * 再展开论述。所以第一句通常就是这一节的主旨。
 */
function deriveTitle(body, index) {
  const lines = body.split('\n').filter((l) => l.trim())
  // 跳过引用标记与标题行，取第一句真正的正文
  const firstLine = lines.find((l) => {
    const t = l.trim()
    return !/^#{1,6}\s/.test(t) && !/^>/.test(t)
  }) || lines[0] || ''
  const sentence = firstLine.replace(/^\s*>\s?/, '').split(/[。！？；]/)[0] || firstLine
  const cleaned = sentence
    .replace(/^[，,、\s]+/, '')
    .replace(/^(?:那|这个|所以|因为|那么|然后|其实)/, '')
    .trim()
  if (!cleaned || cleaned.length < 4) return `第 ${index + 1} 节`
  if (cleaned.length <= 20) return cleaned
  return cleaned.slice(0, 20) + '…'
}

/* ---------- 六、主流程 ---------- */

/**
 * 对一篇原文做书面化改写。
 *
 * @param raw 原始 md 文本
 * @returns 改写后的 md 文本（含 ⟦存档点⟧ 与 ==高亮== 标记）
 */
export function formalize(raw) {
  let text = String(raw || '')

  // 1) 口语清理
  for (const re of INTERACTIVE_PATTERNS) text = text.replace(re, '')
  for (const [from, to] of WORD_REPLACEMENTS) {
    if (from === to) continue
    text = text.split(from).join(to)
  }

  // 2) 清理残留的孤立标点与多余空白
  text = text
    .replace(/[，,]{2,}/g, '，')
    .replace(/[。]{2,}/g, '。')
    .replace(/^[，,、]\s*/gm, '')
    .replace(/[ \t]+([，,。；;？?！!])/g, '$1')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')

  // 3) 长段切分
  const lines = text.split('\n')
  const outLines = []
  for (const line of lines) {
    const t = line.trim()
    // 标题、引用、列表、分隔线不切
    if (!t || /^[#>|-]/.test(t) || /^\d+[.、]/.test(t)) {
      outLines.push(line)
      continue
    }
    const parts = splitParagraph(t)
    outLines.push(...parts)
  }
  text = outLines.join('\n')

  // 4) 分节 + 插入存档点
  const sections = buildSections(text)
  const rebuilt = sections
    .map((s) => `⟦存档点·${s.title}⟧\n${s.body}`)
    .join('\n\n')

  // 5) 术语高亮（放最后，避免标点处理影响标记）
  const marked = markTerms(rebuilt).trim()

  // 存档点标题里不应带高亮标记（⟦存档点·==桂枝汤==方⟧ 很怪），
  // 这里统一把标题中的 == 去掉，标记只留在正文里
  return marked.replace(/⟦存档点·([^⟧]*)⟧/g, (_, t) => `⟦存档点·${t.replace(/==/g, '')}⟧`).trim()
}

/** 供测试与构建脚本使用：导出规则表 */
export const RULES = {
  HIGHLIGHT_TERMS,
  INTERACTIVE_PATTERNS,
  WORD_REPLACEMENTS,
}
