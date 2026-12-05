import type { ProjectLesson } from './guide';
import {
  analysisStarter,
  analysisWiredInitialProject,
  analysisWiredProject,
  analysisProject,
} from './analysis-projects';

const input = '分析2026-10华东线上销售额，生成JSON产物';
const sample = {
  answer: '已执行受限分析，产物事实与允许记录一致。',
  facts: [
    {
      kind: 'regions',
      status: 'found',
      amountCents: 120000,
      rowCount: 1,
      quantity: 12,
      groups: [
        {
          region: '华东',
          amountCents: 120000,
          rowCount: 1,
          quantity: 12,
          rowIds: ['s5'],
        },
      ],
      rowIds: ['s5'],
      filters: { month: '2026-10', region: '华东', channel: 'online' },
      dataset: 'course-sales-v1',
      unit: '分',
    },
  ],
  errors: [],
};

const common = {
  stage: 'S7',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  mcp: true,
  mcpHttp: true,
  streaming: true,
  input,
  sampleOutput: sample,
  sampleResult: sample,
};

export const analysisLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'bounded-analysis-contract',
    title: '把受限分析接到原工具循环',
    order: 1000,
    check: 'analysis-contract',
    starter: analysisStarter,
    reference: analysisWiredProject,
    suggestedInputs: [
      { label: '分析全部地区线上（多分组）', input: '分析2026-10全部地区线上销售额，生成JSON产物' },
      { label: '分析无记录月份（空集）', input: '分析2026-08华东线上销售额，生成JSON产物' },
    ],
    prerequisites: [
      '完成「核对工具文本与结构化事实」，能沿同一个查询入口保留会话、偏好、报告、任务与 MCP；能区分金额、记录条数和商品件数',
    ],
    legacyTopics: ['2.2', '2.4', '9.1', '9.2', '9.3', '10.1'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-contract.ts', 'src/analysis-tool.ts', 'src/analysis-history.ts'],
      intermediate: analysisWiredInitialProject,
      intro: {
        summary: '本课把受限分析工具 analyze_sales 接入现有的工具循环、上下文摘要与精简链路，让模型在同一个 Agent 中生成受限片段并读回 JSON 产物元数据。',
        scaffoldNotice: {
          text: '练习起点已提供 src/analysis-contract.ts、src/analysis-tool.ts（第一版结构校验）和 src/analysis-history.ts（含分析证据与进阶修复预留 helper），隔离子 QuickJS 运行器由宿主提供。本课修改 src/agent.ts、src/queries.ts、src/prompt.ts、src/context-summary.ts 与 src/context-compact.ts；独立金额与来源核对在下一课展开，受控代码修复在 S8 的分析修复进阶课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-contract.ts',
              snippet: "export const analysisArgsSchema = z.object({ filters: querySchema, code: z.string().min(1).max(4096).refine(code => sourceBytes(code) <= 4096, 'analysis source exceeds 4 KB') }).strict();",
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点输入「分析2026-10华东线上销售额，生成JSON产物」，观察当前循环是否知道 analyze_sales。',
          expectedPhenomenon: '起点只加载了 salesTools 与原有 tools.dispatch，没有注册 analyze_sales，执行轨迹里不会出现 analysis-start 和可下载的 sales-analysis.json。',
          anchor: {
            target: 'starter',
            file: 'src/agent.ts',
            snippet: "import { salesTools } from './tool-contract';",
            endSnippet: "import { dispatch } from './tools';",
          },
        },
        notes: [
          {
            title: '为什么在默认模拟模式下也能看到真实产物和 SHA-256？',
            body: '模拟模式只替代模型的工具请求和代码片段，收到的分析代码依然在独立的 QuickJS 运行器中实际编译执行，并生成可读取的 sales-analysis.json 与 64 位十六进制 SHA-256 摘要。',
          },
          {
            title: '为什么 analysis-history.ts 里已经出现了 repair_analysis？',
            body: 'analysis-history.ts 预置了 S8 分析修复进阶课会复用的历史证据配对校验。本课没有注册 repair_analysis，只接入 analyze_sales 的成功与失败分支。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'wire-agent-queries-prompt',
            label: '接入 analyze_sales 工具列表、派发与提示词',
            hint: '在 src/agent.ts 改从 analysis-contract 导入 analysisTools 和 analysis-tool 的 dispatch；在 src/queries.ts 调用 registerAnalysis 并向 local/MCP 工具列表追加 analysisTool；在 src/prompt.ts 补充 analyze_sales 任务规则。',
            anyOf: ['agent.ts', 'analysistools', 'registeranalysis', 'analyze_sales', 'queries.ts'],
          },
          {
            id: 'wire-context-summary',
            label: '在 context-summary.ts 接入分析历史证据',
            hint: '在 src/context-summary.ts 引入 analysis-history 的 schema 与 helper，给证据加上可选 analysis 字段、经 checkAnalysisEvidence 校验并从完整轮合并分析证据，保持 historical 与 needsRequery。',
            anyOf: ['context-summary', 'analysisevidence', 'checkanalysisevidence', '分析.*证据', '历史摘要'],
          },
        ],
        partialPrompt: '把受限分析接到原工具循环：在 src/agent.ts 改用 analysis-contract 的 analysisTools as salesTools 和 analysis-tool 的 dispatch；在 src/queries.ts 调用 registerAnalysis(adapters) 并在 local 与 MCP 两个分支的工具数组末尾加入 analysisTool；在 src/prompt.ts 补充 analyze_sales 规则；在 src/context-summary.ts 接入 analysis-history 的证据校验与提取，保留 historical 和 needsRequery。',
        intermediateAssistant: {
          intentSummary: '已完成 agent.ts、queries.ts、prompt.ts 与 context-summary.ts 的分析接线，生成初版快照，但 src/context-compact.ts 尚未豁免分析调用回执。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/context-compact.ts',
                snippet: '    if (result.ok === true) {\n      const fact = factSchema.safeParse(result.fact);\n      if (fact.success) return { ...value, output: JSON.stringify({ ok: true, fact: fact.data }) };\n    }',
              },
              text: '现有的 compactItems 会把成功的 function_call_output 精简成只剩 ok 和 fact，导致分析回执里的 artifact（id、name、sha256）在进入下一轮模型请求前被裁掉。',
              simulationNote: '运行验收套件观察 actual-groups、empty 和 zero 三项失败：模型第二轮收到的回执与实际工具输出不再一致。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/agent.ts',
                snippet: "import { analysisTools as salesTools } from './analysis-contract';",
                endSnippet: "import { dispatch } from './analysis-tool';",
              },
              text: '主循环仍沿用原来的预算上限和 call_id 配对，非分析工具由 analysis-tool 的 dispatch 自动委托回原 tools.dispatch。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件暴露第二轮请求缺失 artifact 元数据',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'exempt-analysis-in-context-compact',
            label: '在 context-compact.ts 用 analysisCallIds 完整保留分析回执',
            hint: '在 src/context-compact.ts 导入 analysisCallIds，在精简 items 前先收集本轮分析调用 ID，命中时原样保留对应的 function_call_output（保留 artifact 和失败详情）。',
            anyOf: ['context-compact', 'analysiscallids', '豁免', '保留.*artifact', '产物.*裁掉', '完整保留'],
          },
        ],
        referencePrompt: '修改 src/context-compact.ts：从 analysis-history 导入 analysisCallIds，先收集本轮分析调用的 call_id 集合，遇到对应 function_call_output 时直接原样返回，完整保留成功回执中的 artifact 元数据与失败详情，其它销售回执继续按原逻辑精简。',
        fullReferencePrompt: '在 src/agent.ts 改用 analysis-contract 的 analysisTools as salesTools 和 analysis-tool 的 dispatch；在 src/queries.ts 注册 registerAnalysis 并在 local/MCP 两个分支追加 analysisTool；在 src/prompt.ts 补充 analyze_sales 规则；在 src/context-summary.ts 接入 analysis-history 证据校验与提取；在 src/context-compact.ts 用 analysisCallIds 豁免分析调用的 function_call_output 以完整保留 artifact 元数据。',
        fastForwardNote: '首轮提示词已经把主循环接线、历史摘要和 context-compact.ts 的 analysisCallIds 豁免一次写齐，直接生成完整参考实现。若漏掉 context-compact.ts 的豁免，第二轮模型请求会在精简时丢掉 artifact 元数据导致回执不一致。',
        finalAssistant: {
          intentSummary: '已在 src/context-compact.ts 接入 analysisCallIds 豁免，完整保留分析产物元数据与失败回执。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/context-compact.ts',
                snippet: "import { analysisCallIds } from './analysis-history';",
                endSnippet: "    if ('call_id' in value && analysisCalls.has(String(value.call_id))) return value;",
              },
              text: '分析调用的回执包含产物 id、文件名与 SHA-256，精简器按 call_id 识别后原样放行，原有销售查询回执则继续精简节省窗口。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/queries.ts',
                snippet: '  registerAnalysis(adapters);',
                endSnippet: '    return await run(adapters, [...tools, analysisTool]);',
              },
              text: 'withQueries 同时向 local 与 MCP 分支注入 analysisTool，不另开分析入口，原有会话、偏好、报告和任务路径继续复用。',
              simulationNote: '验收套件会用替换数据集验证分组金额、条数、件数、空集、零金额以及非法月份/额外路径在执行前被拒。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对分析接线、产物回执与非法参数拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'bounded-analysis-artifact',
    title: '独立核对实际 JSON 产物',
    order: 1010,
    check: 'analysis-artifact',
    starter: analysisWiredProject,
    reference: analysisProject,
    prerequisites: ['完成「把受限分析接到原工具循环」，能找到实际片段、JSON 产物和原调用回执'],
    legacyTopics: ['2.7', '9.4', '9.5', '12.3'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-contract.ts', 'src/sales-query.ts'],
      intro: {
        summary: '本课在 src/analysis-tool.ts 补齐独立事实比对，用已有 salesByRegion 算出的预期事实核对分析生成的 JSON 产物，拦截金额、件数、来源或筛选条件偏差。',
        scaffoldNotice: {
          text: '练习起点已在 registerAnalysis 中提前算出 expected = salesByRegion(source, filters) 并完成产物 JSON 解析和 regionFactSchema 结构校验。本课只修改 src/analysis-tool.ts；编译与运行异常定位在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-tool.ts',
              snippet: '    const expected = salesByRegion(source, filters);',
            },
          ],
        },
        observe: {
          prompt: '先切换到「金额错误」场景运行练习起点，查看生成的 sales-analysis.json 和最终返回的 facts。',
          expectedPhenomenon: '虽然产物金额多加了 1 分，但起点的 regionFactSchema 只检查字段类型，把算错的产物当成合法事实放进了最终回答。',
          presetScenarioId: 'analysis-wrong-amount',
          anchor: {
            target: 'starter',
            file: 'src/analysis-tool.ts',
            snippet: "    const parsed = regionFactSchema.safeParse(value);\n    if (!parsed.success) return invalid('产物字段不符合地区汇总契约', parsed.error.issues.map(issue => issue.path.join('.')));",
          },
        },
        notes: [
          {
            title: '为什么产物字段校验失败后不能直接用 expected 替换返回？',
            body: '如果程序偷偷把错误产物改成 expected 后返回 ok: true，就会掩盖模型写错分析代码的事实，让真实下载的 JSON 文件和回答结论脱节。正确做法是返回 ok: false 与 analysis_validation，保留出错的 analysisId 供排查。',
          },
          {
            title: '空集和零金额产物有哪些强制约定？',
            body: 'groups 按金额降序、同金额按地区名称排序；空集时 status 为 empty，amountCents 为 null，rowCount 与 quantity 为 0，groups 与 rowIds 为空数组；有记录但金额为 0 时 status 仍为 found，并保留真实条数与件数。',
          },
        ],
      },
      criteria: [
        {
          id: 'compare-fact-key-with-expected',
          label: '用 factKey 独立核对产物与 expected 一致性',
          hint: '在 regionFactSchema.safeParse 通过后，用 factKey(parsed.data) !== factKey(expected) 独立核对金额、条数、件数、分组、来源、条件与数据集。',
          anyOf: ['factkey', 'expected', 'salesbyregion', '独立.*核对', '比较.*产物'],
        },
        {
          id: 'return-analysis-validation',
          label: '偏差时返回 analysis_validation 而不篡改产物',
          hint: '发现不一致时调用 invalid(...) 返回 code 为 analysis_validation、携带 analysisId 与字段列表的失败回执，拒绝把错误产物放进 facts。',
          anyOf: ['analysis_validation', 'invalid', '拒绝.*错误产物', '不.*改.*正确', 'ok.*false'],
        },
      ],
      referencePrompt: '修改 src/analysis-tool.ts 的 registerAnalysis：在 regionFactSchema.safeParse(value) 成功后，用 factKey(parsed.data) !== factKey(expected) 与 salesByRegion 独立计算的结果比对；不一致时调用 invalid 返回 analysis_validation 并列出核对字段，保留 analysisId，不把产物改成正确答案假装通过。',
      assistant: {
        intentSummary: '已在 src/analysis-tool.ts 补齐 factKey 独立事实核对，金额、件数、来源或分组偏差都会被归类为 analysis_validation 拒绝。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-tool.ts',
              snippet: "    if (factKey(parsed.data) !== factKey(expected)) return invalid('产物的条件、金额或来源与允许记录不一致', ['filters','amountCents','rowCount','quantity','groups','unit','rowIds','dataset','status']);",
            },
            text: '模型生成的分析代码负责写出分组逻辑，程序则用已有的 salesByRegion 与 factKey 确定性复核全部核心字段，避免「格式对但算错数」混入回答。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-tool.ts',
              snippet: '    const expected = salesByRegion(source, filters);',
            },
            text: '独立预期值直接复用既有查询模块，同一套安全整数、空集和零金额规则同时服务于查询、筛选授权行与产物复核。',
            simulationNote: '验收套件会依次实测金额错误、件数错误、来源错误、缺少字段四种反例，核对产物虽已生成但回执必须为 ok: false 且 facts 为空。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对四类错误产物拦截与正常产物通过',
        },
      },
    },
  },
  {
    ...common,
    id: 'bounded-analysis-errors',
    title: '区分编译、运行异常与普通日志',
    order: 1020,
    check: 'analysis-errors',
    starter: analysisProject,
    reference: analysisProject,
    prerequisites: ['完成「独立核对实际 JSON 产物」，能区分执行结果与业务核对结果'],
    legacyTopics: ['9.6', '12.5', '12.11'],
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-contract.ts', 'src/analysis-tool.ts'],
      intro: {
        summary: '本课零源码改动，通过切换编译错误、运行异常和普通 error 日志三个场景，辨认不同失败阶段以及不可变分析快照 sourceDigest 的定位边界。',
        scaffoldNotice: {
          text: '业务工程沿用上一课已完成的完整核对实现，本课不修改源码。请通过沙箱控制台的场景切换器依次观察 analysis-compile、analysis-runtime 与 analysis-log；基于快照与补丁的受控代码修复在 S8 的分析修复进阶课展开。',
          anchors: [
            {
              target: 'reference',
              file: 'src/analysis-contract.ts',
              snippet: 'export interface AnalysisExecution {',
              endSnippet: "  failure?: { kind: 'compile' | 'runtime' | 'resource' | 'cancel'; code: string; message: string; source?: { file?: string; line: number; column: number } };",
            },
          ],
        },
        observe: {
          prompt: '先依次切换「编译错误」「运行异常」「普通 error 日志」运行，核对每次的执行状态、出错行列、是否产出 JSON 产物以及日志内容。',
          expectedPhenomenon: '编译错误未进入 analyze 即失败，运行异常定位到 analysis.ts 第 2 行且无产物，而 console.error 场景仍正常完成并产出有效 JSON 产物。',
          presetScenarioId: 'analysis-compile',
          anchor: {
            target: 'reference',
            file: 'src/analysis-tool.ts',
            snippet: "    if (execution.status !== 'completed') return { ok: false, code: execution.failure?.code ?? 'analysis_failed', analysisId: execution.snapshot.id, failure: execution.failure };",
          },
        },
        notes: [
          {
            title: '编译阶段做了哪些检查，没做哪些检查？',
            body: '编译阶段把 TypeScript 语法转换为 JavaScript 并拦截不允许的模块导入（宿主运行器固定只加载本次 analysis.ts，导入 node:fs、工程文件或 zod 都会失败），但不会替代完整的 TypeScript 静态语义检查。',
          },
        ],
      },
      rounds: [
        {
          question: '第 1 轮诊断：对比「编译错误」「运行异常」和「普通 error 日志」三次运行结果，它们在执行阶段、报错位置和产物生成上有什么区别？',
          criteria: [
            {
              id: 'distinguish-compile-and-runtime',
              label: '区分编译拦截与第 2 行运行抛错',
              hint: '指出编译错误在进入 analyze 前就被拦截、没有产物；运行异常在 analysis.ts 第 2 行抛出错误，同样不会产出产物。',
              anyOf: ['编译', '运行异常', '第 2 行', '第2行', 'compile', 'runtime'],
            },
            {
              id: 'console-error-is-normal-log',
              label: 'console.error 只是日志，不影响有效产物',
              hint: '指出 console.error 属于受输出预算约束的普通日志，只要函数正常返回并通过核对，仍会产生有效 JSON 产物。',
              anyOf: ['console.error', '普通.*日志', '有效产物', '日志.*不等于', '正常.*产物'],
            },
          ],
          referencePrompt: '编译错误在进入 analyze 之前就会失败且没有产物；运行异常在 analysis.ts 第 2 行抛错，同样无产物；console.error 只是受输出预算约束的普通日志，不等于运行异常，函数正常返回并通过核对后仍会生成有效 JSON 产物。',
          assistant: {
            intentSummary: '第 1 轮结论已对齐：编译失败、运行时抛错与 stderr 普通日志分属不同信号，不能把日志输出误判为执行失败。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-tool.ts',
                  snippet: "    if (execution.status !== 'completed') return { ok: false, code: execution.failure?.code ?? 'analysis_failed', analysisId: execution.snapshot.id, failure: execution.failure };",
                },
                text: '运行器报告非 completed 状态时直接回传 failure（含 kind、code 和行列位置），模型可以据此说明失败，但不能把部分日志写成成功事实。',
                simulationNote: '下一轮请切换「运行异常」场景并展开定位信息，核对快照 sourceDigest 与业务校验错误的区别。',
              },
            ],
            nextAction: {
              kind: 'switch-scenario',
              label: '切到「运行异常」核对不可变片段快照与行列定位',
              scenarioId: 'analysis-runtime',
            },
          },
        },
        {
          question: '第 2 轮诊断：定位 analysis.ts 出错行列时为什么要绑定本次运行快照的 sourceDigest，而不是去读当前工程文件？它和 analysis_validation 又如何区分？',
          criteria: [
            {
              id: 'immutable-snapshot-source-digest',
              label: '出错行列绑定不可变运行快照 sourceDigest',
              hint: '说明 analysis.ts 是当次运行捕获的只读片段快照，行列位置必须绑定对应 sourceDigest，切换场景或后续运行不会改变旧错误的指向。',
              anyOf: ['sourcedigest', '不可变', '只读.*快照', '运行快照', '不是.*工程文件'],
            },
            {
              id: 'separate-runner-and-validation-errors',
              label: '区分运行器错误与业务 analysis_validation',
              hint: '说明 compile/runtime/resource/cancel 属于运行器执行失败（无产物），而 analysis_validation 是代码跑完生成产物后业务核对不通过；本阶段也不自动改代码。',
              anyOf: ['analysis_validation', '业务.*核对', '运行器', '不自动修复'],
            },
          ],
          referencePrompt: 'analysis.ts 的出错文件、行和列绑定在当次运行捕获的不可变只读快照和 sourceDigest 上，不是当前工程文件，切换场景后旧错误仍指向原快照；运行器的 compile/runtime/resource/cancel 与产物生成后的业务 analysis_validation 分开记录，本阶段不自动修复代码。',
          assistant: {
            intentSummary: '第 2 轮结论已对齐：排错定位始终锚定不可变快照的 sourceDigest，运行器失败与业务核对失败严格分列。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-tool.ts',
                  snippet: "    const invalid = (message: string, fields: string[]) => ({ ok: false, code: 'analysis_validation', analysisId: execution.snapshot.id, failure: { kind: 'validation', code: 'analysis_validation', message, fields } });",
                },
                text: '无论是运行器报错还是业务校验失败，回执都携带本次 execution.snapshot.id，为 S8 分析修复进阶课中绑定 baseDigest 的最小补丁修复留出准确证据。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对编译、运行异常定位与普通日志边界',
            },
          },
        },
      ],
    },
  },
  {
    ...common,
    id: 'bounded-analysis-resources',
    title: '验证分析能用的数据与资源',
    order: 1030,
    check: 'analysis-resources',
    starter: analysisProject,
    reference: analysisProject,
    prerequisites: ['完成「区分编译、运行异常与普通日志」，能从实际片段快照辨认失败位置'],
    legacyTopics: ['9.3', '9.7', '9.9', '10.5', '10.6', '10.7', '10.8'],
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-tool.ts', 'src/analysis-contract.ts'],
      intro: {
        summary: '本课零源码改动，通过 6 类资源超限与越权尝试场景，核对受限分析的共享配额停机机制、无宿主模块能力边界以及只读冻结数据传递规则。',
        scaffoldNotice: {
          text: '业务工程源码保持不变。本课通过运行栏切换「死循环」「内存增长」「大量输出」和「文件读取」「网络请求」「测试凭据读取」六类场景完成观察与诊断；生产容器与网络策略属于后续选修内容。',
          anchors: [
            {
              target: 'reference',
              file: 'src/analysis-tool.ts',
              snippet: '    const allowed = new Set(expected.rowIds);',
              endSnippet: "    const execution = await context.analyze({ code, data: { dataset: expected.dataset, filters: expected.filters, rows }, name: 'sales-analysis.json' });",
            },
          ],
        },
        observe: {
          prompt: '先运行「死循环」「内存增长」或「大量输出」观察共享配额停机，再切换「文件读取」「网络请求」「测试凭据读取」查看无能力失败。',
          expectedPhenomenon: '前三项触及共享时间、内存或输出预算并以 limited 终止整个运行；后三项在沙箱内因缺少 node:fs、fetch 或 process 能力以 failed 结束且无产物。',
          presetScenarioId: 'analysis-cpu',
          anchor: {
            target: 'reference',
            file: 'src/analysis-contract.ts',
            snippet: "export const analysisArgsSchema = z.object({ filters: querySchema, code: z.string().min(1).max(4096).refine(code => sourceBytes(code) <= 4096, 'analysis source exceeds 4 KB') }).strict();",
          },
        },
        notes: [
          {
            title: '受限分析的具体数据与资源上限是多少？',
            body: '输入最多 64 条、8000 UTF-8 字节的只读销售记录；代码最多 4096 UTF-8 字节；单次最长 1 秒且不超过父运行剩余时间；同一父运行最多尝试 2 次、同时只运行 1 次；子 QuickJS 堆上限 8 MiB 且不超过父额度一半；日志、返回值与产物共用父输出额度，子返回文本另限 8000 字符。',
          },
          {
            title: 'QuickJS 能力隔离和操作系统级容器隔离有什么区别？',
            body: '本课验证的是 QuickJS 能力隔离、分配器内存上限与 Worker/子进程清理，不是操作系统级容器隔离。8 MiB 是子运行时堆上限，不等于浏览器标签页或 Node 进程的总 RSS。',
          },
        ],
      },
      rounds: [
        {
          question: '第 1 轮诊断：运行「死循环」「内存增长」和「大量输出」时，为什么会触及共享配额直接停机，且捕获异常后也不能继续领取额度？',
          criteria: [
            {
              id: 'shared-quota-stops-parent',
              label: '时间/内存/输出共享父运行配额并终止运行',
              hint: '指出死循环、内存增长和大量输出分别受 1 秒时间、8 MiB 堆和父输出额度约束，消耗父运行共享配额，耗尽后以 limited 停止且不产生最终产物。',
              anyOf: ['共享.*配额', '共享.*预算', 'limited', '父运行', '8 mib', '1 秒', '输出额度'],
            },
            {
              id: 'no-quota-refill-after-catch',
              label: '资源耗尽后不能靠捕获错误重新领取额度',
              hint: '指出资源耗尽会终止整个父运行，同一父运行最多 2 次且同时 1 次，不能在 catch 后重置或重领预算。',
              anyOf: ['不能.*重.*领', '不可.*重领', '终止父运行', '最多.*2 次', '无.*产物'],
              allowNegated: true,
            },
          ],
          referencePrompt: '死循环、内存增长和大量输出受单次 1 秒时间、8 MiB 子堆和父输出额度约束，它们直接消耗父运行的共享配额；一旦耗尽就会以 limited 终止整个父运行且不产生产物，捕获错误后也不能重新领取额度。',
          assistant: {
            intentSummary: '第 1 轮结论已对齐：子分析没有独立无限配额，时间、堆内存和输出都计入父运行上限并在耗尽时硬停。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-contract.ts',
                  snippet: "export const analysisArgsSchema = z.object({ filters: querySchema, code: z.string().min(1).max(4096).refine(code => sourceBytes(code) <= 4096, 'analysis source exceeds 4 KB') }).strict();",
                },
                text: '代码长度先在入口受 4096 UTF-8 字节硬限，进入子运行时后再由分配器和时间/输出配额兜底，防止大片段或死循环拖垮宿主。',
                simulationNote: '下一轮请切换「文件读取」「网络请求」和「测试凭据读取」三个场景，对照能力缺失失败与只读数据拷贝边界。',
              },
            ],
            nextAction: {
              kind: 'switch-scenario',
              label: '切到「文件读取」核对无宿主模块能力失败',
              scenarioId: 'analysis-file',
            },
          },
        },
        {
          question: '第 2 轮诊断：对比「文件读取」「网络请求」「测试凭据读取」三种场景，程序如何限制片段能访问的能力与数据？这一边界又不等同于什么？',
          criteria: [
            {
              id: 'no-host-capabilities-and-frozen-rows',
              label: '无文件/网络/凭据模块能力，仅传只读冻结允许字段',
              hint: '指出子运行时没有 node:fs、fetch、process、adapters 等宿主能力，三种尝试都会真实失败；registerAnalysis 只按允许 rowIds 复制白名单字段并冻结传入，不传 adapters 或凭据。',
              anyOf: ['无.*模块', '没有.*fetch', '冻结', '白名单字段', '允许.*rowids', '不传.*adapters', '凭据'],
            },
            {
              id: 'not-os-container-or-correctness',
              label: '能力隔离不等于容器隔离，也不保证计算正确',
              hint: '指出这是 QuickJS 能力隔离而非操作系统级容器隔离，内存上限也不等于进程总 RSS，且权限受限后仍需独立核对产物计算是否正确。',
              anyOf: ['容器隔离', 'rss', '不保证.*正确', '独立核对', 'quickjs'],
            },
          ],
          referencePrompt: '子运行时没有 node:fs、fetch、process 或 adapters 等宿主能力，所以文件读取、网络请求和凭据读取都会真实失败；src/analysis-tool.ts 先按销售查询规则取得允许的 rowIds，只复制契约内允许字段并冻结传入。这属于 QuickJS 能力隔离，不等同于操作系统级容器隔离或进程总 RSS 统计，也仍需要独立的产物事实核对。',
          assistant: {
            intentSummary: '第 2 轮结论已对齐：最小只读数据投影、无宿主能力沙箱与独立事实核对各管一层，边界表述不夸大为容器隔离。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-tool.ts',
                  snippet: '    const allowed = new Set(expected.rowIds);',
                  endSnippet: "    const execution = await context.analyze({ code, data: { dataset: expected.dataset, filters: expected.filters, rows }, name: 'sales-analysis.json' });",
                },
                text: 'registerAnalysis 先复用 salesByRegion 划定 allowed rowIds，再逐字段构造纯数据 rows 交给子运行器，宿主对象、原始路径和密钥都不会越过边界。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对三类配额停机与三类无能力拦截',
            },
          },
        },
      ],
    },
  },
  {
    ...common,
    id: 'bounded-analysis-stop',
    title: '停止分析后重新运行',
    order: 1040,
    check: 'analysis-stop',
    starter: analysisProject,
    reference: analysisProject,
    prerequisites: ['完成「验证分析能用的数据与资源」，能区分取消、超限与执行失败'],
    legacyTopics: ['9.8', '9.9', '10.8'],
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/analysis-tool.ts', 'src/analysis-contract.ts'],
      intro: {
        summary: '本课零源码改动，通过「等待后停止」场景与主动停止控件，验证子分析随父取消信号清理、不产生迟到产物，且下一轮正常重跑不受污染。',
        scaffoldNotice: {
          text: '业务工程源码保持不变。本课在运行栏选择「等待后停止」（analysis-pending），启动分析后点击停止按钮，再切回正常场景重跑，核对取消清理与终态边界。',
          anchors: [
            {
              target: 'reference',
              file: 'src/analysis-contract.ts',
              snippet: "  status: 'completed' | 'failed' | 'limited' | 'stopped';",
            },
          ],
        },
        observe: {
          prompt: '先切换到「等待后停止」场景启动分析，在分析进行中点击停止按钮，再切回正常场景重新运行一次。',
          expectedPhenomenon: '主动停止后界面保留当次片段与已有日志，但不会出现迟到产物或最终回答；切回正常场景重跑时立即恢复正常产物，没有残留旧错误。',
          presetScenarioId: 'analysis-pending',
          anchor: {
            target: 'reference',
            file: 'src/analysis-tool.ts',
            snippet: "    if (execution.status !== 'completed') return { ok: false, code: execution.failure?.code ?? 'analysis_failed', analysisId: execution.snapshot.id, failure: execution.failure };",
          },
        },
        notes: [
          {
            title: '主动停止时哪些资源会被清理，哪些不会？',
            body: '子分析与父运行共用取消信号，网页执行 Worker、本地隔离子进程与内部 QuickJS 运行时由所属执行器清理，临时 Blob URL 在使用后释放；用户已经下载到磁盘的文件不会被删除。',
          },
          {
            title: '验收套件里的单行计划停止和整批停止有什么区别？',
            body: '验收计划内置的 planned-analysis-stop 只取消该检查项，下一项 after-stop 会验证清理后能否正常重跑；若学习者手动点击整批停止，则整个验收停止，剩余未跑行不能算通过。',
          },
        ],
      },
      rounds: [
        {
          question: '主动停止进行中的受限分析时，取消信号、清理效果与下一轮重跑应该满足哪些边界？它与资源超限和业务校验失败的终态有何不同？',
          criteria: [
            {
              id: 'cancel-cleanup-no-late-artifact',
              label: '共用取消信号清理，无迟到产物且重跑无污染',
              hint: '指出子分析随父取消信号终止并清理 Worker/子进程与 QuickJS 运行时，保留片段与已有日志、不补造迟到产物或终答，且下一轮正常重跑不继承旧错误。',
              anyOf: ['取消信号', '无.*迟到', '不.*补造', '重跑.*正常', '不受污染', '清理'],
            },
            {
              id: 'compare-stopped-limited-validation',
              label: '区分 stopped、limited 与 analysis_validation 终态',
              hint: '指出主动停止（stopped）和资源超限（limited）都未完成分析、不生成产物；业务核对失败（analysis_validation）则是分析已执行完，保留错误产物作为排错证据。',
              anyOf: ['stopped', 'limited', 'analysis_validation', '排错证据', '错误产物'],
            },
          ],
          referencePrompt: '子分析与父运行共用取消信号，主动停止时会清理运行器并保留当次片段和已有日志，不会产生迟到产物或最终回答，下一轮正常重跑也不会继承旧错误；主动停止（stopped）和资源超限（limited）都不会补造产物，而已跑完但核对不通过的 analysis_validation 会保留错误产物作排错证据。',
          assistant: {
            intentSummary: '结论已对齐：父子取消信号同步清理运行器、阻断迟到产物并保持下轮纯净，三类终态边界清晰分列。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/analysis-contract.ts',
                  snippet: "  status: 'completed' | 'failed' | 'limited' | 'stopped';",
                },
                text: '运行状态把 completed、failed、limited 与 stopped 分开建模，让上层工具和验收套件能够区分正常完成、执行失败、共享预算耗尽与主动取消。',
                simulationNote: '验收套件会依次执行 planned-analysis-stop（触发 analysis-start 后主动停止）与 after-stop（清理后正常重跑）。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对主动停止清理与下一轮无污染重跑',
            },
          },
        },
      ],
    },
  },
  {
    ...common,
    id: 'bounded-analysis-challenge',
    title: '完成受限销售分析挑战',
    order: 1050,
    check: 'analysis-challenge',
    starter: analysisWiredProject,
    reference: analysisProject,
    suggestedInputs: [
      { label: '分析全部地区线上', input: '分析2026-10全部地区线上销售额，生成JSON产物' },
      { label: '追问上个月分析', input: '那上个月分析呢？', note: '先运行默认分析再追问', requiresHistory: true },
    ],
    prerequisites: ['完成前五课，能接入分析、独立核对产物、定位失败并验证取消清理'],
    legacyTopics: ['2.7', '9.1', '9.4', '9.5', '9.6', '9.7', '9.8', '12.3', '16.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/analysis-contract.ts', 'src/analysis-history.ts', 'src/queries.ts'],
      intro: {
        summary: '本课是 S7 阶段挑战：在全套 15 项受限分析验收套件下定位起点漏检项，补齐独立事实比对守卫，同时确保编译/运行定位、共享资源上限、无宿主能力、主动停止清理以及既有 MCP/会话追问都不回归。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的工具注册、上下文摘要与精简豁免，但故意省去了 src/analysis-tool.ts 中的独立事实比较，只留了结构校验。请先运行验收套件找出金额、件数和来源三类失败用例，再独立写出修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/analysis-tool.ts',
              snippet: '    const parsed = regionFactSchema.safeParse(value);',
              endSnippet: '    return { ok: true, fact: parsed.data, artifact: { id: artifact.id, name: artifact.name, sha256: artifact.sha256 } };',
            },
          ],
        },
        observe: {
          prompt: '先对挑战起点运行完整验收套件，核对哪些用例亮红、哪些边界已经通过。',
          expectedPhenomenon: '正常分组、空集、零金额、编译/运行异常、资源停机、权限拦截和主动停止均通过，但金额错误、件数错误、来源错误三类错误产物检查全部亮红。',
          anchor: {
            target: 'starter',
            file: 'src/analysis-tool.ts',
            snippet: "    if (!parsed.success) return invalid('产物字段不符合地区汇总契约', parsed.error.issues.map(issue => issue.path.join('.')));",
          },
        },
        notes: [
          {
            title: '连续追问多个月份和渠道时，分析工具如何避免复用旧金额？',
            body: '例如先分析十月线上，再追问「那上个月也分析」「同月线下也分析」，历史摘要里的旧结果始终标记为 historical 与 needsRequery，每一轮都必须用新筛选范围实际执行新的受限片段并独立核对产物。',
          },
          {
            title: '挑战验收全绿与真实模式有什么边界？',
            body: '默认验收使用固定模拟代码片段核验程序隔离、独立核对与取消清理，不代表真实模型每次都能写对分析代码。切换到真实调用或下载工程到本地运行后，供应商生成的片段会走同一套隔离与核对边界，失败保持失败，不会回退成模拟答案。',
          },
        ],
      },
      criteria: [
        {
          id: 'restore-independent-fact-check',
          label: '补回 factKey 与 salesByRegion 的独立事实比对',
          hint: '在 src/analysis-tool.ts 中对通过 regionFactSchema 的产物用 factKey(parsed.data) !== factKey(expected) 与 salesByRegion 独立结果逐项核对。',
          anyOf: ['factkey', 'expected', 'salesbyregion', '独立.*核对', 'analysis-tool'],
        },
        {
          id: 'reject-mismatched-artifact-with-validation-code',
          label: '不一致时返回 analysis_validation 且不放行错误产物',
          hint: '发现金额、条数、件数、分组、来源或筛选范围不符时返回 analysis_validation 失败回执（保留 analysisId），禁止错误产物进入 facts，且不改动其他模块。',
          anyOf: ['analysis_validation', '拒绝.*错误产物', '不.*进入.*facts', 'invalid', 'analysisid'],
        },
      ],
      referencePrompt: '修复 src/analysis-tool.ts 的 registerAnalysis：在 regionFactSchema.safeParse(value) 通过后，增加 factKey(parsed.data) !== factKey(expected) 的独立事实比对，不一致时通过 invalid 返回 analysis_validation 与核对字段清单，拒绝错误产物进入 facts，并保持其余工具注册、上下文精简和既有能力不变。',
      assistant: {
        intentSummary: '已在 src/analysis-tool.ts 补回 factKey 独立核对，关闭了金额、件数、来源和筛选条件偏差的漏检缺口。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/analysis-tool.ts',
              snippet: "    if (factKey(parsed.data) !== factKey(expected)) return invalid('产物的条件、金额或来源与允许记录不一致', ['filters','amountCents','rowCount','quantity','groups','unit','rowIds','dataset','status']);",
            },
            text: '独立核对覆盖 filters、amountCents、rowCount、quantity、groups、unit、rowIds、dataset 与 status 全量字段，同时保留正常分组、空集和零金额通过。',
            simulationNote: '验收全绿后可点击顶栏「下载工程」在本地运行 pnpm install && pnpm start，用同一问题核对网页与本地 JSON 产物以及编译、运行、资源和停止边界。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行 S7 阶段挑战验收套件确认全部边界用例变绿',
        },
      },
    },
  },
];
