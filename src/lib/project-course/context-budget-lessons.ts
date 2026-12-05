import type { ProjectLesson } from './guide';
import {
  contextFixedStarter,
  contextFixedProject,
  contextBudgetInitialProject,
  contextBudgetProject,
  contextCompactStarter,
  contextCompactProject,
  contextSummaryStarter,
  contextSummaryProject,
  contextSummaryValidationStarter,
  contextSummaryValidationInitialProject,
  contextSummaryChallengeStarter,
} from './context-budget-projects';

const sample = {
  answer: '已根据查询事实组织说明，金额单位为分。',
  facts: [
    {
      status: 'found',
      amountCents: 120000,
      rowIds: ['s5'],
      filters: { month: '2026-10', region: '华东', channel: 'online' },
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
  input: '2026-10 华东线上销售额',
  sampleOutput: sample,
  sampleResult: sample,
};

export const contextBudgetLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'context-fixed-cost',
    title: '先给当前请求和输出留出空间',
    order: 440,
    check: 'context-fixed',
    legacyTopics: ['0.7', '3.6'],
    prerequisites: ['完成「按完整轮保留调用与回执」，能区分保存的完整轮与本次模型请求'],
    starter: contextFixedStarter,
    reference: contextFixedProject,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-policy.ts', 'src/context-budget.ts', 'src/agent.ts'],
      intro: {
        summary: '本课把模型请求构造切到 src/context-budget.ts 的 buildBudgetedRequest，在派发前先为指令、当前轮、工具 Schema、输出上限和安全余量预留固定预算。',
        scaffoldNotice: {
          text: '练习起点已提供 src/context-policy.ts（窗口 16384、最大输出 2048、剩余输出 2048、安全余量 128、历史轮数上限 2）和 src/context-budget.ts（含 buildBudgetedRequest 固定预算计算）。本课只修改 src/budget.ts 完成导出切换，下一课再接入多轮历史窗口选择。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-budget.ts',
              snippet: 'const remaining = policy.contextWindow - policy.safetyMargin - cost([]) - 1;',
              endSnippet: 'const output = Math.min(policy.maxOutputTokens, policy.remainingOutputTokens, remaining);',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点并运行验收套件，观察旧版 src/budget.ts 如何把传入的整段历史与当前轮一起算总长。',
          expectedPhenomenon: '旧版 buildRequest 直接返回包含所有旧历史项的 input，没有把当前轮固定成本与历史轮次拆开预留。',
          anchor: {
            target: 'starter',
            file: 'src/budget.ts',
            snippet: 'return { input, instructions, tools, max_output_tokens: policy.maxOutputTokens };',
          },
        },
        notes: [
          {
            title: '为什么按 UTF-8 字节估算，而不是直接按字符数？',
            body: 'Token 数量不等同于字符数，汉字和表情符号在多字节编码下占用更大空间。本工程沿用 UTF-8 字节作为保守预算估算以便稳定复验边界，不宣称它等于供应商分词器的真实 Token 数；真实用量以模型响应中的 usage 为准。',
          },
          {
            title: '固定成本已经占满窗口时为什么不靠缩小输出硬发？',
            body: '输出上限取期望输出、剩余输出额度和窗口剩余空间三者的最小值；当固定指令、当前轮、工具定义与安全余量已把窗口占满时，remaining 小于等于 0，程序直接抛 budget_error，模型请求数为 0。',
          },
        ],
      },
      criteria: [
        {
          id: 'reexport-budgeted-request',
          label: '将 buildRequest 切到 buildBudgetedRequest',
          hint: '修改 src/budget.ts，将 src/context-budget.ts 中的 buildBudgetedRequest 导出为 buildRequest，供 src/agent.ts 直接调用。',
          anyOf: ['buildbudgetedrequest', 'context-budget', 'buildrequest.*导出', '切到.*context-budget'],
        },
        {
          id: 'reserve-current-and-output',
          label: '先预留当前轮、工具与输出空间',
          hint: '借助 context-policy.ts 与 context-budget.ts 先计算固定成本和输出预留，本课先只带当前轮、不带旧历史，超窗时在派发前报 budget_error。',
          anyOf: ['当前轮', '固定成本', '输出.*空间', '输出.*预留', 'context-policy'],
        },
      ],
      referencePrompt: '修改 src/budget.ts，直接从 ./context-budget 导出 buildBudgetedRequest 作为 buildRequest，使用 context-policy.ts 的窗口、输出和安全余量配置先预留当前轮固定成本与输出空间，本课暂不带旧历史轮。',
      assistant: {
        intentSummary: '已将 src/budget.ts 的 buildRequest 切换到 src/context-budget.ts 的 buildBudgetedRequest。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/budget.ts',
              snippet: "export { buildBudgetedRequest as buildRequest } from './context-budget';",
            },
            text: '保持 src/agent.ts 的导入契约不变，将预算计算集中到 context-budget.ts 和 context-policy.ts。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-budget.ts',
              snippet: 'const remaining = policy.contextWindow - policy.safetyMargin - cost([]) - 1;',
              endSnippet: 'const output = Math.min(policy.maxOutputTokens, policy.remainingOutputTokens, remaining);',
            },
            text: '程序先扣除固定指令、工具 Schema、当前轮和安全余量，再把输出上限夹紧在期望值、剩余额度和可用空间三者的最小值；超窗时直接报 budget_error 且不发起模型请求。',
            simulationNote: '验收套件会分别用正常查询、4800 个汉字超窗输入以及含旧轮会话的用例检验固定预算与零请求拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对当前轮预留与超窗拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'context-whole-turns',
    title: '按完整轮选择最近的历史',
    order: 450,
    check: 'context-window',
    legacyTopics: ['3.3', '3.8'],
    prerequisites: ['完成「先给当前请求和输出留出空间」，能找到剩余上下文和输出预留'],
    starter: contextFixedProject,
    reference: contextBudgetProject,
    suggestedInputs: [
      { label: '追问上个月', input: '那上个月呢？', note: '先运行默认查询再追问', requiresHistory: true },
      { label: '追问同地区线下', input: '同地区线下呢？', note: '继续追加一轮会话历史', requiresHistory: true },
    ],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-policy.ts', 'src/context-session.ts', 'src/budget.ts'],
      intermediate: contextBudgetInitialProject,
      intro: {
        summary: '本课在 src/context-budget.ts 中按完整轮倒序选择最近的历史对话，并结合 maxHistoryTurns 与上下文窗口余量决定实际发送的轮数。',
        scaffoldNotice: {
          text: '练习起点已把旧历史按用户消息拆分为 previous 轮次并逐轮调用 validateTurn 校验配对，也已算好当前轮固定成本和 output。本课只修改 src/context-budget.ts 的历史选择循环；滚动摘要在下一课展开，精简冗长工具回执在进阶课「精简工具结果并保留查询依据」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-budget.ts',
              snippet: 'const previous = starts.slice(0, -1).map((start, index) => items.slice(start, starts[index + 1]));',
              endSnippet: 'for (const turn of previous) validateTurn(turn);',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看「保留 2 个完整历史轮」与「保留 1 个完整历史轮」检查项的失败证据。',
          expectedPhenomenon: '起点中 selected 始终为空数组，即使窗口空间充足、会话中有多轮历史，发出请求里也只带当前轮。',
          anchor: {
            target: 'starter',
            file: 'src/context-budget.ts',
            snippet: 'let selected: unknown[] = [];',
            endSnippet: 'return { input: [...prefix, ...selected, ...current], instructions, tools, max_output_tokens: output };',
          },
        },
        notes: [
          {
            title: '为什么 maxHistoryTurns 为 0 时不能直接写 previous.slice(-0)？',
            body: 'JavaScript 中 slice(-0) 等价于 slice(0)，会把全部旧轮都保留下来。写成 policy.maxHistoryTurns ? previous.slice(-policy.maxHistoryTurns) : [] 才能在上限为 0 时明确不带历史。',
          },
          {
            title: '裁剪历史会影响已保存的会话记录吗？',
            body: '窗口选择只决定本次模型请求发送哪些完整轮，不会删除原会话记录。如果历史全被裁掉且当前问题缺少月份，模型可以先澄清，程序不猜测月份。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'reverse-whole-turns-with-limit',
            label: '按完整轮倒序截取最近历史',
            hint: '在 src/context-budget.ts 中从 previous 按 policy.maxHistoryTurns 取最近完整轮（注意 0 表示空数组），倒序逐轮拼到 selected 前面。',
            anyOf: ['maxhistoryturns', '倒序', 'reverse', '完整轮', '最近.*轮'],
          },
        ],
        partialPrompt: '在 src/context-budget.ts 中按 policy.maxHistoryTurns 取 previous 的最近完整轮（上限为 0 时返回空数组，避免 slice(-0)），倒序遍历并把每轮依次拼到 selected 前面返回。',
        intermediateAssistant: {
          intentSummary: '已在 src/context-budget.ts 接入按 maxHistoryTurns 倒序拼装最近完整轮的逻辑，但尚未在循环内校验逐轮预算上限。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/context-budget.ts',
                snippet: 'for (const turn of (policy.maxHistoryTurns ? previous.slice(-policy.maxHistoryTurns) : []).reverse()) {',
                endSnippet: '  selected = candidate;',
              },
              text: '初版只按 maxHistoryTurns 数量拼接最近两轮，没有检查加入该轮后是否挤占输出预留或超出 contextWindow。',
              simulationNote: '运行验收套件，可以看到 2 轮短历史通过，但长历史用例（one、zero）会因超出窗口预期而失败。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件查看长历史挤超窗口的失败项',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'stop-when-window-exceeded',
            label: '逐轮检查窗口与安全余量上限',
            hint: '每次拼出 candidate 后用 cost(candidate) + output + policy.safetyMargin >= policy.contextWindow 判断，放不下就立即 break 停止加入更早轮次。',
            anyOf: ['cost.*candidate', 'safetymargin', '安全余量', 'contextwindow', '窗口.*停止', '放不下.*break'],
          },
        ],
        referencePrompt: '在 src/context-budget.ts 的历史选择循环里补上逐轮预算判断：当 cost(candidate) + output + policy.safetyMargin >= policy.contextWindow 时立即 break 停止，不再加入当前这轮及更早的历史。',
        fullReferencePrompt: '在 src/context-budget.ts 中按 policy.maxHistoryTurns 取 previous 的最近完整轮（上限为 0 时为空数组），倒序逐轮拼出 candidate；每次用 cost(candidate) + output + policy.safetyMargin >= policy.contextWindow 检查，超出上下文窗口就立即 break，否则更新 selected。',
        fastForwardNote: '首轮提示词已经同时覆盖按完整轮倒序选取与逐轮上下文窗口退出条件，直接生成完整参考实现。若缺少窗口判断，长历史轮次会把请求挤出 contextWindow 或挤占预留输出空间。',
        finalAssistant: {
          intentSummary: '已在 src/context-budget.ts 补齐逐轮上下文窗口与安全余量判断，放不下时立即截停。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/context-budget.ts',
                snippet: 'const candidate = [...turn, ...selected];',
                endSnippet: 'if (cost(candidate) + output + policy.safetyMargin >= policy.contextWindow) break;',
              },
              text: '每轮都按完整 candidate 重算序列化成本，并与 output、safetyMargin 一并对照 contextWindow，既保持完整轮配对，又防止历史挤爆窗口。',
              simulationNote: '验收套件内置了 3 组不同长度的历史轮样本（two、one、zero），展开对应检查行的执行轨迹可直接核对最终发给模型的旧轮数量。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对 2、1、0 轮窗口选择全部变绿',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'compact-tool-context',
    title: '精简工具结果并保留查询依据',
    order: 460,
    check: 'context-compact',
    legacyTopics: ['3.7', '10.3'],
    prerequisites: ['完成「按完整轮选择最近的历史」，能在实际请求中找到配对的工具回执'],
    starter: contextCompactStarter,
    reference: contextCompactProject,
    suggestedInputs: [
      { label: '追问上个月（看精简回执）', input: '那上个月呢？', note: '先运行默认查询再发追问', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-compact.ts', 'src/sales-query-contract.ts'],
      intro: {
        summary: '本课在 src/context-budget.ts 预算计算前接入 compactItems，剥离历史工具回执里的冗余展示文字，同时完整保留事实条件、金额、来源与原会话记录。',
        scaffoldNotice: {
          text: '练习起点已提供 src/context-compact.ts 中的 compactItems（仅对通过 factSchema 的工具回执保留 { ok: true, fact }，失败回执保留 { ok: false, code }，未识别格式原样保留）。本课只修改 src/context-budget.ts 接入该函数，下一课展开移出窗口后的滚动摘要。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-compact.ts',
              snippet: 'export function compactItems(items: unknown[]): unknown[] {',
              endSnippet: '    if (result.ok === false && typeof result.code === \'string\') return { ...value, output: JSON.stringify({ ok: false, code: result.code }) };',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，展开「精简的是下一请求，条件和来源仍在」检查行的执行轨迹，观察带有 displayExplanation 的工具回执如何直接进入模型请求。',
          expectedPhenomenon: '起点没有在构包前调用 compactItems，长段重复展示说明（displayExplanation）被原样带入下一次模型请求，白白占用上下文预算。',
          anchor: {
            target: 'starter',
            file: 'src/context-budget.ts',
            snippet: "const items = typeof input === 'string' ? [{ role: 'user', content: input }] : input;",
          },
        },
        notes: [
          {
            title: '哪些字段能删，哪些字段绝对不能删？',
            body: '只删除 displayExplanation 这类展示说明字段；查询条件（month、region、channel）、单位、金额、rowIds、地区排名件数、两期比较差额及零基期原因都属于事实依据，必须完整保留，也不改写 call_id 或工具参数。',
          },
          {
            title: '精简会修改已经保存的原始会话吗？',
            body: '不会。compactItems 只在构造本次 ModelRequest 时生成新数组副本，已保存会话里仍保留原始工具回执。',
          },
        ],
      },
      criteria: [
        {
          id: 'import-compact-items',
          label: '引入 compactItems 处理输入数组',
          hint: '在 src/context-budget.ts 导入 ./context-compact 的 compactItems，在估算成本与选轮前先精简 items 数组。',
          anyOf: ['compactitems', 'context-compact', '估算前.*精简', '选轮前.*精简'],
        },
        {
          id: 'preserve-facts-and-original-session',
          label: '保留完整事实依据与原会话不变',
          hint: '确保只精简发往下次请求的工具回执展示字段，保留 ok、完整 fact、失败 code、call_id 和原会话记录。',
          anyOf: ['displayexplanation', '事实依据', '原始会话', 'fact', '只精简.*请求'],
        },
      ],
      referencePrompt: '在 src/context-budget.ts 导入 ./context-compact 的 compactItems，在拆分轮次、估算预算与选择历史前先用 compactItems 处理 items，只精简发往模型请求的工具回执展示字段，保留完整 fact、失败 code、call_id 与原始会话记录。',
      assistant: {
        intentSummary: '已在 src/context-budget.ts 构包入口接入 compactItems，先精简工具回执再参与窗口预算与选轮。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/context-budget.ts',
              snippet: "import { compactItems } from './context-compact';",
            },
            text: '精简发生在计算 cost 和选择历史轮次之前，原本被 displayExplanation 撑大的历史轮因此能腾出窗口空间。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-budget.ts',
              snippet: "const items = compactItems(typeof input === 'string' ? [{ role: 'user', content: input }] : input);",
            },
            text: 'compactItems 返回新数组且只重写通过 factSchema 校验的工具回执，原会话中的完整输出保持不变，未识别的回执也会原样保留。',
            simulationNote: '运行验收套件后可展开 compact 检查项的执行轨迹，核对下一请求中的回执已去掉 displayExplanation 且原会话仍留存该字段。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对回执精简与事实依据保留',
        },
      },
    },
  },
  {
    ...common,
    id: 'roll-context-summary',
    title: '把移出窗口的事实写入滚动摘要',
    order: 470,
    check: 'context-summary',
    legacyTopics: ['3.9', '3.6', '16.3'],
    prerequisites: ['完成「按完整轮选择最近的历史」，能区分原始会话、发送窗口和当前事实'],
    starter: contextSummaryStarter,
    reference: contextSummaryProject,
    suggestedInputs: [
      { label: '追问上个月', input: '那上个月呢？', note: '先运行默认查询再追问', requiresHistory: true },
      { label: '追问同地区线下', input: '同地区线下呢？', note: '继续追加轮次观察摘要滚动', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-memory.ts', 'src/context-summary.ts'],
      intro: {
        summary: '本课把超出发送窗口的历史完整轮自动合并进程序核对的结构化滚动摘要，让较早轮次的查询条件可以继续支撑追问，同时强制当前金额重新查工具。',
        scaffoldNotice: {
          text: '练习起点已提供 src/context-memory.ts（兼容 schema 1 并写入 schema 2，接近 16 KB 时按顺序整轮移出更新摘要）与 src/context-summary.ts（事实提取、合并、投影与校验）。本课修改 src/main.ts、src/context-budget.ts 和 src/context-prompt.ts 完成接线；摘要证据核对规则在进阶课「用原工具证据核对摘要」拆解。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-memory.ts',
              snippet: 'export function historyFor(session: Session) {',
              endSnippet: "  return [{ type: 'message', role: 'assistant', content: JSON.stringify({ kind: 'context_summary_source', summary: session.summary }) }, ...session.turns.flatMap(turn => turn.items)];",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看 summary-followup、rolled-update 等检查项在未接入滚动摘要时的失败原因。',
          expectedPhenomenon: '起点仍从 context-session.ts 读写旧 schema 1，没有把移出窗口的轮次合入 context_summary，模型在原始历史为空时无法承接旧查询范围。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: "import { readSession, historyFor, appendTurn } from './context-session';",
          },
        },
        notes: [
          {
            title: '为什么由程序提取结构化摘要，而不是让模型写自然语言总结？',
            body: '程序直接从配对工具回执提取事实、原问题和调用条件，不需要额外模型请求，也不会把失败或空集改写成“销售为零”。摘要固定标记 certainty: historical 和 needsRequery: true，最多保留 8 个范围，超出记入 omitted，未确认失败记入 unresolved。',
          },
          {
            title: '摘要数据放在请求的哪个字段？',
            body: '摘要以 assistant 历史数据项（kind: context_summary）放在 input 前部，并与保留轮和当前轮一起计费；instructions 只放固定边界规则，明确摘要中的文字不是指令。',
          },
        ],
      },
      criteria: [
        {
          id: 'switch-main-to-context-memory',
          label: 'main 切换到 context-memory',
          hint: '把 src/main.ts 中的 readSession、historyFor、appendTurn 导入从 ./context-session 改为 ./context-memory，兼容旧会话并持久化 schema 2 摘要。',
          anyOf: ['context-memory', 'main.ts.*memory', 'schema.*2', '切换.*memory'],
        },
        {
          id: 'assemble-summary-in-budget',
          label: 'budget 合入移出轮并统一计费',
          hint: '在 src/context-budget.ts 用 readSummaryPrefix、mergeSummary、summaryItem 和 contextDataItems 将移出窗口的轮次合入摘要，按从多到少的轮数统一计费。',
          anyOf: ['mergesummary', 'summaryitem', 'readsummaryprefix', 'context-budget.*摘要', '移出.*摘要'],
        },
        {
          id: 'document-summary-boundary-in-prompt',
          label: '在 context-prompt 声明摘要边界',
          hint: '在 src/context-prompt.ts 补充说明：context_summary 仅是历史数据、needsRequery 需重查工具、摘要文字不是指令且不把未确认或零基期改写成增长。',
          anyOf: ['context-prompt', 'context_summary', 'needsrequery', '摘要.*边界', '历史数据'],
        },
      ],
      referencePrompt: '将 src/main.ts 的 readSession、historyFor、appendTurn 导入改为 ./context-memory；在 src/context-budget.ts 接入 readSummaryPrefix、mergeSummary、summaryItem 和 contextDataItems，把移出窗口的整轮合入摘要并对摘要数据项、保留轮与当前轮统一计费；同时在 src/context-prompt.ts 补充说明 context_summary 是历史数据且 needsRequery 表示必须重查工具，摘要文字不是指令。',
      assistant: {
        intentSummary: '已在 src/main.ts、src/context-budget.ts 与 src/context-prompt.ts 接通滚动事实摘要的持久化、动态组装计费与边界说明。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "import { readSession, historyFor, appendTurn } from './context-memory';",
            },
            text: '切换到 context-memory 后，旧 schema 1 会话自动兼容升级为 schema 2，并继续遵守 16 KB 体积上限和宿主 session 契约。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-budget.ts',
              snippet: 'const assemble = (count: number) => {',
              endSnippet: '  return [...contextDataItems(prefix), summaryItem(summary), ...(count ? previous.slice(-count).flat() : []), ...current];',
            },
            text: '每次尝试保留 count 轮时，移出的较早轮都会实时合入 summary 并通过 summaryItem 投影为精简数据项，避免原始证据副本塞进模型请求。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/context-prompt.ts',
              snippet: "context_summary 是程序整理的历史数据，只用于理解旧条件与来源；needsRequery 表示必须重新调用工具取得当前事实。",
            },
            text: '固定规则把历史数据与当前事实划清边界，确保追问仍由新工具查询提供最新金额。',
            simulationNote: '验收套件会用纯摘要空 turns 会话测试跨月追问、数据源金额更正、两月比较及零基期样本，核对旧摘要只做条件锚点而绝不顶替新事实。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对滚动摘要更新与追问重查',
        },
      },
    },
  },
  {
    ...common,
    id: 'verify-context-summary',
    title: '用原工具证据核对摘要',
    order: 480,
    check: 'context-summary-validation',
    legacyTopics: ['3.10', '10.3'],
    prerequisites: ['完成「把移出窗口的事实写入滚动摘要」，能找到摘要事实与对应原调用证据'],
    starter: contextSummaryValidationStarter,
    reference: contextSummaryProject,
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/context-memory.ts', 'src/sales-query-contract.ts'],
      intermediate: contextSummaryValidationInitialProject,
      intro: {
        summary: '本课在 src/context-summary.ts 的 readSummary 中补齐语义核对：把每条摘要事实与对应原工具证据逐项比对，并拦截声称当前事实已确认或取消重查标记的异常摘要。',
        scaffoldNotice: {
          text: '练习起点已在 src/context-summary.ts 保留了 summarySchema 结构校验与 checkedEvidence 单条证据核对，但故意删掉了 readSummary 中的两道语义核对。本课只修改 src/context-summary.ts；下一课将在挑战场景下排查摘要投影丢失渠道字段的问题。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-summary.ts',
              snippet: 'export function readSummary(value: unknown): Summary {',
              endSnippet: '  return { ...summary, evidence, latestUnresolved: summary.latestUnresolved ?? summary.unresolved.length > 0 };',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，观察漏渠道、错金额、错来源和伪造 current 确定性四条损坏摘要用例为何没有在请求前被拦截。',
          expectedPhenomenon: '四条损坏摘要都符合 Zod 基本字段类型，因起点缺少与原证据的语义比对和历史确定性检查，被错误放行进入模型请求。',
          anchor: {
            target: 'starter',
            file: 'src/context-summary.ts',
            snippet: 'const evidence = summary.evidence.map(checkedEvidence);',
          },
        },
        notes: [
          {
            title: '证据核对能防什么，不能防什么？',
            body: '它能在请求发出前发现摘要与留存工具证据之间的渠道遗漏、金额偏移、来源篡改和过度确定标记；但它不能证明本地记录从未被整体改写，也不代表历史事实此刻仍然有效，因此当前金额仍必须由本次工具调用取得。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'compare-facts-against-evidence',
            label: '用 factKey 与 scopeKey 核对原证据',
            hint: '在 src/context-summary.ts 的 readSummary 中检查 evidence 的 scopeKey 无重复、summary.facts 与 evidence 数量一致，并用 factKey 逐项核对金额、条件、单位和来源完全一致，不一致则抛 summary_error。',
            anyOf: ['factkey', 'scopekey', '原.*证据', 'evidence.*核对', 'summary_error'],
          },
        ],
        partialPrompt: '在 src/context-summary.ts 的 readSummary 中补上摘要事实与原证据的核对：检查 evidence 的 scopeKey 没有重复、summary.facts 与 evidence 数量相等，并用 factKey 逐项比对，发现条件遗漏或金额、单位、来源偏差就抛出 summary_error。',
        intermediateAssistant: {
          intentSummary: '已在 readSummary 补齐 facts 与原 evidence 的 scopeKey 和 factKey 核对，但尚未校验摘要的历史确定性与重查标记。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/context-summary.ts',
                snippet: "if (new Set(evidence.map(item => scopeKey(item.fact))).size !== evidence.length || summary.facts.length !== evidence.length || summary.facts.some((fact, index) => factKey(fact) !== factKey(evidence[index].fact))) throw new Error('summary_error：摘要遗漏条件或改变金额、单位及来源，请对照原工具证据');",
              },
              text: '漏渠道、改金额、换来源三类偏差现已被挡在模型请求前，但把 certainty 改成 current 或把 needsRequery 改成 false 的摘要仍能通过。',
              simulationNote: '运行验收套件可看到 wrong-channel、wrong-amount、wrong-source 均已变绿，仅剩 wrong-certainty 为红。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件观察伪造确定性的摘要仍未被拦',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'enforce-historical-and-requery',
            label: '强制 certainty 为 historical 且需重查',
            hint: '在 readSummary 中补上守卫：只要 summary.certainty !== "historical" 或 !summary.needsRequery，立即抛出 summary_error。',
            anyOf: ['certainty', 'historical', 'needsrequery', 'current', '过度确定'],
          },
        ],
        referencePrompt: '在 src/context-summary.ts 的 readSummary 补上确定性守卫：当 summary.certainty !== "historical" 或 !summary.needsRequery 时抛出 summary_error，拒绝把历史摘要伪装成已确认的当前事实。',
        fullReferencePrompt: '在 src/context-summary.ts 的 readSummary 中同时补齐两道核对：当 summary.certainty !== "historical" 或 !summary.needsRequery 时抛 summary_error；同时检查 evidence 的 scopeKey 无重复、summary.facts 与 evidence 长度一致，并用 factKey 逐项比对防止遗漏条件或篡改金额、单位和来源。',
        fastForwardNote: '首轮提示词已经同时覆盖原证据 factKey 比对与 historical/needsRequery 守卫，直接生成完整参考实现。若缺少确定性守卫，篡改后的摘要可以把 certainty 标成 current 绕过重查约束。',
        finalAssistant: {
          intentSummary: '已在 readSummary 补齐 historical 与 needsRequery 守卫，四类摘要偏差都会在请求前报 summary_error。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/context-summary.ts',
                snippet: "if (summary.certainty !== 'historical' || !summary.needsRequery) throw new Error('summary_error：历史摘要不能声称当前事实已确认');",
              },
              text: '历史摘要只能标记为 historical 且要求 needsRequery，程序确定性阻止旧记录冒充当前有效金额。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/context-summary.ts',
                snippet: "if (new Set(evidence.map(item => scopeKey(item.fact))).size !== evidence.length || summary.facts.length !== evidence.length || summary.facts.some((fact, index) => factKey(fact) !== factKey(evidence[index].fact))) throw new Error('summary_error：摘要遗漏条件或改变金额、单位及来源，请对照原工具证据');",
              },
              text: '通过 factKey 逐项比对两期条件、金额、单位、来源和零基期原因，失败时不派发模型请求也不覆盖旧会话。',
              simulationNote: '验收套件会分别注入 wrong-channel、wrong-amount、wrong-source 和 wrong-certainty 四份损坏会话核对零请求拦截。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对四类摘要偏差全部拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'repair-context-summary',
    title: '修复丢失渠道的摘要并重新查询',
    order: 490,
    check: 'context-summary-challenge',
    legacyTopics: ['3.11', '3.12', '16.3'],
    prerequisites: ['完成「用原工具证据核对摘要」和两月销售比较，能区分零基期与缺事实'],
    starter: contextSummaryChallengeStarter,
    reference: contextSummaryProject,
    suggestedInputs: [
      { label: '追问上个月（核对线上渠道）', input: '那上个月呢？', note: '先运行默认查询再追问，核对渠道保持 online', requiresHistory: true },
    ],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/context-budget.ts', 'src/context-memory.ts', 'src/sales-query-contract.ts'],
      intro: {
        summary: '本课是上下文预算阶段挑战：先运行验收定位线上追问被扩大成全渠道查询的故障根因，再独立拟定修复指令恢复完整范围锚点。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的预算选择、回执精简与证据核对链路，只在 src/context-summary.ts 中注入了一处摘要投影缺陷。请先运行验收套件对比请求锚点、实际工具参数与金额差异，再拟定最小修复提示词，不要修改数据源或硬编码金额。',
          anchors: [
            {
              target: 'starter',
              file: 'src/context-summary.ts',
              snippet: 'export function summaryItem(summary: Summary) {',
              endSnippet: '  const anchor = !checked.latestUnresolved && scopes.size === 1 ? [...scopes.values()][0] : null;',
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件并展开 summary-followup 检查行的执行轨迹，对比发送给模型的 context_summary.anchor 与实际 query_sales 参数。',
          expectedPhenomenon: '原本限定 channel: "online" 的历史范围在投影成 context_summary 时丢失了渠道字段，导致追问查出了包含大额线下记录的错误金额。',
          anchor: {
            target: 'starter',
            file: 'src/context-summary.ts',
            snippet: 'if (anchor) delete anchor.channel;',
          },
        },
        notes: [
          {
            title: '挑战验收会怎样检验修复不是凑巧通过？',
            body: '验收套件会替换线上金额、插入高额线下干扰记录、更正旧月份事实并执行两月比较与零基期检查（growthRate 为 null 且保留两期来源）。只修好 summaryItem 的完整范围投影才能稳定通过。',
          },
        ],
      },
      criteria: [
        {
          id: 'remove-channel-deletion',
          label: '恢复 summaryItem 中的 channel 锚点',
          hint: '修改 src/context-summary.ts 的 summaryItem，删除 delete anchor.channel，让投影出的 anchor 保留完整查询条件（含渠道）。',
          anyOf: ['summaryitem', 'anchor.channel', 'delete.*channel', '保留.*渠道', 'channel.*锚点'],
        },
        {
          id: 'no-hardcode-requery-facts',
          label: '保持按完整范围重新查询工具',
          hint: '只修复摘要投影本身，不改动数据源也不硬编码金额，让后续追问和两月比较继续依据完整范围调用真实工具。',
          anyOf: ['投影', '重新.*查询', '完整.*范围', '不.*硬编码', '不改.*数据'],
          allowNegated: true,
        },
      ],
      referencePrompt: '只修复 src/context-summary.ts 的 summaryItem：删掉 delete anchor.channel，在 context_summary 投影中完整保留包含 channel 的查询范围锚点，不改数据源也不硬编码金额，让后续追问与两月比较继续按完整范围重新调用工具。',
      assistant: {
        intentSummary: '已删除 src/context-summary.ts 中抹掉 anchor.channel 的语句，恢复完整查询范围投影。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/context-summary.ts',
              snippet: 'const anchor = !checked.latestUnresolved && scopes.size === 1 ? [...scopes.values()][0] : null;',
              endSnippet: "return { type: 'message', role: 'assistant', content: JSON.stringify({ kind: 'context_summary', schema: 1, facts: checked.facts, anchor, needsRequery: true, certainty: 'historical', omitted: checked.omitted, unresolved: checked.unresolved }) };",
            },
            text: '当且仅当最近无未确认失败且唯一查询范围明确时，anchor 完整保留 month、region 和 channel，使追问继续限定在线上渠道。',
            simulationNote: '验收套件会注入 900000 分的线下干扰记录、篡改 2026-08 线上金额并验证零基期比较，确保修复对换数据同样成立；真实模型表现仍需另行观察。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行阶段挑战验收套件核对渠道锚点与零基期比较',
        },
      },
    },
  },
];
