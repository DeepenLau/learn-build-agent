import type { ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { salesToolProject } from './sales-tools';
import {
  decisionProject,
  batchToolProject,
  boundedAgentProject,
  resilientAgentProject,
  loopChallengeStarter,
} from './agent-loop';

// Adding supplied files must leave the preceding entry runnable.
const decisionStarter: ProjectSource = {
  ...salesToolProject,
  version: 'agent-decision-start-v1',
  files: { ...salesToolProject.files, 'src/decision.ts': decisionProject.files['src/decision.ts'] },
};
const loopStarter: ProjectSource = {
  ...batchToolProject,
  version: 'agent-loop-start-v1',
  files: {
    ...batchToolProject.files,
    'src/agent.ts': boundedAgentProject.files['src/agent.ts'],
    'src/limits.ts': boundedAgentProject.files['src/limits.ts'],
  },
};

const eastFact = { status: 'found', amountCents: 180000, rowIds: ['s5', 's6'], filters: { month: '2026-10', region: '华东' }, dataset: 'course-sales-v1', unit: '分' };
const southFact = { status: 'found', amountCents: 120000, rowIds: ['s7', 's8'], filters: { month: '2026-10', region: '华南' }, dataset: 'course-sales-v1', unit: '分' };
const singleAnswer = { answer: '已按工具记录核对销售额，金额单位为分。', facts: [eastFact], errors: [] };
const batchAnswer = { ...singleAnswer, facts: [eastFact, southFact] };
const common = { stage: 'S2', version: '2', checksVersion: '1', status: 'published' as const, streaming: true };

export const loopLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'decide-agent-step',
    title: '分清工具请求与最终回答',
    order: 250,
    prerequisites: ['完成「把查询结果交回模型」，能在完整 output 中找到调用和回执'],
    legacyTopics: ['1.4', '1.6', '13.2'],
    check: 'loop-decision',
    starter: decisionStarter,
    reference: decisionProject,
    input: '2026-10 华东销售额是多少？',
    suggestedInputs: [
      { label: '介绍当前能力（直答）', input: '介绍当前能力', note: '验证不调工具的直答分支' },
    ],
    sampleOutput: singleAnswer,
    sampleResult: singleAnswer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/decision.ts', 'src/grounded-answer.ts', 'src/prompt.ts'],
      intro: {
        summary: '本课在入口接入 decide(response)，把模型响应明确分成「继续执行工具」「进入终答校验」和「响应无效」三条路径，让不需要查数的直答问题能正常结束。',
        scaffoldNotice: {
          text: '练习起点已提供 src/decision.ts 中的 decide 函数，src/contracts.ts 与 src/prompt.ts 也已满足本课需求。本课只修改 src/main.ts；单轮批量处理多个工具和完整多轮循环在随后两课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/decision.ts',
              snippet: 'export function decide(response: ModelResponse) {',
              endSnippet: "  return { kind: 'answer' as const, text: response.output_text };\n}",
            },
          ],
        },
        observe: {
          prompt: '先用默认销售问题运行起点，再点下方「介绍当前能力（直答）」填入并运行一次，观察无工具调用时的报错信息。',
          expectedPhenomenon: '起点只接受工具查询或 S1 摘要 JSON，输入「介绍当前能力」会触发 missing_tool 失败。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: "try { parseAnswer(input); } catch { throw new Error('missing_tool：销售问题未得到查询请求'); }",
          },
        },
        notes: [
          {
            title: '为什么模型输出带过程文字时仍要优先看 function_call？',
            body: '模型经常同时输出「准备读取销售记录」这类过程文字和 function_call。decide 先扫描完整 output 中的 function_call 并检查同批 call_id 是否重复；只有没有调用且 output_text 非空时才进入终答校验，空白或纯 reasoning 响应直接报 invalid_response。',
          },
          {
            title: '「介绍当前能力」在模拟环境中的边界是什么？',
            body: '它是课程模拟器预设的直答输入，用来核对单次请求、零工具执行和空 facts/errors 分支；真实模型对各类开放问题的决策表现需在真实调用中观察。',
          },
        ],
      },
      criteria: [
        {
          id: 'use-decide-first-turn',
          label: '首轮响应改用 decide 分流',
          hint: '在 src/main.ts 导入 decide，用 decision.kind 判断工具分支或终答分支；终答分支对非 S1 摘要输入调用 parseGroundedAnswer(decision.text, [])，工具分支取 decision.calls。',
          anyOf: ['decide', 'decision.kind', 'parsegroundedanswer.*decision', '终答分支'],
        },
        {
          id: 'use-decide-final-turn',
          label: '终答轮也经 decide 检查二次调用',
          hint: '第二次模型响应同样交给 decide(final) 判断，若仍返回 tools 则保留 call_limit 报错。',
          anyOf: ['decide.*final', '第二次.*decide', 'call_limit', '终答.*工具'],
        },
      ],
      referencePrompt: '修改 src/main.ts：导入 ./decision 的 decide，把首轮手写的 calls 筛选和 missing_tool 分支改为 const decision = decide(response)；当 decision.kind === "answer" 时，若输入不是 S1 摘要 JSON 则返回 parseGroundedAnswer(decision.text, [])，否则沿用 parseAnswer；工具分支直接使用 decision.calls；第二次模型响应也用 decide(final).kind === "tools" 拦截 call_limit。',
      assistant: {
        intentSummary: '已在 src/main.ts 接入 decide 分流，打通工具请求、直答终答与无效响应三条路径。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const decision = decide(response);',
              endSnippet: 'const calls = decision.calls;',
            },
            text: '首轮交由 decide 统一解析 callSchema 并检测同批重复 call_id；无调用的普通提问进入 parseGroundedAnswer(decision.text, [])，确保直答不能虚构 facts 或 errors。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "if (decide(final).kind === 'tools') throw new Error('call_limit：终答阶段再次请求工具');",
            },
            text: '第二次响应同样经过 decide 校验，阻止空白响应或继续请求工具绕过终答约束。',
            simulationNote: '可以点「介绍当前能力（直答）」填入并运行，观察 1 次模型请求、0 次工具调用的直答结果，再运行验收套件核对 loop-empty 与 loop-duplicate-id 拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对直答分流、空响应与重复 call_id 拦截',
        },
      },
    },
  },
  {
    ...common,
    id: 'complete-tool-batch',
    title: '处理同一轮的全部工具调用',
    order: 260,
    prerequisites: ['完成「分清工具请求与最终回答」，能把一个工具结果按原 call_id 回传'],
    legacyTopics: ['1.6', '2.9', '2.10', '4.9', '4.10', '13.1', '13.2'],
    check: 'loop-batch',
    starter: decisionProject,
    reference: batchToolProject,
    input: '2026-10 华东销售额是多少？',
    suggestedInputs: [
      { label: '同批查华东和华南', input: '2026-10 华东和华南销售额', note: '观察同一轮两条 query_sales 调用' },
      { label: '同批查三个地区', input: '2026-10 华东、华南和华北销售额' },
    ],
    sampleOutput: singleAnswer,
    sampleResult: singleAnswer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/decision.ts', 'src/tools.ts', 'src/grounded-answer.ts'],
      intro: {
        summary: '本课移除入口中「只能执行一次工具调用」的限制，按顺序执行同一轮模型提出的全部工具调用，并把每一份回执按原 call_id 完整传回终答校验。',
        scaffoldNotice: {
          text: 'src/decision.ts 已能返回完整的 calls 数组，src/tools.ts 的 dispatch 与 src/grounded-answer.ts 的 parseGroundedAnswer 也已支持多份回执。本课只修改 src/main.ts；跨多轮分批查询的有限循环在下一课加入。',
          anchors: [
            {
              target: 'starter',
              file: 'src/main.ts',
              snippet: "if (calls.length !== 1) throw new Error('call_limit：本课只执行一次工具调用');",
            },
          ],
        },
        observe: {
          prompt: '先运行默认单地区查询，再点下方「同批查华东和华南」填入并运行起点，观察模型提出了几条调用以及入口在哪里停止。',
          expectedPhenomenon: '第一轮模型返回了华东与华南两条不同 call_id 的 query_sales 调用，但起点在 calls.length !== 1 处抛出 call_limit 停止。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'const call = calls[0];',
            endSnippet: 'const receipt = await dispatch(call, adapters);',
          },
        },
        notes: [
          {
            title: '同一批里有一项工具失败，其余项还要继续执行吗？',
            body: '要继续。本课按顺序遍历 calls 并逐个 await dispatch，把成功、合法空集与失败都分别记录为独立 receipt，避免一次异常抹掉其他地区已经查到的事实；并发控制会在进阶课「给独立查询设置并发上限」展开。',
          },
        ],
      },
      criteria: [
        {
          id: 'loop-dispatch-batch',
          label: '遍历 calls 逐个 dispatch 收集 receipts',
          hint: '移除 calls.length !== 1 限制，用 receipts 数组顺序执行 for (const call of calls) await dispatch(call, adapters)。',
          anyOf: ['receipts', '遍历.*calls', 'for.*call.*calls', '全部.*调用', '批量.*dispatch'],
        },
        {
          id: 'map-outputs-and-ground',
          label: '为每份回执生成 function_call_output 并核对终答',
          hint: '在 history 中展开 receipts.map 生成对应的 function_call_output（保留各自 callId 与 result），最后把整个 receipts 传给 parseGroundedAnswer。',
          anyOf: ['function_call_output', 'receipts.map', 'parsegroundedanswer.*receipts', '每份.*回执'],
        },
      ],
      referencePrompt: '修改 src/main.ts：移除 calls.length !== 1 的单次限制，创建 receipts 数组并遍历 decision.calls 逐个 await dispatch(call, adapters)；构建 history 时保留原 user 问题和完整 response.output，用 receipts.map 为每份回执生成对应的 function_call_output，最后把完整 receipts 传给 parseGroundedAnswer(final.output_text, receipts)。',
      assistant: {
        intentSummary: '已在 src/main.ts 接通同批多工具顺序执行、逐条回执回传与整批事实核对。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const receipts = [];',
              endSnippet: 'for (const call of calls) receipts.push(await dispatch(call, adapters));',
            },
            text: '同一轮的所有调用统一经 dispatch 校验并顺序执行，每条调用无论成功或失败都会生成独立回执。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "...receipts.map(receipt => ({ type: 'function_call_output', call_id: receipt.callId, output: JSON.stringify(receipt.result) })),",
              endSnippet: 'return parseGroundedAnswer(final.output_text, receipts);',
            },
            text: '每份回执用自己的 callId 绑定到原调用，再把全部 receipts 交给 parseGroundedAnswer 核对；即使模型按倒序提出华南、华东，也能精确配对。',
            simulationNote: '可以用「2026-10 华东和华南销售额」在正常和倒序同批场景下观察两次实际工具执行（s5/s6 与 s7/s8），再跑验收套件核对全量配对。',
          },
        ],
        nextAction: {
          kind: 'run-sandbox',
          label: '用「2026-10 华东和华南销售额」验证同批双地区查询',
          input: '2026-10 华东和华南销售额',
        },
      },
    },
  },
  {
    ...common,
    id: 'bounded-agent-loop',
    title: '把工具问答接成有限循环',
    order: 270,
    prerequisites: ['完成「处理同一轮的全部工具调用」，能核对一整批原调用与回执'],
    legacyTopics: ['1.7', '1.8', '4.11', '14.9'],
    check: 'loop-bounds',
    starter: loopStarter,
    reference: boundedAgentProject,
    input: '2026-10 华东和华南销售额分别是多少？',
    sampleOutput: batchAnswer,
    sampleResult: batchAnswer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/agent.ts', 'src/limits.ts', 'src/decision.ts'],
      intro: {
        summary: '本课把入口从固定的两次模型请求切到有限 Agent 循环 runAgent，让模型可以按需分批查询并在触达请求数、工具尝试数或总步骤上限前停止。',
        scaffoldNotice: {
          text: '练习起点已提供 src/agent.ts（含 history、receipts、跨批 call_id 查重 seen 与前置计数 reserve）以及 src/limits.ts（上限为 3 次模型请求、4 次工具尝试、7 个步骤）。本课只修改 src/main.ts；跨运行会话上下文在 S3 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/agent.ts',
              snippet: "function reserve(kind: 'modelRequests' | 'toolCalls') {",
              endSnippet: '    used[kind]++; used.steps++;\n  }',
            },
            {
              target: 'starter',
              file: 'src/limits.ts',
              snippet: 'export const limits = { modelRequests: 3, toolCalls: 4, steps: 7 };',
            },
          ],
        },
        observe: {
          prompt: '先在「分批查询（loop-sequential）」场景下运行练习起点，观察模型在第二轮继续请求另一个地区时入口发生了什么。',
          expectedPhenomenon: '起点只支持固定两轮请求，模型先查完华东后再查华南时会在终答检查处抛出 call_limit 失败。',
          presetScenarioId: 'loop-sequential',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: "if (decide(final).kind === 'tools') throw new Error('call_limit：终答阶段再次请求工具');",
          },
        },
        notes: [
          {
            title: 'limits 计数、seen 查重与宿主运行预算各自管什么？',
            body: 'reserve 在每次模型请求或工具尝试前检查并递增计数（同一批 2 个工具只算 1 次模型请求，但算 2 次工具尝试，非法参数进入 dispatch 也计 1 次尝试）；seen 在每次 runAgent 内新建，只拒绝同一运行内重复的 call_id，不拦截同名工具查询不同地区；执行器另行强制总时间与资源上限，不能靠调大 limits 绕过。',
          },
        ],
      },
      criteria: [
        {
          id: 'import-and-call-run-agent',
          label: '入口改由 runAgent 驱动循环',
          hint: '在 src/main.ts 导入 runAgent，注册工具后直接 return runAgent(input, adapters, instructions)。',
          anyOf: ['runagent', 'agent.ts', '接入.*循环', '有限循环'],
        },
        {
          id: 'keep-register-and-remove-fixed',
          label: '保留单次注册并移除旧固定两轮逻辑',
          hint: '保留 registerSales(adapters) 与从 ./prompt 导入 instructions，移除入口中旧的两次固定请求与 dispatch 逻辑，避免保留两套路径。',
          anyOf: ['registersales', '移除.*两次', '移除.*旧', 'instructions', '单套.*路径', '简化.*main'],
        },
      ],
      referencePrompt: '修改 src/main.ts：导入 ./agent 的 runAgent，保留 ./prompt 的 instructions 和 registerSales(adapters)，移除入口中旧的两次固定请求、dispatch 和终答代码，直接 return runAgent(input, adapters, instructions)。',
      assistant: {
        intentSummary: '已将 src/main.ts 收敛为单次注册后交由 runAgent 驱动的有限循环入口。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'registerSales(adapters);',
              endSnippet: 'return runAgent(input, adapters, instructions);',
            },
            text: '入口只负责注册工具和把当前指令交给 runAgent，不再维护另一套固定两轮请求逻辑。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/agent.ts',
              snippet: "if (decision.calls.some(call => seen.has(call.call_id))) throw new Error('call_id_conflict：本次历史已使用这个调用标识，拒绝猜测回执归属');",
            },
            text: '跨批复用旧 call_id 会在派发工具前直接报 call_id_conflict，每次独立运行重新建立 seen 与计数。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/limits.ts',
              snippet: 'export const limits = { modelRequests: 3, toolCalls: 4, steps: 7 };',
            },
            text: '模型请求、工具尝试与总步骤三项上限均在派发前检查，永不终答或单轮过多工具调用会在超限前停机。',
            simulationNote: '可对比正常同批（2 次请求）、倒序同批（2 次请求）与分批查询（3 次请求），三者得到同一组来源事实；再运行验收套件核对 request_limit、tool_limit 与 call_id_conflict。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对分批查询与三项次数上限',
        },
      },
    },
  },
  {
    ...common,
    id: 'keep-partial-facts',
    title: '保留已经取得的查询事实',
    order: 280,
    prerequisites: ['完成「把工具问答接成有限循环」，能按调用标识核对成功与失败回执'],
    legacyTopics: ['2.10', '4.9', '4.10', '4.14', '13.1', '13.2'],
    check: 'loop-partial',
    starter: boundedAgentProject,
    reference: resilientAgentProject,
    input: '2026-10 华东和华南销售额分别是多少？查不到的地区请单独说明。',
    sampleOutput: batchAnswer,
    sampleResult: batchAnswer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tools.ts', 'src/agent.ts', 'src/grounded-answer.ts'],
      intro: {
        summary: '本课在 src/query-sales.ts 中加入按地区触发的课程故障条件 failRegion，让双地区查询在单地区读取失败时仍能保留另一地区的真实事实，并将失败记录到原 callId 对应的 errors 中。',
        scaffoldNotice: {
          text: 'src/tools.ts 的 dispatch 已能把查询抛出的异常转成 { ok: false, code: "data_unavailable" } 回执，src/agent.ts 与 src/grounded-answer.ts 也已支持同时保留 facts 与 errors。本课只修改 src/query-sales.ts，不需要改 main、prompt 或 contracts。',
          anchors: [
            {
              target: 'starter',
              file: 'src/tools.ts',
              snippet: '  } catch {',
              endSnippet: "    return { callId, result: { ok: false, code: 'data_unavailable' } };\n  }",
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点并执行验收套件，观察三项「华南故障保留华东事实」检查为何变红。',
          expectedPhenomenon: '起点 datasetSchema 开启了 strict() 且未声明 failRegion，验收套件注入 { ...data, failRegion: "华南" } 时整批数据都被当作格式错误拒绝，连华东的正常事实也一并丢失。',
          anchor: {
            target: 'starter',
            file: 'src/query-sales.ts',
            snippet: 'const datasetSchema = z.object({ dataset: z.string().min(1), rows: z.array(rowSchema), readError: z.boolean().optional() }).strict();',
          },
        },
        notes: [
          {
            title: '为什么 errors 非空时「运行完成」不等于任务全部成功？',
            body: '程序正常跑完流程并返回了结构化结果，但 errors 非空说明有一部分范围未能取得事实。程序不能把失败地区补成 0 分，也不能伪装成合法空集（empty）；两月比较在缺少一期事实时也不能计算差额或增幅。',
          },
        ],
      },
      criteria: [
        {
          id: 'add-fail-region-schema',
          label: '在 datasetSchema 增加可选 failRegion',
          hint: '在 src/query-sales.ts 的 datasetSchema 中添加 failRegion: z.enum(regions).optional()，允许注入按地区触发的课程故障字段。',
          anyOf: ['failregion', 'z.enum.*regions', 'datasetschema'],
        },
        {
          id: 'trigger-fail-region-only-on-match',
          label: '仅当查询地区匹配 failRegion 时报错',
          hint: '在 querySales 的读取失败判断中增加 decoded.data.failRegion && decoded.data.failRegion === query.region，使其他地区查询继续返回真实事实，保留原有数据校验与求和逻辑。',
          anyOf: ['query.region', '匹配.*地区', '指定地区.*失败', '保留.*其他.*事实', 'data_unavailable'],
        },
      ],
      referencePrompt: '修改 src/query-sales.ts：在 datasetSchema 中新增可选字段 failRegion: z.enum(regions).optional()，并在 querySales 的读取失败判断中加上 decoded.data.failRegion && decoded.data.failRegion === query.region 时抛出 data_unavailable，保留原有数据校验、筛选、求和与来源计算。',
      assistant: {
        intentSummary: '已在 src/query-sales.ts 补齐按地区触发的 failRegion 故障判断，避免局部读取失败连带阻断其他地区事实。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/query-sales.ts',
              snippet: 'const datasetSchema = z.object({ dataset: z.string().min(1), rows: z.array(rowSchema), readError: z.boolean().optional(), failRegion: z.enum(regions).optional() }).strict();',
            },
            text: 'failRegion 复用 regions 枚举约束，让宿主可以注入单地区故障，同时继续拒绝未知字段。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/query-sales.ts',
              snippet: "if (!decoded.success || decoded.data.readError || decoded.data.failRegion && decoded.data.failRegion === query.region) throw new Error('data_unavailable');",
            },
            text: '只有当本次 query.region 命中 failRegion 时才抛 data_unavailable，经 dispatch 转为绑定原 callId 的失败回执；另一地区仍正常返回 facts。',
            simulationNote: 'failRegion 是课程故障开关，未连接外部数据库。运行验收套件后，请展开 partial-normal、partial-loop-reversed 与 partial-loop-sequential 三条检查行的执行轨迹，核对华东 7100 分（east-new）留在 facts、华南报错留在 errors。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件并展开局部故障检查行的执行轨迹',
        },
      },
    },
  },
  {
    ...common,
    id: 'loop-budget-challenge',
    title: '修复多发一次的循环并核对中断',
    order: 290,
    prerequisites: ['完成「保留已经取得的查询事实」，能读出实际请求次数与最后一次成功工具结果'],
    legacyTopics: ['1.8', '1.9', '1.10', '1.12', '4.5', '4.11', '4.14', '13.1', '13.2', '14.9'],
    check: 'loop-challenge',
    starter: loopChallengeStarter,
    reference: resilientAgentProject,
    input: '2026-10 华东销售额是多少？',
    sampleOutput: singleAnswer,
    sampleResult: singleAnswer,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/limits.ts', 'src/main.ts', 'src/query-sales.ts'],
      intro: {
        summary: '本课是循环预算阶段挑战：起点在正常单次查询下表现正常，但在模型持续请求工具时会多派发一次调用。请通过故障轨迹定位越界缺陷并修复，同时核对主动停止与总超时下的证据保留行为。',
        scaffoldNotice: {
          text: '挑战起点的 src/limits.ts（3 次模型请求、4 次工具尝试、7 个步骤）、工具分发、局部故障保留以及执行器主动停止和 5 秒总超时机制均已完整保留，缺陷位于循环预算判定中。请先用故障场景或验收套件复现问题，再独立撰写修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/agent.ts',
              snippet: "function reserve(kind: 'modelRequests' | 'toolCalls') {",
              endSnippet: '    used[kind]++; used.steps++;\n  }',
            },
          ],
        },
        observe: {
          prompt: '先在「永不终答（loop-no-final）」场景下运行练习起点，数一数实际发起了几次 model-request，再对照 src/limits.ts 的上限 3。',
          expectedPhenomenon: '起点在达到 3 次模型请求后又多发了第 4 次请求（工具上限场景也会多派发第 5 次工具），验收套件的 request-limit 与 tool-limit 变红。',
          presetScenarioId: 'loop-no-final',
          anchor: {
            target: 'starter',
            file: 'src/agent.ts',
            snippet: "if (used[kind] > limits[kind]) throw new Error(code + '：次数预算用完，已取得的事实保留在工具轨迹中');",
          },
        },
        notes: [
          {
            title: '反复查同一范围与主动停止/超时分别怎样处理？',
            body: '如果模型反复查询同一范围，先检查上一轮是否完整回传了 response.output、原 call_id 和真实 result；反馈无误仍反复请求时，由 reserve 在派发前拦停。在「终答延迟（loop-slow-final）」场景中，首段终答延迟 6 秒而默认总预算为 5 秒：点击停止运行或等待超时时，执行器会取消等待并保留之前成功的 tool-result，不产生迟到终答。',
          },
        ],
      },
      criteria: [
        {
          id: 'fix-reserve-boundary',
          label: '修正 reserve 达到上限即拦停',
          hint: '在 src/agent.ts 的 reserve 函数中，把 used[kind] > limits[kind] 改为 used[kind] >= limits[kind]，在达到上限时于下一次派发前抛出 request_limit 或 tool_limit。',
          anyOf: ['reserve', '大于等于', '达到上限', '派发前.*停止', 'used.*kind.*limits.*kind'],
        },
        {
          id: 'keep-pre-increment-and-limits',
          label: '保持前置递增与完整循环行为不回归',
          hint: '保持在派发前先检查再递增 used[kind] 和 used.steps，不改小正常查询轮次，也保留跨批 call_id 查重、局部故障保留与中断证据。',
          anyOf: ['递增', 'steps', '不.*多发', '保留.*事实', 'step_limit', 'tool_limit', 'request_limit'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修复 src/agent.ts 中 reserve 的边界条件：把 used[kind] > limits[kind] 改为 used[kind] >= limits[kind]，确保在达到 modelRequests（3）或 toolCalls（4）上限时于下一次派发前抛出 request_limit 或 tool_limit，保持先检查后递增计数与 steps 上限检查不变。',
      assistant: {
        intentSummary: '已修复 src/agent.ts 中 reserve 的边界比较，阻止达到次数上限后多派发一次请求或工具。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/agent.ts',
              snippet: "if (used[kind] >= limits[kind]) throw new Error(code + '：次数预算用完，已取得的事实保留在工具轨迹中');",
              endSnippet: 'used[kind]++; used.steps++;',
            },
            text: '当 used[kind] 等于 limits[kind] 时立即在派发前抛错，避免多发第 4 次模型请求或第 5 次工具尝试，已成功的工具事实继续保留在执行轨迹中。',
            simulationNote: '可以切到 loop-slow-final 体验看到 tool-result 后点击停止运行或等待 5 秒超时，再运行验收套件核对 stop-after-fact、deadline-after-fact、request-limit 与 tool-limit 全部变绿。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行循环挑战验收套件核对上限与中断保留',
        },
      },
    },
  },
];
