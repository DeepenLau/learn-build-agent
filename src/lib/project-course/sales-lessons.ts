import type { ProjectLesson } from './guide';
import {
  describeToolStarter,
  describeToolProject,
  validateToolInitialProject,
  validateToolProject,
  executeToolProject,
  salesToolProject,
  salesChallengeStarter,
} from './sales-tools';

const question = '2026-10 华东销售额是多少？';
const call = { type: 'function_call', name: 'query_sales', call_id: 'sales_2026_10_east', arguments: '{"month":"2026-10","region":"华东"}' };
const fact = { filters: { month: '2026-10', region: '华东' }, dataset: 'course-sales-v1', unit: '分', status: 'found', amountCents: 180000, rowIds: ['s5', 's6'] };
const receipt = { callId: call.call_id, result: { ok: true, fact } };
const answer = { answer: '已按工具记录核对销售额，金额单位为分。', facts: [fact], errors: [] };
const common = { stage: 'S2', version: '2', checksVersion: '1', status: 'published' as const, streaming: true };

export const salesLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'describe-sales-tool',
    title: '观察模型提出的查询请求',
    order: 200,
    prerequisites: ['完成「换一批记录检查结构化回答」，能找到模型的完整 output'],
    legacyTopics: ['0.2', '1.1', '1.2', '1.3', '1.5', '1.6', '2.1', '2.2', '4.1', '10.1'],
    starter: describeToolStarter,
    reference: describeToolProject,
    check: 'tool-description',
    input: '{"region":"华东","amountCents":32000,"source":"row-01"}',
    suggestedInputs: [
      { label: '查 2026-10 华东销售额', input: question, note: '观察模型提出的 query_sales 调用' },
      { label: '查 2026-10 华南销售额', input: '2026-10 华南销售额是多少？' },
    ],
    sampleOutput: { region: '华东', amountCents: 32000, source: 'row-01' },
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tool-contract.ts', 'src/contracts.ts', 'src/budget.ts'],
      intro: {
        summary: '本课把 query_sales 工具描述传给模型，让入口从模型完整 output 中提取 function_call 决策，同时兼容 S1 直接输入销售摘要 JSON 的路径。',
        scaffoldNotice: {
          text: '练习起点已提供扩展后的 src/contracts.ts、支持数组历史与 tools 预算的 src/budget.ts（contextWindow 16384、maxOutputTokens 2048），以及 src/tool-contract.ts、src/sales-data.ts、src/query-sales.ts、src/tools.ts、src/grounded-answer.ts。本课只修改 src/main.ts 与 src/prompt.ts；参数校验、工具执行和回执反馈在随后三课逐一接通。',
          anchors: [
            {
              target: 'starter',
              file: 'src/tool-contract.ts',
              snippet: 'export const queryTool = {',
              endSnippet: "  }, required: ['month'], additionalProperties: false }, strict: false,\n};",
            },
            {
              target: 'starter',
              file: 'src/budget.ts',
              snippet: 'export function buildRequest(input: string | unknown[], instructions: string, tools: unknown[] = []): ModelRequest {',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点查看默认摘要 JSON 的执行轨迹，确认模型响应的 output 中只有文本，没有携带任何 tools 描述或 function_call。',
          expectedPhenomenon: 'src/main.ts 仍按 S1 方式只传 input 与 instructions，没有把 query_sales 工具传给模型。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'const request = buildRequest(input, instructions);',
          },
        },
        notes: [
          {
            title: '工具描述里的 JSON Schema 能替代程序校验吗？',
            body: '不能。queryTool 的描述和 JSON Schema 只用来告诉模型工具用途与参数格式（month 必填、region 可选、禁止额外字段），帮助模型组织请求；实际是否允许执行仍由程序在下一课独立检查。',
          },
          {
            title: '模拟器的销售问答范围是什么？',
            body: '课程销售数据为固定夹具，用于练习流程，不属于实时业务数据。网页模拟只识别 YYYY-MM 与华东、华南、华北或全部地区，未知提问会返回 simulation_scope；真实模型的工具选择表现需在真实调用中观察。',
          },
        ],
      },
      criteria: [
        {
          id: 'pass-query-tool',
          label: '请求携带 queryTool 描述',
          hint: '在 src/main.ts 导入 queryTool 并作为第三个参数传给 buildRequest(input, instructions, [queryTool])。',
          anyOf: ['querytool', 'query_sales.*描述', 'buildrequest.*tool', '传入.*工具'],
        },
        {
          id: 'extract-function-call',
          label: '提取单次 function_call 返回 decision',
          hint: '从 response.output 筛选 type 为 function_call 的项；有 1 个调用时返回 { decision: calls[0] }，多个调用抛 call_limit；缺少调用时只放行合法 S1 摘要 JSON，销售问题抛 missing_tool。',
          anyOf: ['function_call', 'decision', 'missing_tool', 'call_limit'],
        },
        {
          id: 'update-sales-prompt',
          label: '更新销售查询与终答指令',
          hint: '在 src/prompt.ts 中要求销售问题先调用 query_sales，约定收到回执后输出含 answer、facts、errors 的 JSON，并保留直接摘要 JSON 的旧格式。',
          anyOf: ['prompt.ts', '先调用.*query_sales', 'facts.*errors', '销售问题.*查询'],
        },
      ],
      referencePrompt: '修改 src/main.ts 与 src/prompt.ts：在 src/main.ts 导入 queryTool 传给 buildRequest(input, instructions, [queryTool])，从 response.output 筛选 function_call，有单个调用时返回 { decision: calls[0] }，多个调用抛 call_limit，缺少调用时仅当输入本身通过 parseAnswer 才兼容旧摘要，否则抛 missing_tool；更新 src/prompt.ts 要求销售问题先调用 query_sales 并约定 answer、facts、errors 终答格式。',
      assistant: {
        intentSummary: '已在 src/main.ts 接入 queryTool 描述与 function_call 提取分支，并更新 src/prompt.ts 的销售查询指令。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const request = buildRequest(input, instructions, [queryTool]);',
            },
            text: '将工具定义一并交给 buildRequest 计入上下文预算，再发往 streamAnswer。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "const calls = response.output.filter(item => item !== null && typeof item === 'object' && 'type' in item && item.type === 'function_call');",
              endSnippet: 'return { decision: calls[0] };',
            },
            text: '程序先检查完整 output 中的 function_call：销售问题没有工具请求直接报 missing_tool，超出单次调用报 call_limit，合法单次请求先返回原始 decision，本课暂不执行工具。',
            simulationNote: '点下方「查 2026-10 华东销售额」填入输入后运行，可以在返回里看到 query_sales、参数字符串与 call_id，轨迹中没有 tool-call 事件。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/prompt.ts',
              snippet: "export const instructions = '你是业务助理。销售问题必须先调用 query_sales",
            },
            text: '指令明确销售问题先查 query_sales 且不编造金额，同时保留直接摘要 JSON 的旧路径。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '用「2026-10 华东销售额是多少？」运行观察 function_call 决策',
          input: question,
        },
      },
    },
  },
  {
    ...common,
    id: 'validate-sales-call',
    title: '在执行前检查工具名与参数',
    order: 210,
    prerequisites: ['完成「观察模型提出的查询请求」，能区分参数字符串与解码后的值'],
    legacyTopics: ['2.3', '2.4', '2.8', '4.2', '4.8', '10.5', '10.8'],
    starter: describeToolProject,
    reference: validateToolProject,
    input: question,
    check: 'tool-validation',
    sampleOutput: { decision: { call, args: { month: '2026-10', region: '华东' } } },
    sampleResult: { decision: { call, args: { month: '2026-10', region: '华东' } } },
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tool-contract.ts'],
      intermediate: validateToolInitialProject,
      intro: {
        summary: '本课在工具执行之前对模型提出的 function_call 做运行时校验：核对调用对象、工具名白名单、参数 JSON 解码与字段 Schema，拦截非法调用。',
        scaffoldNotice: {
          text: 'src/tool-contract.ts 已提供 callSchema、querySchema 与完整的 validateCall(value) 实现，本课只修改 src/main.ts。实际注册与执行工具在下一课「执行自己的销售查询」接入。',
          anchors: [
            {
              target: 'starter',
              file: 'src/tool-contract.ts',
              snippet: 'export function validateCall(value: unknown) {',
              endSnippet: '  return { call, args: args.data } as const;\n}',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，观察返回的 decision 中 arguments 字段的类型。',
          expectedPhenomenon: '起点直接返回原始 calls[0]，arguments 仍是未解码的 JSON 字符串，也没有核对工具名或参数合法性。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'return { decision: calls[0] };',
          },
        },
        notes: [
          {
            title: '为什么禁止用对象属性直接查找工具名？',
            body: '如果写成 handlers[call.name]，模型传入 constructor、toString 或 __proto__ 等原型属性时会绕过预期边界。validateCall 使用精确字符串比对（call.name !== queryTool.name），并在解析前用 callSchema 校验 call_id 格式。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'parse-call-and-args',
            label: '解析调用结构与参数 JSON',
            hint: '先用 callSchema.parse(calls[0]) 解析调用对象，再解码 call.arguments 字符串。',
            anyOf: ['callschema', 'json.parse', '解码.*参数', '解析.*arguments', '解析.*参数'],
          },
          {
            id: 'return-decision-args',
            label: '返回带解码参数的 decision',
            hint: '把解析得到的调用对象和参数结果包装在 decision 中返回，本课仍不执行工具。',
            anyOf: ['decision', '返回.*args', 'call.*args'],
          },
        ],
        partialPrompt: '修改 src/main.ts：用 callSchema.parse(calls[0]) 解析调用对象，再用 JSON.parse(call.arguments) 解码参数字符串，返回 { decision: { call, args } }。',
        intermediateAssistant: {
          intentSummary: '已在 src/main.ts 解析调用对象并解码 arguments 生成初版快照，但目前直接调用 JSON.parse，漏掉了工具白名单与参数 Schema 校验。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/main.ts',
                snippet: 'return { decision: { call, args: JSON.parse(call.arguments) } };',
              },
              text: '正常输入下能解出 { month: "2026-10", region: "华东" }，但遇到未知工具名、原型属性、13 月、越界地区或额外字段时会直接放行，坏 JSON 还会抛出未捕获异常。',
              simulationNote: '切换到「未知工具」或「13 月」等故障场景运行，或运行验收套件，可以看到 7 项非法调用检查全部变红。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「未知工具」场景观察初版未拦截越权工具',
            scenarioId: 'tool-unknown',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'validate-call-boundary',
            label: '接入 validateCall 白名单与参数校验',
            hint: '在 src/main.ts 导入并调用 validateCall(call)，统一校验工具白名单、合法 JSON 和 querySchema（拒绝缺月份、13 月、越界地区和额外字段），失败返回 unknown_tool、invalid_json 或 invalid_arguments。',
            anyOf: ['validatecall', '白名单', 'queryschema', 'unknown_tool', 'invalid_arguments', 'invalid_json', '工具名.*校验'],
          },
        ],
        referencePrompt: '在 src/main.ts 导入并改为返回 { decision: validateCall(call) }，在执行前统一完成工具白名单、合法 JSON 和 querySchema 参数校验，非法调用返回 unknown_tool、invalid_json 或 invalid_arguments 且不执行工具。',
        fullReferencePrompt: '修改 src/main.ts：先用 callSchema.parse(calls[0]) 解析调用，再导入并调用 validateCall(call) 完成工具名白名单、JSON 解码和 querySchema 参数校验，返回 { decision: validateCall(call) }，非法调用按 unknown_tool、invalid_json、invalid_arguments 归类且不执行工具。',
        fastForwardNote: '首轮提示词已经同时包含调用解析与 validateCall 白名单和参数 Schema 校验，这里直接生成完整参考实现。若只做 JSON.parse，未知工具、原型名、13 月、越界地区与额外参数都会绕过检查。',
        finalAssistant: {
          intentSummary: '已在 src/main.ts 接入 validateCall(call)，完成执行前的工具白名单与参数 Schema 校验。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/main.ts',
                snippet: 'return { decision: validateCall(call) };',
              },
              text: 'validateCall 按顺序核对 callSchema、query_sales 精确名称、JSON 语法和 querySchema.strict()；失败时保留原 call 与明确错误码，绝不把未知名称回退为默认工具。',
              simulationNote: '验收套件会依次测试未知工具、constructor 原型名、坏 JSON、缺月份、13 月、越界地区与额外字段，全部在零 tool-call 事件下拦截。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对 7 类非法调用拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'execute-sales-tool',
    title: '执行自己的销售查询',
    order: 220,
    prerequisites: ['完成「在执行前检查工具名与参数」，能读取 safeParse 的成功分支'],
    legacyTopics: ['2.5', '2.9', '2.11', '2.13', '13.1'],
    starter: validateToolProject,
    reference: executeToolProject,
    input: question,
    suggestedInputs: [
      { label: '查全部地区汇总', input: '2026-10 全部地区销售额是多少？' },
      { label: '查无记录月份（空集）', input: '2026-08 华东销售额是多少？', note: '观察合法空集回执（status: empty）' },
    ],
    check: 'tool-execution',
    sampleOutput: { receipt },
    sampleResult: { receipt },
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tools.ts', 'src/query-sales.ts', 'src/sales-data.ts'],
      intro: {
        summary: '本课在入口注册课程销售查询工具，并通过 dispatch 执行已校验的 query_sales 调用，返回绑定原 callId 的结构化回执 receipt。',
        scaffoldNotice: {
          text: 'src/query-sales.ts（数据校验、月份与地区筛选、安全整数求和）、src/sales-data.ts（含 2026-10 华东 s5 的 120000 分和 s6 的 60000 分）以及 src/tools.ts 中的 registerSales 和 dispatch 已经提供。本课只修改 src/main.ts；把回执交回模型生成终答在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/tools.ts',
              snippet: 'export function registerSales(adapters: Adapters) {',
              endSnippet: '  return { callId, result: { ok: false, code: \'data_unavailable\' } };\n  }\n}',
            },
            {
              target: 'starter',
              file: 'src/query-sales.ts',
              snippet: 'export function querySales(input: unknown, query: Query): Fact {',
              endSnippet: '  return { ...base, status: \'found\', amountCents, rowIds: selected.map(row => row.id) };\n}',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，确认参数校验已通过但执行轨迹中仍没有任何 tool-call 或 tool-result 事件。',
          expectedPhenomenon: '起点只返回 validateCall 的 decision，尚未注册 query_sales，也没有调用 dispatch 读取 s5 和 s6 合计 180000 分。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'return { decision: validateCall(call) };',
          },
        },
        notes: [
          {
            title: '空集、零金额与读取失败为何必须区分？',
            body: '合法空集返回 status: "empty"、amountCents: null 与空 rowIds；存在记录但合计为 0 分返回 status: "found"、amountCents: 0 与实际 rowIds；显式坏数据或 readError: true 抛出 data_unavailable，不退回默认夹具，也不伪装成空集。',
          },
          {
            title: '网页运行和验收套件如何切换数据集？',
            body: '常规运行读取 src/sales-data.ts；验收套件通过 adapters.hasData 与 adapters.data 注入另一批公开记录（例如 check-sales-v2、零金额、空集、readError: true 和 data: null），不改动源码即可验证查询逻辑。readError 是课程故障开关，未连接外部数据库。',
          },
        ],
      },
      criteria: [
        {
          id: 'register-sales-tool',
          label: '请求前注册 query_sales 工具',
          hint: '在 src/main.ts 首次调用 streamAnswer 之前调用 registerSales(adapters) 注册销售查询函数。',
          anyOf: ['registersales', '注册.*工具', '注册.*查询'],
        },
        {
          id: 'dispatch-and-return-receipt',
          label: '用 dispatch 执行并返回 receipt',
          hint: '把原返回 decision 的位置改为 await dispatch(call, adapters)，返回 { receipt }，保留原有校验与单次调用限制。',
          anyOf: ['dispatch', 'receipt', '回执'],
        },
      ],
      referencePrompt: '修改 src/main.ts：在首次调用 streamAnswer 之前调用 registerSales(adapters) 注册查询工具，并把返回 decision 改为 return { receipt: await dispatch(call, adapters) }，保留请求预算、流式接收和单次调用检查。',
      assistant: {
        intentSummary: '已在 src/main.ts 接入 registerSales 注册与 dispatch 执行，返回绑定原 callId 的查询回执。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'registerSales(adapters);',
            },
            text: '在发起模型请求前注册 query_sales，由 registerSales 按 adapters.hasData 决定读取注入数据还是本地夹具。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'return { receipt: await dispatch(call, adapters) };',
            },
            text: 'dispatch 内部先执行 validateCall，合法时再调用 adapters.tool 产生真实的 tool-call 与 tool-result 轨迹事件，并按 factSchema 校验返回值。',
            simulationNote: '运行验收套件后可展开「有来源的零金额」「合法空集保留范围」「读取失败不伪装为空集」与「显式坏数据不退回默认夹具」的执行轨迹，核对 operationId 与 callId 一一对应。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对真实工具执行与各类数据回执',
        },
      },
    },
  },
  {
    ...common,
    id: 'feedback-sales-facts',
    title: '把查询结果交回模型',
    order: 230,
    prerequisites: ['完成「执行自己的销售查询」，能按 callId 找到一次工具结果'],
    legacyTopics: ['2.9', '4.9', '4.10', '13.2'],
    starter: executeToolProject,
    reference: salesToolProject,
    input: question,
    suggestedInputs: [
      { label: '查无记录月份（空集）', input: '2026-08 华东销售额是多少？', note: '观察无记录时的终答与空集事实' },
    ],
    check: 'tool-feedback',
    sampleOutput: answer,
    sampleResult: answer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/grounded-answer.ts', 'src/tools.ts', 'src/prompt.ts'],
      intro: {
        summary: '本课把工具回执按原 call_id 拼入完整上下文历史交回模型发起第二次请求，并用 parseGroundedAnswer 核对终答 JSON 的 facts 与 errors 是否与真实回执一致。',
        scaffoldNotice: {
          text: 'src/grounded-answer.ts 的 parseGroundedAnswer 已经提供，src/prompt.ts 也已约定 answer、facts、errors 终答格式。本课只修改 src/main.ts；支持多工具批次和有上限的多轮循环将在后续循环课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/grounded-answer.ts',
              snippet: 'export function parseGroundedAnswer(text: string, receipts: Receipt[]) {',
              endSnippet: '  return parsed.data;\n}',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，确认程序已拿到 receipt（180000 分，来源 s5、s6），但执行轨迹中只有 1 次模型请求，还没有把回执送回模型生成终答。',
          expectedPhenomenon: '入口在拿到 dispatch 回执后直接返回 { receipt }，模型尚未看见查询结果。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'return { receipt: await dispatch(call, adapters) };',
          },
        },
        notes: [
          {
            title: '为什么第二次请求必须保留完整 response.output？',
            body: '只回传 output_text 会丢掉原 function_call 以及 reasoning 等非文本上下文，模型无法按 call_id 对应回执。拼入原用户问题、完整 response.output 与 function_call_output 后，第二次请求也必须重新经过 buildRequest 计入上下文预算。',
          },
          {
            title: 'parseGroundedAnswer 核对到哪一层？',
            body: '它验证 JSON 语法、字段结构，以及 facts 与 errors 是否与真实工具回执集合一致（金额、范围、单位、数据集和来源 ID 不能被改写）。自然语言 answer 正文是否准确转述事实会在后续报告校验课处理。',
          },
        ],
      },
      criteria: [
        {
          id: 'build-feedback-history',
          label: '构建含完整 output 与同标识回执的 history',
          hint: '将原用户问题、完整 response.output 和 { type: "function_call_output", call_id: receipt.callId, output: JSON.stringify(receipt.result) } 组成 history。',
          anyOf: ['function_call_output', 'response.output', 'history', 'call_id.*receipt'],
        },
        {
          id: 'second-model-request',
          label: '经预算发起第二次模型请求并禁二次调用',
          hint: '用 buildRequest(history, instructions, [queryTool]) 经 streamAnswer 发起第二次请求，若终答阶段再次出现 function_call 则抛出 call_limit。',
          anyOf: ['第二次.*请求', 'buildrequest.*history', '终答.*再次.*工具', 'call_limit'],
        },
        {
          id: 'parse-grounded-answer',
          label: '用 parseGroundedAnswer 校验终答',
          hint: '把第二次响应的 output_text 与 [receipt] 传给 parseGroundedAnswer，拒绝坏 JSON 或改写事实的终答。',
          anyOf: ['parsegroundedanswer', '核对.*终答', 'grounding_error', '事实.*回执.*一致'],
        },
      ],
      referencePrompt: '修改 src/main.ts：拿到 receipt 后构建 history（包含原 user 问题、完整 response.output 和带 receipt.callId 与 JSON.stringify(receipt.result) 的 function_call_output），经 buildRequest(history, instructions, [queryTool]) 和 streamAnswer 发起第二次模型请求，若终答仍出现 function_call 则抛 call_limit，最后返回 parseGroundedAnswer(final.output_text, [receipt])。',
      assistant: {
        intentSummary: '已在 src/main.ts 接通工具回执二次请求与 parseGroundedAnswer 事实核对。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const history = [',
              endSnippet: '  ];',
            },
            text: '成功、合法空集与失败回执都用 function_call_output 按原 call_id 回传，并完整保留上一轮 reasoning、message 与 function_call。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const final = await streamAnswer(buildRequest(history, instructions, [queryTool]), adapters);',
              endSnippet: 'return parseGroundedAnswer(final.output_text, [receipt]);',
            },
            text: '第二次请求同样受 buildRequest 预算约束；终答阶段再次要求工具会触发 call_limit，终答正文则由 parseGroundedAnswer 逐项核对 facts 与 errors。',
            simulationNote: '验收套件包含 tool-wrong-fact（终答改写金额）与 tool-bad-final（终答坏 JSON）两项反例，分别触发 grounding_error 与 parse_error。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对二次请求配对与事实一致性校验',
        },
      },
    },
  },
  {
    ...common,
    id: 'grounded-sales-challenge',
    title: '换记录复验有来源的回答',
    order: 240,
    prerequisites: ['完成「把查询结果交回模型」，能核对输入、工具轨迹与终答'],
    legacyTopics: ['2.11', '4.10', '13.1', '13.2'],
    starter: salesChallengeStarter,
    reference: salesToolProject,
    input: question,
    check: 'tool-feedback',
    sampleOutput: answer,
    sampleResult: answer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/main.ts', 'src/grounded-answer.ts', 'src/sales-data.ts'],
      intro: {
        summary: '本课是工具查询阶段挑战：起点工程虽能跑通流程并输出格式合法的终答，但查询求和结果与真实记录金额不符。请通过轨迹定位缺陷并修复，保持全部校验边界不回归。',
        scaffoldNotice: {
          text: '挑战起点的输入校验、预算控制、参数白名单、同标识回执与终答事实核对都已保留，仅在查询实现中引入了求和缺陷。请先运行起点并对照执行轨迹定位出错文件，再独立拟定修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/query-sales.ts',
              snippet: 'export function querySales(input: unknown, query: Query): Fact {',
              endSnippet: '  return { ...base, status: \'found\', amountCents, rowIds: selected.map(row => row.id) };\n}',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点并执行验收套件，对比 s5（120000 分）与 s6（60000 分）的实际记录和工具返回的 amountCents。',
          expectedPhenomenon: '起点返回了格式正确的 JSON 终答，但 amountCents 为 0，与 s5、s6 合计 180000 分不符；验收套件在「替换地区、金额与来源记录」处出现 Red。',
          anchor: {
            target: 'starter',
            file: 'src/query-sales.ts',
            snippet: 'const amountCents = selected.reduce((total, row) => total + 0, 0);',
          },
        },
        notes: [
          {
            title: '为什么不能在代码里写死 180000 通过测试？',
            body: '验收套件会通过 adapters.data 注入另一批公开记录（例如华南 south-a 12345 分、south-b 0 分）并替换 call_id，同时检验零金额、空集、读取失败、越界参数与终答篡改。任何写死金额或固定记录的写法都会直接失败。',
          },
        ],
      },
      criteria: [
        {
          id: 'fix-query-sales-sum',
          label: '在 query-sales.ts 累加真实记录金额',
          hint: '定位到 src/query-sales.ts，把 selected.reduce 中的累加逻辑改为累加每条记录的 row.amountCents，保留安全整数溢出检查。',
          anyOf: ['query-sales', 'row.amountcents', '累加.*金额', '求和.*amountcents', '修复.*求和'],
        },
        {
          id: 'keep-dynamic-and-guards',
          label: '不写死金额并保留既有边界校验',
          hint: '保持动态按筛选结果求和，不写死 180000，同时保留原有输入检查、安全整数检查、空集、零金额与终答核对。',
          anyOf: ['安全整数', '动态', '180000', '保留.*校验', '不写死'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修改 src/query-sales.ts 的 querySales：将 selected.reduce 里的 total + 0 改为累加每条匹配记录的 row.amountCents，不要写死 180000，保留安全整数检查、空集、零金额以及原有参数与终答校验。',
      assistant: {
        intentSummary: '已修复 src/query-sales.ts 中的金额累加逻辑，恢复按筛选记录动态求和。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-sales.ts',
              snippet: 'const amountCents = selected.reduce((total, row) => total + row.amountCents, 0);',
              endSnippet: "if (!Number.isSafeInteger(amountCents)) throw new Error('data_unavailable');",
            },
            text: '求和改为读取每条筛选记录的 row.amountCents，并在溢出安全整数范围时抛出 data_unavailable。',
            simulationNote: '验收套件会使用替换后的华南 12345 分数据、零金额、空集、读取故障及非法工具调用全面复验；你也可以下载当前工程在本地修改 sales-data.ts 验证两端逻辑同源。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行完整验收套件确认所有工具与事实边界变绿',
        },
      },
    },
  },
];
