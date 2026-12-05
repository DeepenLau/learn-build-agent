import type { ProjectLesson } from './guide';
import {
  contextStarter,
  contextLifecycleProject,
  contextProject,
  contextPairingStarter,
  contextFollowupStarter,
} from './context-project';

const input = '2026-10 华东销售额是多少？';
const sample = {
  answer: '已根据查询事实组织说明，金额单位为分。',
  facts: [
    {
      status: 'found',
      amountCents: 180000,
      rowIds: ['s5', 's6'],
      filters: { month: '2026-10', region: '华东' },
      dataset: 'course-sales-v1',
      unit: '分',
    },
  ],
  errors: [],
};

const common = {
  stage: 'S3',
  version: '2',
  checksVersion: '1',
  status: 'published' as const,
  streaming: true,
  input,
  sampleOutput: sample,
  sampleResult: sample,
};

export const contextLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'context-lifecycle',
    title: '让完整对话留在选中的会话',
    order: 400,
    check: 'context-lifecycle',
    prerequisites: ['完成「修复多发一次的循环并核对中断」，能核对 runAgent 的完整工具轮和事实来源；无需真实模型配置'],
    legacyTopics: ['3.1', '3.2'],
    starter: contextStarter,
    reference: contextLifecycleProject,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-session.ts', 'src/context-prompt.ts'],
      intro: {
        summary: '本课为业务助理 Agent 接入会话读写接口，在一次运行完整结束后把本轮用户问题、完整模型输出与工具回执保存到当前选中的会话。',
        scaffoldNotice: {
          text: '练习起点已提供 src/context-session.ts（会话结构校验、完整轮检验与追加函数）和 src/context-prompt.ts（连续追问指令）。本课修改 src/contracts.ts、src/agent.ts 和 src/main.ts 完成保存接线；下一课再把历史轮次送入新请求，长期偏好与持久任务检查点分别在 S3 后续课时和 S5 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-session.ts',
              snippet: 'export function readSession(value: unknown, id: string): Session {',
              endSnippet: 'export function appendTurn(session: Session, items: unknown[]): Session {',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点完成一次月份查询，再查看 src/agent.ts 的历史数组初始化位置，确认当前工程每次运行都会新建空白 history。',
          expectedPhenomenon: '单次查询可以正常返回事实，但运行结束后不会写入会话记录，下一次提问也拿不到上一轮内容。',
          anchor: {
            target: 'starter',
            file: 'src/agent.ts',
            snippet: "const history: unknown[] = [{ role: 'user', content: input }];",
          },
        },
        notes: [
          {
            title: '一次运行、会话、长期偏好和任务检查点分别管什么？',
            body: '单次运行的请求数、工具数和取消信号在结束后立即释放。会话把多次完整问答按顺序连在一起，支持新建和切回旧会话；跨会话长期偏好在偏好课单独管理；任务检查点负责保存未完成业务任务的执行位置，在 S5 展开。',
          },
          {
            title: '会话保存在哪里，容量上限是多少？',
            body: '网页端保存在独立的本地记录中，导出的独立工程由本地服务写入 .project-conversations.json。单个会话上限 16 KB，最多保留 8 个会话；停止或失败时不提交残缺轮。',
          },
        ],
      },
      criteria: [
        {
          id: 'adapters-session-interface',
          label: '扩展 Adapters.session 契约',
          hint: '在 src/contracts.ts 的 Adapters 中增加可选 session，包含 id、异步 load() 和 save(value)，保留原有接口。',
          anyOf: ['adapters.*session', 'contracts.ts.*session', 'load.*save', '会话.*接口'],
        },
        {
          id: 'agent-context-onturn',
          label: 'runAgent 接收 context 并交回本轮',
          hint: '给 src/agent.ts 的 runAgent 增加可选 context（items 与 onTurn），把 response.output 追加移到 decide 之后并在成功出口通过 onTurn 交回新增项。',
          anyOf: ['onturn', 'context.*items', 'response.output', '成功.*交回', '完整轮'],
        },
        {
          id: 'main-save-completed-turn',
          label: 'main 读取会话并在成功后保存',
          hint: '在 src/main.ts 读取会话、合并 contextInstructions、本课先传 items: []，运行成功后用 appendTurn 和 session.save 保存。',
          anyOf: ['readsession', 'appendturn', 'session.save', 'contextinstructions', '保存.*会话'],
        },
      ],
      referencePrompt: '在 src/contracts.ts 的 Adapters 增加可选 session（id、load、save）；在 src/agent.ts 给 runAgent 增加可选 context 参数（items 与 onTurn），把 response.output 追加移到 decide 之后并在成功出口通过 onTurn 交回本轮新增项；在 src/main.ts 用 readSession 读取会话、合并 contextInstructions 并先传 items: []，运行成功后用 appendTurn 和 session.save 保存完整轮。',
      assistant: {
        intentSummary: '已在 src/contracts.ts、src/agent.ts 与 src/main.ts 接通会话读写与成功出口落盘。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/contracts.ts',
              snippet: 'session?: { id: string; load(): Promise<unknown>; save(value: unknown): Promise<void> };',
            },
            text: '会话持久化作为宿主适配器边界接入，业务工程不直接读写浏览器存储或本地磁盘文件。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/agent.ts',
              snippet: 'const previous = context?.items ?? [];',
              endSnippet: 'function finish<T>(answer: T): T { context?.onTurn?.(history.slice(previous.length)); return answer; }',
            },
            text: 'runAgent 把 response.output（含最终响应）统一在 decide 后写入 history，只在所有事实核验通过的成功出口调用 onTurn，失败或停止不会触发提交。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: [], onTurn: items => { completed = items; } });",
              endSnippet: 'await adapters.session?.save(appendTurn(session, completed));',
            },
            text: 'main 先校验旧会话再执行查询，本课暂传 items: []，待完整轮产生后再调用 appendTurn 校验并落盘。',
            simulationNote: '验收套件使用独立的模拟会话，不会改写你在业务账本中保存的连续会话记录。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对完整轮保存与异常拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'context-output',
    title: '把完整输出带入下一次请求',
    order: 410,
    check: 'context-output',
    prerequisites: ['完成「让完整对话留在选中的会话」，能找到已保存的用户问题、模型 output 和回执'],
    legacyTopics: ['1.6', '3.2', '3.3', '10.3'],
    starter: contextLifecycleProject,
    reference: contextProject,
    suggestedInputs: [
      { label: '追问上个月', input: '那上个月呢？', note: '先运行默认查询再追问', requiresHistory: true },
      { label: '追问同月华南', input: '那华南呢？', note: '承接上一轮月份锚点', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-session.ts', 'src/agent.ts', 'src/context-prompt.ts'],
      intro: {
        summary: '本课把已保存的最近完整轮原始项通过 historyFor(session) 送入下一次模型请求，让追问可以承接同会话中的月份、地区与渠道锚点。',
        scaffoldNotice: {
          text: 'src/context-session.ts 已实现 historyFor（选取最近 3 个完整轮并展开原始项），src/agent.ts 也已支持把 context.items 拼在本次用户问题前。本课只修改 src/main.ts 一处接线；按 Token 预算裁剪历史和生成摘要会在后续上下文预算课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-session.ts',
              snippet: 'export function historyFor(session: Session) {',
              endSnippet: '  return session.turns.slice(-3).flatMap(turn => turn.items);',
            },
          ],
        },
        observe: {
          prompt: '先用练习起点查询「2026-10 华东销售额是多少？」，再在 src/main.ts 查看传入 runAgent 的 items 参数。',
          expectedPhenomenon: '虽然完整轮已写入会话，但 src/main.ts 仍传 items: []，下一次请求只带本次问题，追问「那上个月呢？」无法沿用 2026-10 华东锚点。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: "const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: [], onTurn: items => { completed = items; } });",
          },
        },
        notes: [
          {
            title: '为什么带入完整 output 项，而不是只拼上一轮回答文字？',
            body: 'output_text 只用于界面展示；原始 output 还保留 reasoning、message、function_call 以及配套的 function_call_output。直接传递原始项能维持模型调用与回执结构，也避免把工具输出中的文本误提到 instructions。',
          },
          {
            title: '保存 8 轮与发送 3 轮的上限怎么分工？',
            body: 'appendTurn 在会话中保留最近 8 个完整轮，historyFor 每次提取最近 3 个完整轮送给模型。这里先用固定轮数控制体积，超出会话或请求上限时直接报错，不私自拆散工具配对。',
          },
        ],
      },
      criteria: [
        {
          id: 'pass-history-for-session',
          label: '传入 historyFor(session)',
          hint: '在 src/main.ts 把传给 runAgent 的 items: [] 改成 items: historyFor(session)，将最近完整轮原始项送入新请求。',
          anyOf: ['historyfor', '历史.*送入', '历史.*带入', '最近.*完整轮', 'items.*session'],
        },
        {
          id: 'keep-single-append-and-raw-items',
          label: '保持唯一提问入口与原始项',
          hint: '继续由 runAgent 追加本次用户问题，不在 src/main.ts 重复追加，也不把历史改写成纯文本字符串。',
          anyOf: ['原始项', '完整.*output', 'runagent.*追加', '不.*重复追加', '保留.*追加'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修改 src/main.ts，把传给 runAgent 的 items: [] 改为 items: historyFor(session)，带入最近完整轮的原始项（包含完整 output 与回执），并继续由 runAgent 统一追加本次用户问题。',
      assistant: {
        intentSummary: '已在 src/main.ts 将 items 切换为 historyFor(session)，后续请求会携带最近 3 个完整轮的原始项。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: historyFor(session), onTurn: items => { completed = items; } });",
            },
            text: 'main 只把 historyFor(session) 传给 runAgent，本次用户问题仍由 runAgent 在历史末尾追加一次，保证追问请求中旧轮次在前、新问题在后。',
            simulationNote: '先用默认输入查询 2026-10 华东，再点下方「追问上个月」填入并运行，模拟器会从同会话已配对结果取锚点并发起 2026-09 华东查询（150000 分，来源 s1/s2），不会用 10 月的 s5/s6 冒充新事实。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-session.ts',
              snippet: 'return session.turns.slice(-3).flatMap(turn => turn.items);',
            },
            text: 'historyFor 先按整轮切片再展开 items，确保 reasoning、function_call、function_call_output 与终答一起保留。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对历史原始项携带与跨月追问',
        },
      },
    },
  },
  {
    ...common,
    id: 'context-pairing',
    title: '按完整轮保留调用与回执',
    order: 420,
    check: 'context-pairing',
    prerequisites: ['完成「把完整输出带入下一次请求」，能按 call_id 在历史中找到原调用和反馈'],
    legacyTopics: ['2.9', '2.10', '3.3', '3.4'],
    starter: contextPairingStarter,
    reference: contextProject,
    suggestedInputs: [
      { label: '追问上个月', input: '那上个月呢？', note: '先运行默认查询再追问', requiresHistory: true },
      { label: '追问同地区线上', input: '同地区线上呢？', note: '承接上一轮月份和地区', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/agent.ts'],
      intro: {
        summary: '本课修复 historyFor 过滤掉 function_call 导致的调用回执断链问题，确保送入模型的每一轮历史都按完整轮成对保留。',
        scaffoldNotice: {
          text: '练习起点在 src/context-session.ts 的 historyFor 中故意过滤掉了 function_call，其余的 readSession、validateTurn 与 src/main.ts 接线均已就绪。本课只修复 src/context-session.ts 的 historyFor；按预算精简大回执在进阶课「精简工具结果并保留查询依据」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-session.ts',
              snippet: 'export function validateTurn(items: unknown[]) {',
              endSnippet: "if (pending.size || !answered) throw new Error('context_error：只保存调用已配对并取得终答的完整轮');",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察首次明确查询通过后，连续追问为何在调用与回执配对检查上失败。',
          expectedPhenomenon: '起点里的 historyFor 过滤掉了 function_call，导致发往下一轮请求的历史中只剩孤立的 function_call_output 回执。',
          anchor: {
            target: 'starter',
            file: 'src/context-session.ts',
            snippet: "return session.turns.slice(-3).flatMap(turn => turn.items.filter(item => record(item).type !== 'function_call'));",
          },
        },
        notes: [
          {
            title: '为什么调用配对校验必须按用户轮分组？',
            body: '同一轮内 call_id 不能重复，且每个 function_call 必须先于它唯一的 function_call_output；但不同轮之间供应商可能复用相同的 call_id，因此 validateTurn 逐轮独立校验，不能用全局 Map 互相覆盖。',
          },
          {
            title: '工具回执里的文字能改写系统指令吗？',
            body: 'function_call_output.output 始终是数据项，不会升级为 instructions 或改变允许的工具范围；readSession 同时拦截历史中夹带的 system 与 developer 角色项，损坏记录不会静默当作空会话。',
          },
        ],
      },
      criteria: [
        {
          id: 'remove-call-filter',
          label: '恢复 historyFor 展开整轮原始项',
          hint: '在 src/context-session.ts 的 historyFor 中去掉过滤 function_call 的 filter，直接返回 turn.items。',
          anyOf: ['historyfor', 'function_call', 'turn.items', '去掉.*过滤', '移除.*过滤'],
        },
        {
          id: 'keep-turn-pairing',
          label: '保持调用、回执与推理成对完整',
          hint: '按最近 3 个完整轮保留 reasoning、function_call、function_call_output 和终答，同时保留 readSession 的完整性校验。',
          anyOf: ['配对', '完整轮', '调用.*回执', 'readsession', '孤立.*回执'],
        },
      ],
      referencePrompt: '修复 src/context-session.ts 的 historyFor：去掉过滤 function_call 的逻辑，直接对最近 3 个完整轮展开全部 turn.items，确保 reasoning、function_call、function_call_output 与终答成对保留，并保持 readSession 和 validateTurn 校验不变。',
      assistant: {
        intentSummary: '已修复 src/context-session.ts 的 historyFor，完整展开最近 3 轮中的调用、回执与终答。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/context-session.ts',
              snippet: 'export function historyFor(session: Session) {',
              endSnippet: '  return session.turns.slice(-3).flatMap(turn => turn.items);',
            },
            text: '不再单独剔除 function_call，历史项以完整用户轮为单位进出请求，消除孤立回执。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-session.ts',
              snippet: "if (item.role !== undefined && item.role !== 'assistant') throw new Error('context_error：历史不能新增用户、system 或 developer 指令');",
              endSnippet: "if (typeof item.call_id !== 'string' || !pending.delete(item.call_id) || typeof item.output !== 'string') throw new Error('context_error：回执没有唯一的先前调用');",
            },
            text: 'readSession 在请求发出前拦截未知会话版本、孤立回执和历史中混入的 system 指令，损坏状态直接报 context_error 且不覆盖原会话。',
            simulationNote: '验收套件会注入未知 schema 版本、孤立回执、夹带 system 指令以及中途停止场景，核对历史边界由程序严格拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对调用配对与坏历史拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'context-followups',
    title: '换月份与渠道复验连续追问',
    order: 430,
    check: 'context-followups',
    prerequisites: ['完成「按完整轮保留调用与回执」和销售渠道查询，能核对 filters、金额与 rowIds'],
    legacyTopics: ['3.5', '3.1', '10.3'],
    starter: contextFollowupStarter,
    reference: contextProject,
    suggestedInputs: [
      { label: '追问上个月', input: '那上个月呢？', note: '先运行默认查询再追问', requiresHistory: true },
      { label: '追问同地区线下', input: '同地区线下呢？', note: '切换为线下渠道继续查询', requiresHistory: true },
      { label: '追问同月华南', input: '那华南呢？', note: '切换地区承接上一轮月份', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-session.ts', 'src/context-prompt.ts', 'src/agent.ts'],
      intro: {
        summary: '本课排查 main 中重复追加当前问题的缺陷，并在跨年月份、换地区、改线下渠道及金额变更数据上复验连续追问边界。',
        scaffoldNotice: {
          text: '练习起点在 src/main.ts 中故意把当前用户问题额外追加到了 historyFor(session) 末尾，其余会话校验、追问指令与工具查询模块均已就绪。本课只修复 src/main.ts 一处传参；按 Token 窗口管理多轮历史将在下一阶段上下文预算课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/agent.ts',
              snippet: "const history: unknown[] = [...previous, { role: 'user', content: input }];",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件并查看首次请求的 input 数组，检查当前用户问题在请求里出现了几次。',
          expectedPhenomenon: 'src/main.ts 和 src/agent.ts 各追加了一次当前问题，导致发给模型的历史末尾出现两条重复的用户消息。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: "const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: [...historyFor(session), { role: 'user', content: input }], onTurn: items => { completed = items; } });",
          },
        },
        notes: [
          {
            title: '为什么不在核心代码里用正则解析“上个月”？',
            body: '自然语言追问交由模型结合完整会话历史提出具体的 month、region 和 channel 参数，程序只负责参数 Schema 校验、真实查询与事实核验，不手写脆弱的问法解析器。',
          },
          {
            title: '模拟器支持哪些连续追问？',
            body: '模拟器只支持明确年月/地区问题，以及“上个月”“同月”加地区、改为线上/线下这几类固定追问，用于验证历史携带、新会话先澄清以及新查询事实覆盖旧金额；真实模型的理解表现需另行观察。',
          },
        ],
      },
      criteria: [
        {
          id: 'pass-clean-history',
          label: '移除 main 中的重复用户消息',
          hint: '修改 src/main.ts，传给 runAgent 的 items 只传 historyFor(session)，去掉多余的 { role: "user", content: input }。',
          anyOf: ['historyfor', '重复.*追加', '重复.*问题', '只传.*history', '移除.*user'],
        },
        {
          id: 'single-user-source-and-model-boundary',
          label: '由 runAgent 统一追加并交模型决策',
          hint: '保留 runAgent 追加本次用户问题的唯一入口，不手写正则硬改查询月份，让模型结合历史决定工具参数。',
          anyOf: ['runagent', '唯一入口', '正则', '模型.*决定', '重新.*查询'],
        },
      ],
      referencePrompt: '修改 src/main.ts，把传给 runAgent 的 items 恢复为仅传 historyFor(session)，去掉重复追加的当前用户问题；保留 runAgent 作为追加本次问题的唯一入口，不在代码里手写正则解析“上个月”。',
      assistant: {
        intentSummary: '已移除 src/main.ts 中重复拼接的用户消息，恢复由 runAgent 统一追加本次问题。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: historyFor(session), onTurn: items => { completed = items; } });",
            },
            text: '每次模型请求的末尾只会携带一条当前用户问题，跨年追问（2026-01 到 2025-12）、同月换地区和改为线下都基于完整配对历史由模型生成新工具参数。',
            simulationNote: '验收套件会在独立模拟会话中更换一批新销售记录，并在后续追问中篡改数据源金额，确认新查询事实覆盖历史旧金额，且新空会话先澄清不查询。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件复验跨年追问、换渠道与新会话澄清',
        },
      },
    },
  },
];
