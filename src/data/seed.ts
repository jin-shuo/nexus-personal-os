import type { AIModel, NexusData } from '@/types'
import { uid, daysAgo, todayStr } from '@/lib/utils'
import { createSeedBooks, CURRENT_SEED_PATCH } from './book-seed'

/**
 * 「使用过的 AI」示例履历
 *
 * 内容全部来自记忆库里的真实记录（接入方式、踩坑、结论），不是通用介绍。
 * 唯独两条纪律：
 *   1. 只写接入地址与模型名，绝不写 API Key；
 *   2. 档位如实反映用量，不给自己贴金。
 *
 * 单独抽成函数是因为「清空数据」会保留 aiModels、
 * 空态里还有「载入示例履历」按钮，两处都要拿到这份数据。
 */
export function createSeedModels(): AIModel[] {
  const now = new Date().toISOString()

  return [
    /* ---------------- 主力在用 ---------------- */
    {
      id: uid(),
      name: 'WorkBuddy',
      vendor: '腾讯 · 智能体工作台',
      status: 'primary',
      description: '桌面端 AI 工作台，把多个来源的模型接进同一个入口执行任务，是目前的主力执行工具。',
      usage: '写代码、跑长任务、整理文档都从这里发起；五路来源共接了 52 个模型，用前缀区分来源。',
      flow: [
        '打开「设置 → 模型 → 自定义模型」',
        '填 OpenAI 兼容接口的 Base URL 与模型名',
        '按来源给模型名加前缀，避免同名互相覆盖',
        '重启客户端让新模型生效',
        '在会话里按前缀挑对应来源的模型',
      ],
      pitfalls: [
        '新增模型必须重启才生效，不重启会误判成"没接上"',
        '自带列表不含千问、文心，要用得自己手动接',
        '52 个模型不分前缀根本记不住哪个是哪个',
      ],
      tags: ['主力', '多模型聚合', '执行'],
      local: false,
      config: { note: '设置 → 模型 → 自定义模型；OpenAI 兼容接口；按来源加前缀；改完重启' },
      updatedAt: now,
    },
    {
      id: uid(),
      name: '通义千问（App / 网页）',
      vendor: '阿里巴巴',
      status: 'primary',
      description: '通义千问消费端，中文对话与办公的综合入口，和 WorkBuddy 一起是仅有的两个主力。',
      usage: '长文档问答（100 万上下文）、PPT Agent 1-3 分钟出结构、临时查资料；写代码走它的编程 Agent。',
      flow: [
        '网页或 App 新建对话',
        '长文档直接上传，让它在全文范围内检索',
        '要成稿时切 PPT Agent：先出结构，再逐页补内容',
        '结论回填到 NEXUS 的笔记或任务里',
      ],
      pitfalls: [
        '九个 AI 图标其实只有三件事：AI 编程 4 个、通用对话 4 个、特定场景 1 个，入口多不等于能力强',
        '主力最后只留 WorkBuddy + 千问网页版，其余降为备选，否则每天时间都耗在切换上',
      ],
      tags: ['主力', '对话', '长上下文'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: '书生·端砚',
      vendor: '书生（InternLM）',
      status: 'primary',
      description: '国产模型聚合入口，注册送 5 亿 Token 套餐，一个 Key 同时兼容 OpenAI 与 Anthropic 两种接口格式。',
      usage: '当统一模型入口用：DeepSeek V4、GLM-5.3、Qwen3.8、Kimi、MiniMax 都从这条线调。',
      flow: [
        '注册并领取 5 亿 Token 套餐',
        '拿 Key 后按 OpenAI 或 Anthropic 任一格式接入',
        '把 DSH 的默认通道指向端砚',
        '关掉原以为在用的两条官方通道，避免重复计费',
      ],
      pitfalls: [
        '原以为一直在用官方 DeepSeek，实际流量一直走书生云托管——关通道前先核对真实出口',
        '同一个 Key 支持两套接口格式，别把 base 路径混着配',
      ],
      tags: ['主力', '聚合入口', '双协议'],
      local: false,
      config: { note: '同一 Key 兼容 OpenAI / Anthropic 两种格式；套餐注册送 5 亿 Token' },
      updatedAt: now,
    },
    {
      id: uid(),
      name: '阿里云百炼 · 通义千问 API',
      vendor: '阿里云',
      status: 'primary',
      description: '百炼平台的 OpenAI 兼容推理服务，qwen3.8-max 这类模型的直连通道，也是「智能体应用」的底座。',
      usage: '需要把模型接进自己的脚本或工具时走这里；零代码搭 Agent 优先用百炼的「智能体应用」，账号是现成的。',
      flow: [
        '在百炼控制台开通模型并创建 API Key',
        '复制「OpenAI 兼容」Base URL，末尾带 /compatible-mode/v1',
        '接进 WorkBuddy 时再补一段 /chat/completions',
        '模型 ID 填 qwen3.8-max 这种完整名',
        '先发一条最小请求验证连通，再批量跑',
      ],
      pitfalls: [
        'Key 类型和 Base URL 必须匹配，混用直接报「密钥无效」',
        '不要填 Coding Plan 的专属地址，那不是通用推理入口',
        '300 元学生券要手动关掉「免费额度用完即停」，否则额度一到就静默失败',
      ],
      tags: ['主力', 'OpenAI 兼容', '自建应用'],
      local: false,
      config: {
        baseUrl: 'https://ws-wkjjf8f24r4shs32.cn-beijing.maas.aliyuncs.com/compatible-mode/v1',
        modelName: 'qwen3.8-max',
        note: 'WorkBuddy 中需在末尾补 /chat/completions',
      },
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'DeepSeek（接进 QQ 的陪伴号）',
      vendor: 'DeepSeek / 自建链路',
      status: 'primary',
      description: '用一个 QQ 小号承载的 AI 陪伴机器人：协议端把消息转成 WebSocket，DSH 收到后调 DeepSeek 生成回复。',
      usage: '陪伴与人格化对话实验；人格和记忆交给 dsh-companion-core，消息链路交给 dsh-napcat-bridge。',
      flow: [
        'QQ 小号 3405854920 登录',
        'SnowLuma 注入协议端，暴露 ws://127.0.0.1:8643/ws',
        'DSH 装 dsh-napcat-bridge 插件连上这个 ws',
        'DSH 调 DeepSeek 生成回复并回写 QQ',
        '人格与长期记忆由 dsh-companion-core 维护',
      ],
      pitfalls: [
        'NapCat 会被风控踢下线，掉线先查协议端，不是模型的问题',
        'SQLITE_READONLY：WAL 抢锁报 errno=8，把 journal_mode 改成 DELETE 就好了',
        'QQ → 协议端 → DSH 三段任意一段断都表现为"不回话"，要按链路顺序排查',
      ],
      tags: ['自建', 'QQ', '陪伴'],
      local: false,
      config: {
        baseUrl: 'ws://127.0.0.1:8643/ws',
        modelName: 'deepseek-chat',
        note: 'SnowLuma 协议端 → dsh-napcat-bridge → DSH',
      },
      updatedAt: now,
    },

    /* ---------------- 试过用过 ---------------- */
    {
      id: uid(),
      name: 'Claude（Opus 5.5）',
      vendor: 'Anthropic',
      status: 'tried',
      description: '编程 Agent 能力最强的闭源模型，贵、额度紧，只在关键改造上开。',
      usage: '复杂重构、跨文件改造这类高难度编程任务；日常小改换便宜模型。',
      flow: [
        '先确认这次任务值得花额度',
        '相关文件一次性给全，减少来回',
        '让它先出改动计划再动手',
        '拿到 diff 自己跑测试验证',
      ],
      pitfalls: [
        '限额是五小时滚动窗口，从第一条消息起算，不是零点重置',
        '生成 Word 这类长输出会占掉整段会话额度，不是按次数扣',
        '贵且紧，别拿它跑批量小任务',
      ],
      tags: ['编程 Agent', '闭源', '额度紧'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'ChatGPT（GPT-6 Astra）',
      vendor: 'OpenAI',
      status: 'tried',
      description: '综合能力最均衡的通用对话模型，型号多、价格梯度大。',
      usage: '跨领域问答、需要稳定输出的中长文；预算敏感时切便宜型号。',
      flow: [
        '按任务难度选型号',
        '先给约束再给材料',
        '可复用的结果落到 Prompt 库',
      ],
      pitfalls: [
        '便宜型号很便宜（Terra 输入约 $1/百万 token），贵型号差距大，别默认开最贵的',
        '换型号结论差异明显，重要结论要交叉验证',
      ],
      tags: ['对话', '通用', '性价比'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: '即梦',
      vendor: '字节跳动',
      status: 'tried',
      description: 'AI 图像与视频生成工具，文生图、文生视频一体。',
      usage: '社团纳新 AI 海报（文案 + 文生文 + 文生图提示词）、MV 制作管线（48 张成片）、真人实拍感短视频。',
      flow: [
        '先用文生文把文案压成画面描述',
        '把描述拆成主体 / 场景 / 光线 / 镜头 / 风格',
        '文生图批量出图，挑 48 张进 MV 管线',
        '视频提示词分五段给：中文主词、中文负面、英文正词、英文负面各一份',
        '成片按镜头顺序在剪辑里对齐',
      ],
      pitfalls: [
        '视频提示词必须分段分语言写，混成一段模型会丢约束',
        '海报类先定文案再生成图，反过来会一直改图',
      ],
      tags: ['图像', '视频', '提示词'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'Ollama',
      vendor: '本地运行时',
      status: 'tried',
      description: '本地模型运行器（不是记忆库），一条命令拉起 OpenAI 兼容服务。',
      usage: '断网或隐私场景的兜底；设备是联想 T14 Gen3、16G 内存、Win11 核显，只能跑 7B-8B。',
      flow: [
        '装好后 ollama pull 模型',
        '首选 Qwen3 8B；备选 DeepSeek-R1 7B 蒸馏、轻量 Phi-3 Mini',
        '必须选 Q4_K_M 量化，否则 16G 内存吃不下',
        '本地调用走 127.0.0.1:11434',
        '不用时关掉 11434 端口',
      ],
      pitfalls: [
        '核显 + 16G 是硬上限，别试 14B 以上',
        '不量化或量化等级太高会 OOM',
        '11434 默认监听会被局域网白嫖，不用就关',
      ],
      tags: ['本地', '量化', 'OpenAI 兼容'],
      local: true,
      config: {
        baseUrl: 'http://127.0.0.1:11434/v1',
        modelName: 'qwen3:8b',
        note: 'Q4_K_M 量化；不用时关闭 11434 端口',
      },
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'OpenCode',
      vendor: '开源社区',
      status: 'tried',
      description: '开源编程 Agent，接口地址可改，自带 9 个免费模型。',
      usage: '想白嫖编程 Agent 时的第一站；免费池全是 Flash 或小模型，适合改小文件。',
      flow: [
        '安装后把接口地址指向自己的网关或端砚',
        '先用自带免费模型试水',
        '任务变复杂再换付费模型',
      ],
      pitfalls: ['9 个免费模型全是 Flash 或小模型，别指望它做大型重构'],
      tags: ['开源', '编程 Agent', '免费额度'],
      local: false,
      config: { note: '接口地址可改；自带 9 个免费模型（Flash / 小模型）' },
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'Codex',
      vendor: 'OpenAI',
      status: 'tried',
      description: '编程 Agent，被固定成每日归档的三个来源之一。',
      usage: '每天 21:00 的归档流程里只保留摘要，追加到当日记录。',
      flow: [
        '固定三来源：WorkBuddy、Codex、工作区「每日素材」文件夹',
        '21:00 触发归档',
        '只把摘要追加进当日文件，不搬全文',
      ],
      pitfalls: ['归档只留摘要，全文搬进来当日文件很快就读不动了'],
      tags: ['编程 Agent', '日报归档'],
      local: false,
      config: { note: '每日 21:00 归档三来源之一，只追加摘要' },
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'GLM / MiniMax / Kimi',
      vendor: '智谱 / MiniMax / 月之暗面',
      status: 'tried',
      description: '三家国产模型，不单独开户，统一从端砚这条线调。',
      usage: 'GLM-5.3 用来做编程类对比（编程榜第 2）；MiniMax-M3 上下文 1M，处理超长材料最快；Kimi-K2.6 慢，只在需要它的语气时用。',
      flow: [
        '在端砚里选模型名',
        '按任务分工：编程看 GLM、长文看 MiniMax、语气看 Kimi',
        '同一 prompt 横向对比后再定',
      ],
      pitfalls: [
        'Kimi-K2.6 只有 37 tok/s，长输出会明显拖时间',
        'MiniMax-M3 虽然 1M 上下文，也别把整个仓库一次塞进去，检索仍然更稳',
      ],
      tags: ['国产模型', '聚合调用', '对比'],
      local: false,
      updatedAt: now,
    },

    /* ---------------- 评估过未主力 ---------------- */
    {
      id: uid(),
      name: '扣子 Coze / Dify / 腾讯元器',
      vendor: '零代码平台',
      status: 'evaluated',
      description: '三个零代码 Agent 搭建平台，拖节点就能拼出工作流。',
      usage: '评估过一阵，没作为主力：同类需求直接用阿里云百炼的「智能体应用」，账号现成、迁移成本低。',
      flow: [
        '注册平台',
        '拖节点搭一个最小工作流',
        '对比接入成本与可迁移性',
        '结论：优先百炼智能体应用',
      ],
      pitfalls: [
        '额度与能力绑在平台里，工作流迁移成本高',
        '平台越多维护成本越高，同类只留一个',
      ],
      tags: ['零代码', 'Agent 搭建', '评估'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: 'Qoder CN / JoyCode',
      vendor: '阿里 / 京东',
      status: 'evaluated',
      description: '两款国产 AI 编程客户端，补全和 Agent 模式都能用。',
      usage: 'Qoder 的补全无限量、Quest 模式最强；JoyCode 作为备选。',
      flow: [
        '装进 IDE 当补全用',
        '复杂任务切 Quest 模式',
        '积分不够时回退普通补全',
      ],
      pitfalls: [
        '额度绑死在客户端内，接不进统一入口（WorkBuddy、端砚都收不了）',
        '300 积分只够跑 2-4 个任务，重活别指望它',
      ],
      tags: ['编程', 'IDE 插件', '额度受限'],
      local: false,
      updatedAt: now,
    },
    {
      id: uid(),
      name: '文心一言（ERNIE 5.1）',
      vendor: '百度',
      status: 'evaluated',
      description: '百度的通用对话模型，目前只在知识笔记层面了解，没有接进工作流。',
      usage: '查资料时对照一下中文语境的回答；WorkBuddy 里也没接，要用得手动加。',
      flow: [
        '网页端直接问',
        '结论只作参考，不进正式流程',
      ],
      pitfalls: ['WorkBuddy 默认模型列表不含文心，需要自己手动接'],
      tags: ['对话', '知识笔记', '未接入'],
      local: false,
      updatedAt: now,
    },
  ]
}

/**
 * 演示数据：日期相对今天生成，保证日历/任务/学习统计开箱即用。
 * 出厂默认不再用它（见文件末尾 createSeed），只留给设置页「恢复演示数据」。
 */
export function createDemoSeed(): NexusData {
  return {
    version: 1,
    profile: {
      name: 'Explorer',
      tagline: '认识自己，理解世界，构建自己的未来',
      avatarInitials: 'EX',
    },
    settings: { dailyLearningGoal: 20 },
    thoughts: [
      {
        id: uid(),
        title: '注意力是唯一真正的货币',
        category: 'Philosophy',
        tags: ['注意力', '自由', '西蒙'],
        favorite: true,
        createdAt: daysAgo(21) + 'T21:14:00.000Z',
        updatedAt: daysAgo(2) + 'T10:30:00.000Z',
        content: `> "信息的丰饶，造成注意力的贫瘠。" —— 赫伯特·西蒙

这个观点我思考了三周，今天有了新的表述：

## 核心主张
财富的本质不是金钱，而是**可自由支配的注意力**。金钱可以再赚，但注意力花掉就没了。

## 三个推论
1. 算法推荐的商业模式，本质上是在竞拍我的注意力
2. "免费"的产品最贵——付费的是我的心智
3. 保护注意力 = 保护自由意志的物理基础

## 待验证
- 注意力是否可以像肌肉一样训练？下一个话题。`,
        revisions: [
          {
            id: uid(),
            content: `一开始的想法比较粗糙：\n\n信息越多，注意力越稀缺。社交媒体在收割注意力。\n\n还没想到"自由意志"这一层。`,
            savedAt: daysAgo(21) + 'T21:14:00.000Z',
          },
        ],
      },
      {
        id: uid(),
        title: 'LLM 是在"理解"还是"匹配模式"？',
        category: 'Technology',
        tags: ['AI', '认知科学', '涌现'],
        favorite: false,
        createdAt: daysAgo(12) + 'T13:00:00.000Z',
        updatedAt: daysAgo(4) + 'T09:20:00.000Z',
        content: `## 争论
两种立场：
- **压缩派**：LLM 是有损压缩器，压缩即智能
- **随机鹦鹉派**：只是高维统计相关性，没有世界模型

## 我的中间立场
这个问题可能问错了。"理解"本身没有清晰的定义——如果系统内部形成了对世界的**一致内部状态**（可被探针读出），那与人类理解的区别是程度而非种类。

## 实验思路
- 用对比提示探测一致性
- 观察小模型到中等规模的质变点`,
        revisions: [],
      },
      {
        id: uid(),
        title: '决策疲劳：为什么重要决定要放在早上',
        category: 'Psychology',
        tags: ['决策', '认知资源'],
        favorite: false,
        createdAt: daysAgo(8) + 'T22:00:00.000Z',
        updatedAt: daysAgo(8) + 'T22:00:00.000Z',
        content: `决策会消耗一种有限资源——这解释了两件事：

1. 为什么晚上容易冲动消费和刷手机
2. 为什么乔布斯和扎克伯格把服装决策固化掉

应用：把 NEXUS 里的每日规划放在早晨第一次打开时完成。`,
        revisions: [],
      },
      {
        id: uid(),
        title: '分工的当代形态：个体也要给自己分工',
        category: 'Economics',
        tags: ['国富论', '效率'],
        favorite: false,
        createdAt: daysAgo(30) + 'T20:00:00.000Z',
        updatedAt: daysAgo(15) + 'T20:00:00.000Z',
        content: `斯密说分工提高效率。当代的分工不再只是人与人之间，还包括**人与工具之间**。

AI 时代的个人分工原则：
- 创造性判断留给自己
- 可复制的执行交给自动化`,
        revisions: [],
      },
      {
        id: uid(),
        title: '关于"成为系统思考者"的个人宣言',
        category: 'Personal Thoughts',
        tags: ['元认知', '长期主义'],
        favorite: true,
        createdAt: daysAgo(40) + 'T08:00:00.000Z',
        updatedAt: daysAgo(40) + 'T08:00:00.000Z',
        content: `我不想只做知识的消费者，想做知识的生产者。

三个承诺：
- 每周写一次深度思考
- 每月复盘一次认知变化
- 不用"收藏"代替"理解"`,
        revisions: [],
      },
    ],
    // 日记已下线（只保留记忆文档与 Obsidian），网站不再播种日记内容
    journals: [],
    moods: [
      ...[13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map((d, idx) => ({
        id: uid(),
        date: daysAgo(d),
        mood: [3, 4, 3, 2, 3, 4, 4, 3, 2, 3, 4, 5, 4, 4][idx] ?? 3,
        energy: [3, 3, 2, 2, 3, 4, 3, 3, 2, 2, 4, 4, 4, 3][idx] ?? 3,
        tags: idx % 4 === 0 ? ['散步'] : idx % 3 === 0 ? ['深度工作'] : [],
        note: idx === 5 ? '和朋友的深谈很充电' : idx === 10 ? '早起的效果显著' : '',
      })),
    ],
    lifeEvents: [
      {
        id: uid(),
        type: 'event',
        title: '写下第一行代码',
        description: '在图书馆偶然翻开一本 Python 书，人生轨道偏转的起点。',
        date: '2019-03-16',
      },
      {
        id: uid(),
        type: 'decision',
        title: '决定将方向转向 AI 工程',
        description: '在后台开发的舒适区与 AI 的不确定性之间，选择了后者。',
        date: '2023-06-01',
        outcome: '转型期比预期长，但接触到了真正着迷的问题。',
        lesson: '重大决策不要在情绪高点做，等三天再确认。',
      },
      {
        id: uid(),
        type: 'summary',
        title: '阶段性总结：从消费者到构建者',
        description: '过去两年最大的变化：从阅读他人观点，到形成并检验自己的观点。',
        date: daysAgo(60),
      },
    ],
    courses: [
      {
        id: uid(),
        title: '西方哲学史（斯通普弗）',
        category: 'Philosophy',
        description: '按问题史而非人物史梳理：存在、认识、自由、正义四条线。',
        progress: 0,
        createdAt: daysAgo(50) + 'T10:00:00.000Z',
        updatedAt: daysAgo(1) + 'T10:00:00.000Z',
        points: [
          { id: uid(), content: '前苏格拉底：本原问题', mastered: true },
          { id: uid(), content: '柏拉图：理念论与洞穴', mastered: true },
          { id: uid(), content: '亚里士多德：四因说', mastered: true },
          { id: uid(), content: '休谟：因果怀疑', mastered: true },
          { id: uid(), content: '康德：先验综合判断', mastered: true },
          { id: uid(), content: '黑格尔：辩证法', mastered: false },
          { id: uid(), content: '尼采：重估一切价值', mastered: false },
          { id: uid(), content: '分析哲学转向', mastered: false },
        ],
      },
      {
        id: uid(),
        title: '认知心理学导论',
        category: 'Psychology',
        description: '记忆、注意、决策——理解自己的认知机制。',
        progress: 0,
        createdAt: daysAgo(30) + 'T10:00:00.000Z',
        updatedAt: daysAgo(2) + 'T10:00:00.000Z',
        points: [
          { id: uid(), content: '工作记忆容量限制', mastered: true },
          { id: uid(), content: '间隔重复效应', mastered: true },
          { id: uid(), content: '双系统理论（卡尼曼）', mastered: true },
          { id: uid(), content: '可得性启发式', mastered: false },
          { id: uid(), content: '认知失调', mastered: false },
        ],
      },
      {
        id: uid(),
        title: '动手学机器学习',
        category: 'Artificial Intelligence',
        description: '从零实现经典模型，理解每个公式的来历。',
        progress: 0,
        createdAt: daysAgo(20) + 'T10:00:00.000Z',
        updatedAt: daysAgo(0) + 'T10:00:00.000Z',
        points: [
          { id: uid(), content: '线性回归 + 梯度下降', mastered: true },
          { id: uid(), content: '逻辑回归与交叉熵', mastered: true },
          { id: uid(), content: '反向传播推导', mastered: true },
          { id: uid(), content: '注意力机制', mastered: false },
          { id: uid(), content: 'Transformer 结构', mastered: false },
          { id: uid(), content: 'RLHF 流程', mastered: false },
        ],
      },
      {
        id: uid(),
        title: '深入理解计算机系统（CSAPP）',
        category: 'Computer Science',
        description: '补底层：从比特到进程。',
        progress: 0,
        createdAt: daysAgo(45) + 'T10:00:00.000Z',
        updatedAt: daysAgo(7) + 'T10:00:00.000Z',
        points: [
          { id: uid(), content: '浮点数表示', mastered: true },
          { id: uid(), content: '缓存层次结构', mastered: true },
          { id: uid(), content: '链接与加载', mastered: false },
          { id: uid(), content: '虚拟内存', mastered: false },
        ],
      },
    ],
    learningRecords: [
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => ({
        id: uid(),
        date: daysAgo(d),
        minutes: [25, 40, 0, 30, 20, 45, 35, 15, 50, 30][d],
        note: d === 0 ? '注意力机制的第二遍' : d % 3 === 0 ? '读书 + 笔记' : '',
      })),
    ],
    mistakes: [
      {
        id: uid(),
        question: '为什么 LayerNorm 用均值方差归一化后还要仿射变换（γ、β）？',
        answer: '保留网络对分布的自由调整能力；纯归一化会限制表达能力。',
        mastered: false,
        createdAt: daysAgo(3) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        question: '交叉熵损失对 logits 求导的形状是什么？',
        answer: 'softmax(logits) - onehot(labels)，即预测概率与标签之差。',
        mastered: true,
        createdAt: daysAgo(6) + 'T10:00:00.000Z',
      },
    ],
    tasks: [
      { id: uid(), title: '完成 NEXUS 的 Overview 页面', note: '卡片网格 + 快速记录', priority: 'high', dueDate: todayStr(), done: false, createdAt: daysAgo(1) + 'T09:00:00.000Z' },
      { id: uid(), title: '写周复盘', note: '', priority: 'medium', dueDate: todayStr(), done: false, createdAt: daysAgo(1) + 'T09:10:00.000Z' },
      { id: uid(), title: '整理注意力机制的笔记', note: '合并两份来源', priority: 'medium', dueDate: todayStr(), done: false, createdAt: daysAgo(0) + 'T08:00:00.000Z' },
      { id: uid(), title: '回复读书会邀约', note: '', priority: 'low', dueDate: daysAgo(-2), done: false, createdAt: daysAgo(2) + 'T14:00:00.000Z' },
      { id: uid(), title: '归还图书馆的书《思考，快与慢》', note: '', priority: 'low', dueDate: daysAgo(1), done: false, createdAt: daysAgo(3) + 'T10:00:00.000Z' },
      { id: uid(), title: '晨间散步 30 分钟', note: '', priority: 'low', done: true, createdAt: daysAgo(0) + 'T07:00:00.000Z' },
      { id: uid(), title: '配置本地 Ollama 环境', note: '为 AI Studio 做准备', priority: 'medium', dueDate: daysAgo(-5), done: false, createdAt: daysAgo(2) + 'T16:00:00.000Z' },
      { id: uid(), title: '整理九月的读书清单', note: '', priority: 'low', done: true, createdAt: daysAgo(4) + 'T11:00:00.000Z' },
    ],
    projects: [
      {
        id: uid(),
        title: 'NEXUS 数字操作系统',
        description: '以人为中心的个人智能系统：总览、AI 实验室、抖音时间线、玄学知识库、藏书阁与工具箱。',
        status: 'active',
        progress: 65,
        createdAt: daysAgo(14) + 'T10:00:00.000Z',
        updatedAt: daysAgo(0) + 'T09:00:00.000Z',
      },
      {
        id: uid(),
        title: '个人知识图谱原型',
        description: '把思想笔记连成图，观察观点之间的关联与演化。',
        status: 'planning',
        progress: 10,
        createdAt: daysAgo(7) + 'T15:00:00.000Z',
        updatedAt: daysAgo(3) + 'T15:00:00.000Z',
      },
      {
        id: uid(),
        title: 'RSS 阅读器（已完结）',
        description: '自用的极简订阅工具，跑了半年，稳定。',
        status: 'done',
        progress: 100,
        createdAt: daysAgo(90) + 'T10:00:00.000Z',
        updatedAt: daysAgo(30) + 'T10:00:00.000Z',
      },
    ],
    goals: [
      {
        id: uid(),
        title: '两年内形成自己的知识体系',
        description: '哲学 × 认知科学 × AI 三条主线交汇。',
        progress: 45,
        targetDate: '2027-06-01',
        milestones: [
          { id: uid(), title: '完成西方哲学史', done: false },
          { id: uid(), title: '完成认知心理学导论', done: true },
          { id: uid(), title: '输出 10 篇深度长文', done: false },
          { id: uid(), title: '搭建个人知识图谱', done: false },
        ],
        createdAt: daysAgo(120) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        title: '保持每周 4 次深度学习的节奏',
        description: '质量优先于时长。',
        progress: 70,
        milestones: [
          { id: uid(), title: '连续 8 周达成', done: true },
          { id: uid(), title: '连续 26 周达成', done: false },
        ],
        createdAt: daysAgo(80) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        title: '跑通一个本地 AI Agent 工作流',
        description: 'Ollama + 工具调用 + 自动日报。',
        progress: 25,
        targetDate: '2027-03-01',
        milestones: [
          { id: uid(), title: '本地跑通 7B 模型', done: true },
          { id: uid(), title: '实现工具调用循环', done: false },
          { id: uid(), title: '接入 NEXUS 数据', done: false },
        ],
        createdAt: daysAgo(40) + 'T10:00:00.000Z',
      },
    ],
    aiModels: createSeedModels(),
    // 演示数据自带模型/Agent/Prompt，标记为已播种，避免空态逻辑再回填一次
    aiModelsSeeded: true,
    agentsSeeded: true,
    promptsSeeded: true,
    agents: [
      {
        id: uid(),
        name: 'Research Agent',
        description: '给定研究问题，自动检索、阅读、汇总并产出结构化综述。',
        useCase: '文献调研 / 技术选型',
        steps: ['解析研究问题', '生成检索策略', '抓取与筛选资料', '交叉验证关键结论', '输出结构化综述'],
      },
      {
        id: uid(),
        name: 'Writing Agent',
        description: '从大纲到初稿：论点组织、例证填充、风格统一。',
        useCase: '长文写作 / 内容改稿',
        steps: ['理解写作意图', '生成文章大纲', '逐节展开初稿', '风格与语气统一', '自查逻辑漏洞'],
      },
      {
        id: uid(),
        name: 'Coding Agent',
        description: '阅读代码库上下文，实现功能并生成测试。',
        useCase: '功能开发 / 重构',
        steps: ['定位相关模块', '理解现有约定', '编写实现', '补充测试', '自查回归风险'],
      },
      {
        id: uid(),
        name: 'Analysis Agent',
        description: '对本地数据做统计与归因分析，产出可视化建议。',
        useCase: '学习数据 / 行为数据复盘',
        steps: ['加载本地数据', '清洗与聚合', '趋势与异常检测', '生成归因假设', '输出结论报告'],
      },
    ],
    prompts: [
      {
        id: uid(),
        title: '费曼式知识检验',
        tags: ['学习', '检验'],
        content: `你是我的学习搭档。我刚学完一个概念：{{概念}}。

请：
1. 用一个 10 岁孩子能懂的类比解释它
2. 提出 3 个由浅入深的问题来检验我是否真的理解
3. 指出这个概念最常见的误解

先只提问，不要给答案。`,
        createdAt: daysAgo(20) + 'T10:00:00.000Z',
        updatedAt: daysAgo(20) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        title: '代码审查（按影响排序）',
        tags: ['编程', '审查'],
        content: `审查以下代码变更。按「正确性 → 安全性 → 可读性 → 性能」的优先级输出问题列表，每条注明严重级别（blocker / warn / nit）：

{{代码}}`,
        createdAt: daysAgo(15) + 'T10:00:00.000Z',
        updatedAt: daysAgo(15) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        title: '观点拆解器',
        tags: ['思考', '批判性思维'],
        content: `我持有一个观点：{{观点}}。

请扮演最聪明的反对者：
1. 复述我的观点（检验理解）
2. 给出最强的三个反驳
3. 指出我可能没意识到的隐含前提

不要客套。`,
        createdAt: daysAgo(10) + 'T10:00:00.000Z',
        updatedAt: daysAgo(10) + 'T10:00:00.000Z',
      },
      {
        id: uid(),
        title: '结构化周复盘',
        tags: ['复盘', '生活'],
        content: `根据我本周的记录（任务、学习、情绪），生成一份周复盘：

1. 三个亮点（附证据）
2. 三个改进点（附可执行建议）
3. 下周一个最重要的聚焦

记录数据：{{数据}}`,
        createdAt: daysAgo(5) + 'T10:00:00.000Z',
        updatedAt: daysAgo(5) + 'T10:00:00.000Z',
      },
    ],
    experiments: [
      {
        id: uid(),
        title: '不同温度参数对创意写作的影响',
        date: daysAgo(12),
        model: 'DeepSeek',
        hypothesis: 'temperature 0.8 比 0.2 在开放性写作中更有惊喜，但 1.2 以上失控。',
        result: '基本符合假设；0.7 是写作的甜点区，1.0 适合头脑风暴。',
        status: 'done',
      },
      {
        id: uid(),
        title: '本地 7B 模型能否胜任个人日报生成',
        date: daysAgo(3),
        model: 'Ollama',
        hypothesis: '7B 模型对模板化摘要任务足够。',
        result: '（待验证）计划接入 NEXUS 的本地数据做实测。',
        status: 'planned',
      },
    ],
    weeklyReviews: [
      {
        id: uid(),
        weekStart: daysAgo(7),
        highlights: '坚持了 5 天晨间学习；注意力笔记合并完成。',
        reflections: '周五晚上被短视频偷走近 2 小时，需要在 Self Space 里观察这个模式。',
        nextWeek: '把 NEXUS 的 Life 模块打磨到日常可用。',
      },
    ],
    books: createSeedBooks(),
    booksSeeded: true,
  }
}

/**
 * 出厂数据：只有界面骨架，没有任何示例任务、目标、书或 AI 履历。
 *
 * 为什么不再播种演示内容：exe 已经自成一派，新装后第一件事就是导入自己的
 * 备份或直接开记 —— 四五条假任务只是要先删干净的干扰。
 * 想看点例子用设置页的「恢复演示数据」（走 createDemoSeed）。
 *
 * 各 *Seeded 标记置 true 很关键：normalize 看到「空数组 + 未接管」会以为
 * 是旧版本数据，又把示例灌回来。
 */
export function createSeed(): NexusData {
  return {
    version: 1,
    profile: {
      name: 'Explorer',
      tagline: '认识自己，理解世界，构建自己的未来',
      avatarInitials: 'EX',
    },
    settings: { dailyLearningGoal: 20 },
    thoughts: [],
    journals: [],
    moods: [],
    lifeEvents: [],
    courses: [],
    learningRecords: [],
    mistakes: [],
    tasks: [],
    projects: [],
    goals: [],
    aiModels: [],
    aiModelsSeeded: true,
    agentsSeeded: true,
    promptsSeeded: true,
    agents: [],
    prompts: [],
    experiments: [],
    weeklyReviews: [],
    books: [],
    booksSeeded: true,
    booksSeedPatch: CURRENT_SEED_PATCH,
  }
}
