import type { ProjectLesson } from './guide';
import {
  mcpStarter,
  mcpInitializeProject,
  mcpDiscoveryProject,
  mcpQueryProject,
  mcpValidatedProject,
  mcpChallengeStarter,
} from './mcp-projects';

const answer = {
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
  stage: 'S6',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  mcp: true,
  streaming: true,
  input: '2026-10 华东销售额',
  sampleOutput: answer,
  sampleResult: answer,
};

export const mcpLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'initialize-mcp',
    title: '建立 MCP 连接并协商能力',
    order: 800,
    check: 'mcp-initialize',
    starter: mcpStarter,
    reference: mcpInitializeProject,
    prerequisites: ['完成「恢复待审批报告并复核当前决定」，能从已保存的任务上下文继续查询，并核对报告审批和交付状态'],
    legacyTopics: ['6.1', '6.2', '6.3', '6.4', '6.5', '10.1', '10.3', '10.5', '10.6'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/queries.ts', 'src/mcp-client.ts', 'src/contracts.ts'],
      intro: {
        summary: '本课把实际查询路径接入 withQueries 连接生命周期，先跑通 MCP 的 initialize 与 notifications/initialized 能力协商，暂时保持 query_sales 在本地执行。',
        scaffoldNotice: {
          text: '练习起点已在 src/contracts.ts 加入 adapters.mcp 窄代理、在 src/tools.ts 补齐导出，并预置 src/queries.ts、src/mcp-client.ts、src/mcp-service.ts、src/mcp-result.ts 与 src/mcp-mode.ts。本课只修改 src/conversation.ts、src/memory-observation.ts 与 src/main.ts；工具发现、MCP 查询注册与结果校验在随后三课展开，HTTP 传输切换在进阶课「用 HTTP 连接同一查询服务」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/queries.ts',
              snippet: 'export async function withQueries<T>(adapters: Adapters, run: (active: Adapters, tools: unknown[]) => Promise<T>): Promise<T> {',
              endSnippet: '  } finally { await closeMcp(adapters); }',
            },
            {
              target: 'starter',
              file: 'src/mcp-client.ts',
              snippet: 'export async function initializeMcp(adapters: Adapters) {',
              endSnippet: "  return connection.parse(await adapters.mcp({ method: 'initialize' }));",
            },
          ],
        },
        observe: {
          prompt: '先用默认输入运行练习起点，核对华东 2026-10 的金额（180000 分，来源 s5、s6）与协议轨迹。',
          expectedPhenomenon: 'src/main.ts 仍在入口提前调用 registerSales，执行轨迹中还没有 initialize 请求、同 id 响应和无 id 的 notifications/initialized。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: '  registerSales(adapters);\n  return answerQuestion(input, adapters, instructions);',
          },
        },
        notes: [
          {
            title: '网页内存协议模拟和本地 stdio 服务有什么区别？',
            body: '网页在同一个 Worker 内用官方 SDK 的 InMemoryTransport 运行客户端和服务端，属于协议模拟；下载工程用 StdioClientTransport 启动独立服务进程，通过标准输入输出交换消息。两条路径都调用当前工程里的销售查询函数，模型是否模拟与 MCP 是否走真实 stdio 互相独立。',
          },
          {
            title: '为什么只包住查询路径，不给任务启动或报告审批建连接？',
            body: 'task-start、task-inspect、报告审批以及只用已有事实的 composeReport 不触发新查询，没必要建立 MCP 连接。把 withQueries 收口在 answerQuestion 和 rememberObservation，就能让普通问答、可恢复任务查询与观察记忆共用同一套连接开关。',
          },
        ],
      },
      criteria: [
        {
          id: 'wrap-conversation-with-queries',
          label: '在 conversation.ts 用 withQueries 包住问答',
          hint: '在 src/conversation.ts 导入 withQueries 包住 answerQuestion，把回调拿到的 tools 透传给 runAgent（保留 options.tools 优先以及原有 items、onTurn 与会话保存）。',
          anyOf: ['conversation', 'answerquestion', 'withqueries.*tools', 'options.tools'],
        },
        {
          id: 'wrap-observation-with-queries',
          label: '在 memory-observation.ts 接入 withQueries',
          hint: '在 src/memory-observation.ts 导入 withQueries，把观察保存里的 runAgent 调用包进 withQueries 并 await，保留证据校验和记忆存储。',
          anyOf: ['memory-observation', 'rememberobservation', '观察', 'observation'],
        },
        {
          id: 'remove-eager-register-in-main',
          label: '从 main.ts 移除提前注册',
          hint: '从 src/main.ts 删除 registerSales 的导入和各分支里的提前调用，保留字符串问答、偏好、报告和任务动作分流。',
          anyOf: ['main.ts', 'registersales', '移除.*注册', '去掉.*注册', '删除.*注册'],
          allowNegated: true,
        },
      ],
      referencePrompt: '把实际查询路径接到 withQueries：在 src/conversation.ts 用 withQueries 包住 answerQuestion 并向 runAgent 传入 tools（options.tools ?? tools），保留会话读写和记忆召回；在 src/memory-observation.ts 也用 withQueries 包住观察查询的 runAgent；从 src/main.ts 移除 registerSales 导入和提前注册调用，保留原有命令分流。',
      assistant: {
        intentSummary: '已在 src/conversation.ts、src/memory-observation.ts 接通 withQueries 连接生命周期，并清理了 src/main.ts 的提前注册调用。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/conversation.ts',
              snippet: '  return withQueries(adapters, async (adapters, tools) => {',
              endSnippet: '    ...options, tools: options.tools ?? tools,',
            },
            text: 'answerQuestion 进入 withQueries 后先协商 MCP 能力再运行 runAgent，finally 中关闭连接；普通问答、预览报告和可恢复任务查询都经过这一入口。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/memory-observation.ts',
              snippet: 'const answer=await withQueries(adapters,(active,tools)=>runAgent(value.question,active,instructions,{tools}));',
            },
            text: '观察记忆保存也会发起实际查询，同样用 withQueries 管理连接，同时保持独立记忆存储而不写入对话轮次。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-client.ts',
              snippet: "  const connection = z.object({ transport: z.enum(['memory', 'stdio']), capabilities: z.object({ tools: z.object({}).passthrough() }) }).passthrough();",
            },
            text: 'initializeMcp 由程序校验服务端声明的 tools 能力；连接成功但能力缺失时会在首轮模型请求前直接终止。',
            simulationNote: '网页沙箱通过 InMemoryTransport 模拟协议交互，可先切换「服务未声明工具能力」核对拦截，再跑验收套件。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 initialize 握手与无工具能力拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'discover-mcp-tools',
    title: '发现允许的工具，再交给模型',
    order: 810,
    check: 'mcp-discovery',
    starter: mcpInitializeProject,
    reference: mcpDiscoveryProject,
    prerequisites: ['完成「建立 MCP 连接并协商能力」，能按 JSON-RPC id 配对请求和响应'],
    legacyTopics: ['2.2', '2.3', '6.3', '6.4', '6.5', '6.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/mcp-client.ts', 'src/mcp-service.ts', 'src/conversation.ts'],
      intro: {
        summary: '本课在 src/queries.ts 的 withQueries 中接入 discoverMcp，让模型在发起问答前拿到服务端实际声明的 query_sales 描述和参数 Schema。',
        scaffoldNotice: {
          text: 'src/mcp-client.ts 已提供 discoverMcp（限定只接收唯一的 query_sales，校验名称、描述与对象 Schema），src/conversation.ts 和 src/memory-observation.ts 已将回调的 tools 传给 runAgent。本课只修改 src/queries.ts；把查询执行切到 tools/call 在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-client.ts',
              snippet: 'export async function discoverMcp(adapters: Adapters) {',
              endSnippet: "  if (allowed.length !== 1) throw new Error('mcp_not_discovered：没有唯一的 query_sales');",
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，对比协议消息列表与首次 model-request.tools。',
          expectedPhenomenon: '起点只发出了 initialize 和 notifications/initialized，没有 tools/list；模型拿到的仍是本地静态 salesTools。',
          anchor: {
            target: 'starter',
            file: 'src/queries.ts',
            snippet: '    await initializeMcp(adapters);\n    registerSales(adapters);\n    return await run(adapters, salesTools);',
          },
        },
        notes: [
          {
            title: '为什么发现结果不能直接全部交给模型？',
            body: 'discoverMcp 只放行名称为 query_sales 且带有效描述和对象 Schema 的唯一工具，宿主也施加同一白名单。即使外部服务多声明了其他工具，客户端也不会把未授权工具塞进模型工具列表。',
          },
          {
            title: 'JSON-RPC id 和模型 call_id 有什么区别？',
            body: 'JSON-RPC id 负责配对客户端与 MCP 服务之间的协议请求和响应；模型的 call_id 负责配对问答循环里的 function_call 与 function_call_output。两者处于不同层次，不能互相替代。',
          },
        ],
      },
      criteria: [
        {
          id: 'call-discover-mcp',
          label: '初始化后调用 discoverMcp',
          hint: '在 src/queries.ts 导入 discoverMcp，并在 initializeMcp 之后调用它获取服务端声明的 query_sales。',
          anyOf: ['discovermcp', 'tools/list', '工具发现', '发现.*工具'],
        },
        {
          id: 'merge-discovered-tools',
          label: '用发现结果替换 query_sales 并传给回调',
          hint: '保留 salesTools 中除 query_sales 外的本地工具，拼入 discovered 后传给 run(adapters, tools)，注册仍沿用 registerSales。',
          anyOf: ['替换.*query_sales', '合并', 'salestools', 'filter', '传给.*run', '传给回调'],
        },
      ],
      referencePrompt: '修改 src/queries.ts 的 withQueries：在 initializeMcp 之后调用 discoverMcp(adapters)，用发现结果替换 salesTools 里的 query_sales 并保留其余本地工具，继续调用 registerSales(adapters)，把合并后的 tools 传给 run 回调。',
      assistant: {
        intentSummary: '已在 src/queries.ts 接入 discoverMcp，将服务端返回的 query_sales 描述和 Schema 合并进本轮模型工具列表。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: '    const discovered = await discoverMcp(adapters);',
              endSnippet: '    return await run(adapters, tools);',
            },
            text: '初始化后立即发送 tools/list，只替换 query_sales 这一项，其余本地汇总与比较工具保持不变，再经原回调交给 runAgent。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-client.ts',
              snippet: "  if (allowed.length !== 1) throw new Error('mcp_not_discovered：没有唯一的 query_sales');",
            },
            text: '程序强制校验发现结果里恰好存在 1 个合法的 query_sales；服务漏声明、声明格式损坏或混入非法工具时直接失败。',
            simulationNote: '验收套件会核对 tools/list 响应里的 description、inputSchema 与实际 model-request.tools 完全一致。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 tools/list 与模型工具描述一致',
        },
      },
    },
  },
  {
    ...common,
    id: 'register-mcp-query',
    title: '把自己的查询注册到课程服务',
    order: 820,
    check: 'mcp-query',
    starter: mcpDiscoveryProject,
    reference: mcpQueryProject,
    prerequisites: ['完成「发现允许的工具，再交给模型」，能把发现结果传入原问答循环'],
    legacyTopics: ['2.1', '2.4', '2.5', '2.12', '6.6', '6.7', '6.8', '6.10', '10.5'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/mcp-service.ts', 'src/mcp-client.ts', 'src/mcp-mode.ts'],
      intro: {
        summary: '本课在 src/tools.ts 留出可选的 queryExecutor 接点，并在 src/queries.ts 按 queryTransport 在 local 与 MCP tools/call 之间切换，让同一套问答循环复用原有销售查询函数。',
        scaffoldNotice: {
          text: 'src/mcp-service.ts 已用现有的 querySales、querySchema、queryTool 和 queryFactSchema 注册了服务端 execute；src/mcp-client.ts 已提供 queryMcp；src/mcp-mode.ts 已导出 queryTransport。本课只修改 src/tools.ts 与 src/queries.ts；文本回退与矛盾结果校验在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-service.ts',
              snippet: 'export function createMcpTools(context: { hasData: boolean; data: unknown }) {',
              endSnippet: '    execute: (args: unknown) => queryFactSchema.parse(querySales(data, querySchema.parse(args))),',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，观察协议轨迹里只有 initialize 与 tools/list，还没有 tools/call。',
          expectedPhenomenon: '起点完成了工具发现，但 registerSales 仍直接调用本地 querySales，查询尚未经由 MCP 转发。',
          anchor: {
            target: 'starter',
            file: 'src/tools.ts',
            snippet: 'export function registerSales(adapters: Adapters) {',
            endSnippet: '    const fact = queryFactSchema.parse(querySales(data, querySchema.parse(args)));',
          },
        },
        notes: [
          {
            title: '为什么不把筛选和汇总代码再抄一份到 MCP 模块？',
            body: '服务端 createMcpTools 直接调用你已有的 querySales，并在隔离 QuickJS 中加载执行，描述阶段不运行查询，调用阶段才执行 execute。这样 local 与 mcp 两条路径会产出一致的金额、单位和 rowIds。',
          },
          {
            title: '工具执行失败的 isError 和 JSON-RPC error 有什么区别？',
            body: 'isError 表示请求已经到达工具但业务查询失败，当前 dispatch 会记为 data_unavailable 并保留其它已取得的事实，绝不伪装成 empty 或 0 分；JSON-RPC error 属于协议层拒绝，会在进阶课「分清协议错误与工具失败」中单独分类。',
          },
        ],
      },
      criteria: [
        {
          id: 'add-query-executor-seam',
          label: '在 registerSales 接入可选 queryExecutor',
          hint: '给 src/tools.ts 的 registerSales 增加可选异步参数 queryExecutor，存在时 await 它并继续过 queryFactSchema 与事实 Map，保留 dispatch 对 invalid_result 与 comparison_scope 的错误分类。',
          anyOf: ['queryexecutor', 'tools.ts', 'registersales', '异步.*执行器', '自定义.*执行'],
        },
        {
          id: 'route-by-query-transport',
          label: '在 queries.ts 按 queryTransport 分流并调 queryMcp',
          hint: '在 src/queries.ts 引入 queryMcp 与 queryTransport：local 分支走本地 registerSales，mcp 分支初始化发现后用 args => queryMcp(adapters, args) 注册并在 finally 关闭连接。',
          anyOf: ['querymcp', 'querytransport', 'mcp-mode', 'local', 'tools/call'],
        },
      ],
      referencePrompt: '修改 src/tools.ts 和 src/queries.ts：给 registerSales 增加可选 queryExecutor 参数，query_sales handler 改为 async，存在 queryExecutor 时 await 它并继续经 queryFactSchema 写入事实 Map，同时在 dispatch 的 catch 中为 invalid_result： 前缀保留 invalid_result 分类；在 src/queries.ts 引入 queryMcp 与 queryTransport，local 模式直接本地注册并运行，mcp 模式在初始化和发现后把 args => queryMcp(adapters, args) 传给 registerSales。',
      assistant: {
        intentSummary: '已在 src/tools.ts 补齐可选 queryExecutor 接点与 invalid_result 分类，并在 src/queries.ts 按 queryTransport 接通 queryMcp。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/tools.ts',
              snippet: 'export function registerSales(adapters: Adapters, queryExecutor?: (args: unknown) => Promise<unknown>) {',
              endSnippet: '    const fact = queryFactSchema.parse(queryExecutor ? await queryExecutor(querySchema.parse(args)) : querySales(data, querySchema.parse(args)));',
            },
            text: 'query_sales 参数先过本地 querySchema，再由可选 queryExecutor 执行，返回后照常过 queryFactSchema 并写入事实 Map，不复制业务查询实现。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/queries.ts',
              snippet: "  if (queryTransport === 'local') {",
              endSnippet: '    registerSales(adapters, args => queryMcp(adapters, args));',
            },
            text: 'queryTransport 只切换查询适配方式，不改动 runAgent 的循环上限、call_id 配对和历史上下文逻辑。',
            simulationNote: '运行验收套件后可展开检查行的执行轨迹，核对 tools/call 参数、structuredContent 与工具失败（mcp-tool-failure）下的 data_unavailable 回执。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 tools/call 与工具失败处理',
        },
      },
    },
  },
  {
    ...common,
    id: 'validate-mcp-results',
    title: '核对工具文本与结构化事实',
    order: 830,
    check: 'mcp-result',
    starter: mcpQueryProject,
    reference: mcpValidatedProject,
    prerequisites: ['完成「把自己的查询注册到课程服务」，能跟踪一次真实工具调用与反馈'],
    legacyTopics: ['2.12', '6.7', '6.8', '6.10', '6.11'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tools.ts', 'src/mcp-client.ts'],
      intro: {
        summary: '本课加固 src/mcp-result.ts 的 parseMcpResult，支持在缺少 structuredContent 时解码单段 JSON 文本事实，并在文本与结构化结果同时存在且矛盾时抛出 invalid_result。',
        scaffoldNotice: {
          text: 'src/tools.ts 的 dispatch 已把 invalid_result： 前缀保留为 invalid_result 分类，其余查询异常保持 data_unavailable。本课只修改 src/mcp-result.ts；跨地区范围与数据集绑定校验在进阶课「核对外部事实与服务授权范围」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/tools.ts',
              snippet: "error instanceof Error && error.message.startsWith('invalid_result：') ? 'invalid_result'",
            },
          ],
        },
        observe: {
          prompt: '先切换到「只返回 JSON 文本」场景运行练习起点，再切换「文本与结构化单位矛盾」观察表现。',
          expectedPhenomenon: '起点强制要求 structuredContent，导致纯文本合法 JSON 被拒绝，且未比对文本与结构化字段是否一致。',
          presetScenarioId: 'mcp-text-only',
          anchor: {
            target: 'starter',
            file: 'src/mcp-result.ts',
            snippet: "  if (response.structuredContent === undefined) throw new Error('invalid_result：缺少结构化事实');",
          },
        },
        notes: [
          {
            title: '为什么拿到 structuredContent 后还要再校验文本内容？',
            body: '如果外部服务在文本和结构化字段里给出了不同的金额、单位、筛选条件或 rowIds，说明返回体本身自相矛盾。程序不能任选其一放行，必须以 invalid_result 拒绝，防止坏事实混入模型上下文。',
          },
          {
            title: '这些下拉场景验证了什么边界？',
            body: '「只返回 JSON 文本」和「文本与结构化单位矛盾」只在模拟模式下改写服务端返回格式，用来检验客户端解码逻辑；验收通过说明程序校验有效，不代表任意外部服务的数据真实可靠。',
          },
        ],
      },
      criteria: [
        {
          id: 'parse-single-text-fact',
          label: '解码单段 JSON 文本并做 Schema 校验',
          hint: '在 parseMcpResult 保留 isError 检查后，筛出 type === "text" 的唯一文本段，JSON.parse 并经 queryFactSchema.safeParse 校验，无 structuredContent 时返回校验后的文本事实。',
          anyOf: ['json.parse', '纯文本', '文本.*事实', '缺少.*structuredcontent', 'text'],
        },
        {
          id: 'reject-conflicting-facts',
          label: '文本与结构化事实不一致时抛 invalid_result',
          hint: '当 structuredContent 存在时同样用 queryFactSchema.safeParse 校验，并比较规范化后的两者，任何字段矛盾都抛出 invalid_result。',
          anyOf: ['矛盾', '不一致', '比较', 'structuredcontent', 'invalid_result'],
        },
      ],
      referencePrompt: '修改 src/mcp-result.ts 的 parseMcpResult：保留 envelope 解析与 isError 的 data_unavailable 分类，改为先提取唯一一段 type 为 text 的内容，经 JSON.parse 和 queryFactSchema.safeParse 校验；缺少 structuredContent 时返回文本事实；若 structuredContent 存在则同样校验并比较两者规范化 JSON，有矛盾时抛出 invalid_result。',
      assistant: {
        intentSummary: '已在 src/mcp-result.ts 完成纯 JSON 文本回退解析与文本/结构化一致性比对。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-result.ts',
              snippet: "  const texts = response.content.filter(item => item.type === 'text');",
              endSnippet: '  if (response.structuredContent === undefined) return text.data;',
            },
            text: '无论服务端是否提供 structuredContent，都要求 content 中恰好有一段可解码且符合 queryFactSchema 的 JSON 文本，坏 JSON 或非法字段直接抛 invalid_result。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-result.ts',
              snippet: '  const structured = queryFactSchema.safeParse(response.structuredContent);',
              endSnippet: "  if (JSON.stringify(structured.data) !== JSON.stringify(text.data)) throw new Error('invalid_result：文本与结构化事实矛盾');",
            },
            text: '文本与结构化事实同时存在时逐字段规范化比对，只要金额、单位、筛选条件或来源有一处冲突就拒绝作为有效事实返回。',
            simulationNote: '可先切到「文本与结构化单位矛盾」观察 invalid_result 回执，再跑完整验收套件。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对纯文本解码与矛盾结果拒绝',
        },
      },
    },
  },
  {
    ...common,
    id: 'mcp-query-challenge',
    title: '修复参数转发，再下载运行服务',
    order: 840,
    check: 'mcp-challenge',
    starter: mcpChallengeStarter,
    reference: mcpValidatedProject,
    suggestedInputs: [
      { label: '查 2026-10 华南销售额', input: '2026-10 华南销售额', note: '核对跨地区筛选参数已完整转发' },
      { label: '查无记录月份（空集）', input: '2026-08 华东销售额', note: '核对空集在 MCP 下与 local 一致' },
    ],
    prerequisites: ['完成「核对工具文本与结构化事实」，能分清协议错误、工具失败和非法结果'],
    legacyTopics: ['6.6', '6.7', '6.11', '10.1', '10.6'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/tools.ts', 'src/queries.ts', 'src/mcp-result.ts'],
      intro: {
        summary: '本课是 S6 stdio 阶段挑战：定位服务端查询转发漏传筛选条件的故障并修复，使不同地区、空集、零金额与观察记忆查询都与 local 模式保持一致。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的客户端初始化、发现、结果校验与连接清理，只在 src/mcp-service.ts 的 execute 注入了参数转发缺陷。请先运行起点或验收套件比对请求参数与返回 filters，再独立写出修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-service.ts',
              snippet: 'export function createMcpTools(context: { hasData: boolean; data: unknown }) {',
              endSnippet: '  }];',
            },
          ],
        },
        observe: {
          prompt: '先查询「2026-10 华东销售额」或直接运行验收套件，对照 tools/call 的请求参数与返回的 filters。',
          expectedPhenomenon: '请求带上了 region: "华东"，但服务端只转发了 month，返回了整月汇总，验收套件的 source、zero 与 empty 用例全部变红。',
          anchor: {
            target: 'starter',
            file: 'src/mcp-service.ts',
            snippet: 'execute: (args: unknown) => queryFactSchema.parse(querySales(data, querySchema.parse({ month: querySchema.parse(args).month }))),',
          },
        },
        notes: [
          {
            title: '下载独立工程后如何验证真实 stdio MCP 服务？',
            body: '保持 mcp 模式下载当前工程，在解压目录运行 pnpm install 与 pnpm start，输入同一问题后界面会标示「实际 MCP stdio 服务」，协议消息中可见 initialize、tools/list 与 tools/call。SDK stdio 子进程不继承模型 Key，查询子进程使用空环境变量，结束或停止时会清理连接与进程。',
          },
          {
            title: '网页验收与本地 stdio 验证分别证明什么？',
            body: '网页验收证明协议生命周期、参数校验和结果解码逻辑在内存模拟下正确；本地运行证明真实 stdio 子进程、源码热读取与进程清理正常；真实模型回答质量则属于另一项独立验证，本课主线只要求前两项。',
          },
        ],
      },
      criteria: [
        {
          id: 'forward-full-parsed-query',
          label: '向 querySales 传入完整 querySchema.parse(args)',
          hint: '在 src/mcp-service.ts 的 execute 中把完整经过 querySchema.parse(args) 校验的参数交给 querySales，不能只截取 month。',
          anyOf: ['mcp-service', 'queryschema.parse', '完整.*参数', '转发.*地区', 'region', '不.*只.*month'],
        },
        {
          id: 'preserve-fact-validation',
          label: '保留原有 querySales 与 queryFactSchema 校验',
          hint: '继续复用 querySales 计算和 queryFactSchema.parse 校验，不改写查询逻辑或写死地区和金额。',
          anyOf: ['querysales', 'queryfactschema', '保留.*校验', '复用.*查询', 'filters'],
        },
      ],
      referencePrompt: '修复 src/mcp-service.ts 的 execute：把完整经过 querySchema.parse(args) 校验的参数直接传入 querySales(data, ...)，不要只重组 month，保留原有的 queryFactSchema.parse 校验与其他模块不变。',
      assistant: {
        intentSummary: '已修复 src/mcp-service.ts 的参数转发缺陷，完整保留 month、region 与 channel 筛选条件。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-service.ts',
              snippet: '    execute: (args: unknown) => queryFactSchema.parse(querySales(data, querySchema.parse(args))),',
            },
            text: '直接把 querySchema.parse(args) 的完整筛选条件交给 querySales，使地区筛选、零金额和空集在 mcp 与 local 模式下返回同一组事实。',
            simulationNote: '验收通过后，可点击顶栏「下载工程」在本地运行 pnpm install && pnpm start，实测真实 stdio 子进程与协议消息。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行阶段挑战验收套件核对完整参数转发与多场景一致',
        },
      },
    },
  },
];
