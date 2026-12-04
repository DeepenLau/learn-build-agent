import type { ProjectLesson } from './guide';
import {
  requestBudgetStarter,
  requestBudgetProject,
  parseAnswerStarter,
  parsedAnswerProject,
  validateAnswerStarter,
  validateAnswerInitialProject,
  structuredAnswerProject,
  structuredChallengeStarter,
  structuredChallengeInitialProject,
} from './structured';

const input = '{"region":"华东","amountCents":32000,"source":"row-01"}';
const sample = { region: '华东', amountCents: 32000, source: 'row-01' };

export const structuredLessons: ProjectLesson[] = [
  {
    id: 'request-budget',
    title: '在调用前留出输出预算',
    order: 60,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「分清断流、停止与完整回答」，能在轨迹中核对请求参数'],
    legacyTopics: ['0.5', '0.7', '4.2', '14.9'],
    starter: requestBudgetStarter,
    reference: requestBudgetProject,
    input: '根据这条记录写一段简短说明：华东 2026-03 销售额 32000 分，来源 row-01。',
    check: 'budget',
    sampleOutput: '模拟回答：根据这条记录写一段简短说明：华东 2026-03 销售额 32000 分，来源 row-01。\n收到的指令：你是业务助理，只根据给定记录，用列表回答。',
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts', 'src/prompt.ts', 'src/model.ts'],
      intro: {
        summary: '本课把输入校验和上下文预算检查收进 src/budget.ts 的 buildRequest，在派发模型请求前就拦下超窗或余量不足的调用。',
        scaffoldNotice: {
          text: '练习起点已提供 src/budget.ts 中的预算常量（上下文窗口 2048、最大输出 512、剩余输出预算 512、安全余量 128）与 UTF-8 字节估算函数 estimateTokens。本课只修改 src/budget.ts 与 src/main.ts；历史对话与工具描述的固定预算在 S3 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/budget.ts',
              snippet: 'const policy = {',
              endSnippet: '  safetyMargin: 128,',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，观察入口只做了空输入拦截，长文本仍会直接进入 streamAnswer。',
          expectedPhenomenon: 'src/main.ts 直接把未做窗口检查的请求交给 streamAnswer；粘贴约 700 个汉字时，请求会先发向模型再触发外层限制。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'const response = await streamAnswer({ input, instructions, max_output_tokens: 512 }, adapters);',
          },
        },
        notes: [
          {
            title: '字符长度、UTF-8 估算与真实 Token 有什么区别？',
            body: 'JavaScript 字符串的 length 按 UTF-16 单元计数，「中」占 1 个单元、「😀」占 2 个单元，而 UTF-8 分别占 3 字节和 4 字节。本课按 UTF-8 字节做保守估算，不套用固定换算比例；真实用量以供应商返回的 usage 为准。',
          },
          {
            title: 'remainingOutputTokens 代表什么？',
            body: '它是当前练习为单次任务设定的剩余输出预算，用来演练输出预算耗尽前的程序拦截，与模型供应商账户余额无关。',
          },
        ],
      },
      criteria: [
        {
          id: 'guard-empty-and-policy',
          label: '空输入与预算配置校验',
          hint: '在 buildRequest 内检查空输入（抛 input_error）、预算项有效整数以及剩余输出预算不小于 maxOutputTokens（抛 budget_error）。',
          anyOf: ['空输入', 'input_error', 'remainingoutputtokens', '剩余输出', '预算.*不足', 'budget_error'],
        },
        {
          id: 'window-capacity-check',
          label: '上下文窗口与安全余量检查',
          hint: '用 estimateTokens 估算包含 input 与 instructions 的输入占用，与 maxOutputTokens、safetyMargin 相加达到或超过 contextWindow 时拒绝派发。',
          anyOf: ['contextwindow', '上下文窗口', 'safetymargin', '安全余量', 'estimatetokens', '超窗', '占满'],
        },
        {
          id: 'wire-main-buildrequest',
          label: '在 main.ts 接入 buildRequest',
          hint: '在 src/main.ts 导入 buildRequest，把构造好的请求对象传给 streamAnswer。',
          anyOf: ['buildrequest', 'main.ts', '调用前.*预算', '派发前'],
        },
      ],
      referencePrompt: '完善 src/budget.ts 的 buildRequest：先拦截空输入（input_error）、无效预算项和 remainingOutputTokens 不足（budget_error），再用 estimateTokens 估算 input 与 instructions，加上 maxOutputTokens 和 safetyMargin 达到或超过 contextWindow 时抛出 budget_error；并在 src/main.ts 改用 buildRequest 构造请求后再调用 streamAnswer。',
      assistant: {
        intentSummary: '已在 src/budget.ts 补齐派发前输入与上下文窗口预算检查，并在 src/main.ts 接通 buildRequest。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/budget.ts',
              snippet: "if (typeof input !== 'string' || !input.trim()) throw new Error('input_error：请输入问题');",
              endSnippet: "if (policy.remainingOutputTokens < policy.maxOutputTokens) throw new Error('budget_error：剩余输出预算不足');",
            },
            text: '空输入、非法预算配置和剩余输出不足都在请求发出前由程序拦截，轨迹中不会产生无效的 model-request。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/budget.ts',
              snippet: 'const estimatedInput = estimateTokens(JSON.stringify({ input, instructions }));',
              endSnippet: "throw new Error('budget_error：输入、输出和安全余量已占满上下文窗口');",
            },
            text: '把 input、instructions 的 JSON 估算值、maxOutputTokens（512）和 safetyMargin（128）一并计入 2048 窗口，达到上限即阻断。',
            simulationNote: 'estimateTokens 用 UTF-8 字节保守估算，不替代真实模型 tokenizer，后续 S3 还会继续计入工具 Schema 与多轮历史。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const request = buildRequest(input, instructions);',
            },
            text: '入口统一经 buildRequest 生成 ModelRequest 后再交给 streamAnswer，避免校验逻辑散落各处。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对空输入与 700 汉字超窗拦截',
        },
      },
    },
  },
  {
    id: 'parse-model-json',
    title: '把模型返回解码为 JSON',
    order: 70,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「在调用前留出输出预算」，能从错误跳到运行快照'],
    legacyTopics: ['0.9', '0.12', '4.7'],
    starter: parseAnswerStarter,
    reference: parsedAnswerProject,
    input,
    check: 'json',
    sampleOutput: sample,
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/prompt.ts', 'src/budget.ts'],
      intro: {
        summary: '本课在 src/answer.ts 中把模型返回的 output_text 解码为结构化 JSON，并将坏 JSON 显式归类为 parse_error。',
        scaffoldNotice: {
          text: '练习起点已在 src/prompt.ts 更新 JSON 输出约定，并在 src/main.ts 中将 response.output_text 传入 parseAnswer。本课只修改 src/answer.ts；字段类型和数值范围校验在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/prompt.ts',
              snippet: "export const instructions = '返回销售摘要 JSON。只输出一个对象：region 为非空字符串，amountCents 为非负安全整数（单位分），source 为非空字符串。只使用给定事实。';",
            },
            {
              target: 'starter',
              file: 'src/main.ts',
              snippet: 'return { answer: parseAnswer(response.output_text) };',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，对比执行轨迹中的 model-response 与最终返回值 answer 的类型。',
          expectedPhenomenon: 'src/answer.ts 目前原样返回文本字符串，answer 尚未解码为 JSON 对象。',
          anchor: {
            target: 'starter',
            file: 'src/answer.ts',
            snippet: 'export function parseAnswer(text: string): unknown { return text; }',
          },
        },
        notes: [
          {
            title: '为什么必须在模型返回后再解码，而不能直接解析输入？',
            body: '即使练习场景传入了 JSON 文本，程序读取的契约对象也是模型返回的 response.output_text。验收套件会用不同响应替换模型输出，直接解析 input 的写法会被立即拦截。',
          },
        ],
      },
      criteria: [
        {
          id: 'json-parse-output',
          label: '用 JSON.parse 解码返回文本',
          hint: '在 src/answer.ts 中调用 JSON.parse(text) 解析模型响应正文并返回 unknown。',
          anyOf: ['json.parse', 'json.*解码', '解析.*json', '解码.*json'],
        },
        {
          id: 'throw-parse-error',
          label: '坏 JSON 抛出 parse_error',
          hint: '捕获解码异常并抛出包含 parse_error 的错误，不返回空对象或默认金额。',
          anyOf: ['parse_error', '解码失败', '合法.*json', '异常.*转换'],
        },
      ],
      referencePrompt: '修改 src/answer.ts 的 parseAnswer：用 JSON.parse(text) 解码模型输出并返回 unknown，解码失败时捕获异常并抛出以 parse_error 开头的错误，不要返回空对象或默认金额。',
      assistant: {
        intentSummary: '已在 src/answer.ts 接入 JSON.parse 解码与 parse_error 异常分类。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/answer.ts',
              snippet: 'return JSON.parse(text);',
              endSnippet: "throw new Error('parse_error：模型输出不是合法 JSON，请查看模型返回');",
            },
            text: '模型负责按指令输出 JSON 文本，程序在收到完整响应后执行 JSON.parse；语法损坏时明确报 parse_error，与调用前的 input_error 和 budget_error 区分开。',
            simulationNote: '当前模拟器对带 JSON 要求的请求原样回显输入并在 structured-bad-json 场景返回残缺 JSON，用来验证解码边界，不执行事实提取。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 JSON 解码与坏 JSON 拦截',
        },
      },
    },
  },
  {
    id: 'validate-model-fields',
    title: '检查金额与来源字段',
    order: 80,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「把模型返回解码为 JSON」，能区分调用前错误和返回后的解码错误'],
    legacyTopics: ['0.9', '4.7'],
    starter: validateAnswerStarter,
    reference: structuredAnswerProject,
    input: '{"region":"华北","amountCents":70000,"source":"north-01"}',
    suggestedInputs: [
      {
        label: '零金额合法记录',
        input: '{"region":"华北","amountCents":0,"source":"north-01"}',
        note: '核对 0 分记录通过非负整数校验',
      },
    ],
    check: 'fields',
    sampleOutput: { region: '华北', amountCents: 70000, source: 'north-01' },
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/prompt.ts'],
      intermediate: validateAnswerInitialProject,
      intro: {
        summary: '本课在 src/answer.ts 中引入 Zod 校验销售摘要字段，确保 region、source 非空，amountCents 为非负安全整数，并拒绝契约外的多余字段。',
        scaffoldNotice: {
          text: 'Zod 已在沙箱运行时预置，可直接从 zod 导入 z；src/main.ts 与 src/budget.ts 保持不变，本课只修改 src/answer.ts。本课只验证字段结构与数值边界，记录真实性与核算一致性在 S2 和 S4 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/answer.ts',
              snippet: 'export function parseAnswer(text: string): unknown {',
              endSnippet: "throw new Error('parse_error：模型输出不是合法 JSON，请查看模型返回');",
            },
          ],
        },
        observe: {
          prompt: '先在「负数金额」或「字符串金额」场景运行练习起点，观察合法 JSON 是否被直接放行。',
          expectedPhenomenon: 'JSON.parse 只检查语法，负数、字符串金额和缺少 source 字段的 JSON 都会被原样返回。',
          presetScenarioId: 'structured-negative',
          anchor: {
            target: 'starter',
            file: 'src/answer.ts',
            snippet: 'return JSON.parse(text);',
          },
        },
        notes: [
          {
            title: '为什么不能用 TypeScript 类型断言代替运行时校验？',
            body: 'as 断言只在编译期起作用，运行时的模型返回依然是任意 JSON。使用 summary.safeParse 才能在输出进入下游前拦截缺字段、类型错位和异常数值，并保留具体字段路径。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'zod-schema-safeparse',
            label: '用 Zod 定义结构并 safeParse',
            hint: '在 src/answer.ts 用 z.object 定义 region、amountCents、source 三个字段（含 strict），保留 JSON.parse 并调用 safeParse。',
            anyOf: ['zod', 'safeparse', 'z.object', 'strict', '结构.*校验'],
          },
          {
            id: 'throw-schema-error',
            label: '校验失败抛 schema_error',
            hint: '保留坏 JSON 的 parse_error，字段校验失败时抛出 schema_error 并附上出错字段路径，成功时返回 result.data。',
            anyOf: ['schema_error', '字段.*路径', 'result.data', '字段不符合'],
          },
        ],
        partialPrompt: '保留 src/answer.ts 的 JSON.parse 与 parse_error，用 zod 的 z.object(...).strict() 定义非空字符串 region、数字 amountCents 和非空字符串 source，调用 safeParse 校验，失败抛 schema_error 并附字段路径，成功返回 result.data。',
        intermediateAssistant: {
          intentSummary: '已在 src/answer.ts 接入 Zod safeParse 与 schema_error，生成初版快照，但 amountCents 目前只校验了 z.number()。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/answer.ts',
                snippet: 'amountCents: z.number(),',
              },
              text: '初版已能拦截字符串金额、缺失字段和多余字段，但 z.number() 仍会放行负数、小数和超过安全整数范围的金额。',
              simulationNote: '切换到「负数金额」或「小数金额」场景运行，可以看到这些非法金额仍被返回为有效摘要。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/answer.ts',
                snippet: 'const result = summary.safeParse(decoded);',
              },
              text: '保留 JSON 解码与字段校验两层分离：语法错抛 parse_error，结构错抛 schema_error。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「负数金额」场景验证初版漏检问题',
            scenarioId: 'structured-negative',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'amount-nonnegative-safe-int',
            label: 'amountCents 非负安全整数约束',
            hint: '把 amountCents 收紧为非负安全整数（保留 0，拒绝负数、小数和超过 Number.MAX_SAFE_INTEGER 的数值）。',
            anyOf: ['安全整数', 'max_safe_integer', '非负.*整数', 'int.*nonnegative', '拒绝.*负数.*小数'],
          },
        ],
        referencePrompt: '把 src/answer.ts 中 amountCents 的规则收紧为非负安全整数（int、nonnegative 且不超过 Number.MAX_SAFE_INTEGER），保留 0 金额合法，拒绝负数、小数和超限大整数。',
        fullReferencePrompt: '在 src/answer.ts 保留 JSON.parse 和 parse_error，用 zod 的 z.object(...).strict() 校验非空 region 与 source，并把 amountCents 限制为非负安全整数（保留 0 且不超过 Number.MAX_SAFE_INTEGER），safeParse 失败抛 schema_error 并附字段路径，成功返回 result.data。',
        fastForwardNote: '首轮提示词已经同时写齐了 Zod 结构校验与 amountCents 的非负安全整数上限，这里直接生成完整参考实现。若只写 z.number()，负数、小数和超安全整数范围的金额都会绕过校验进入下游。',
        finalAssistant: {
          intentSummary: '已将 amountCents 收紧为非负安全整数并保留 0 金额，完成全部字段边界校验。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/answer.ts',
                snippet: 'amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),',
              },
              text: '金额以分为单位，由程序确定性拒绝负数、小数与超过 Number.MAX_SAFE_INTEGER 的精度失真数字，同时允许 0 分记录通过。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/answer.ts',
                snippet: 'const result = summary.safeParse(decoded);',
                endSnippet: 'return result.data;',
              },
              text: '校验失败统一抛出带字段路径的 schema_error，成功时只返回经过解析的 result.data。',
              simulationNote: '本课只确认字段类型与数值边界，尚未核对 source 是否真实存在或金额计算是否正确，这些核验会在 S2 与 S4 完成。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对全部非法字段拦截与 0 金额通过',
          },
        },
      },
    },
  },
  {
    id: 'structured-answer-challenge',
    title: '换一批记录检查结构化回答',
    order: 90,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成预算、JSON 解码和字段校验三课；能从运行轨迹查找原始模型返回'],
    legacyTopics: ['0.3', '0.12', '0.13', '4.2', '4.7', '14.9'],
    starter: structuredChallengeStarter,
    reference: structuredAnswerProject,
    input: '{"region":"西南","amountCents":67000,"source":"southwest-new"}',
    check: 'fields',
    sampleOutput: { region: '西南', amountCents: 67000, source: 'southwest-new' },
    conversation: {
      mode: 'two-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/main.ts', 'src/budget.ts', 'src/prompt.ts'],
      intermediate: structuredChallengeInitialProject,
      intro: {
        summary: '本课是 S1 阶段挑战：在换成西南 67000 分（来源 southwest-new）的新记录后，定位并修复被削弱的金额校验规则，同时保证预算拦截、坏 JSON 解码与动态模型响应都不回归。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的预算、流式与 JSON 解码链路，只在 src/answer.ts 中削弱了 amountCents 校验。请先运行验收套件或故障场景定位具体漏检项，再独立拟定修复提示词，不要改写其他模块。',
          anchors: [
            {
              target: 'starter',
              file: 'src/answer.ts',
              snippet: 'const summary = z.object({',
              endSnippet: '}).strict();',
            },
          ],
        },
        observe: {
          prompt: '先用西南新记录运行起点并执行验收套件，找出哪些金额边界用例出现了 Red。',
          expectedPhenomenon: '正常记录能返回，但负数、小数与不安全整数三个金额边界检查失败。',
          anchor: {
            target: 'starter',
            file: 'src/answer.ts',
            snippet: 'amountCents: z.number(),',
          },
        },
        notes: [
          {
            title: '挑战验收通过说明了什么，没说明什么？',
            body: '验收会替换部分模型返回来验证工程确实读取了实时响应并执行了解码与字段校验，但仍运行在模拟环境中，不代表真实供应商质量或业务事实核算正确。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'int-nonnegative',
            label: '恢复非负整数约束',
            hint: '在 src/answer.ts 中为 amountCents 补回整数与非负约束（保留 0），拒绝负数和小数。',
            anyOf: ['非负.*整数', 'int.*nonnegative', '整数.*非负', '拒绝.*负数', '拒绝.*小数'],
          },
        ],
        partialPrompt: '只修改 src/answer.ts，把 amountCents 收紧为非负整数（int 和 nonnegative），拒绝负数和小数金额并保留 0。',
        intermediateAssistant: {
          intentSummary: '已在 src/answer.ts 补回 int() 与 nonnegative() 生成初版快照，但仍漏掉了安全整数上限校验。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/answer.ts',
                snippet: 'amountCents: z.number().int().nonnegative(),',
              },
              text: '负数和小数已被拦截，但超过 Number.MAX_SAFE_INTEGER 的超大整数在 JavaScript 中会丢失精度，目前仍能通过校验。',
              simulationNote: '请切换「不安全整数」场景或重跑验收套件，查看 structured-unsafe 失败项。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「不安全整数」场景复现精度上限漏检',
            scenarioId: 'structured-unsafe',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'safe-integer-cap',
            label: '补齐安全整数上限',
            hint: '为 amountCents 加上 .max(Number.MAX_SAFE_INTEGER) 上限，拦截超过安全整数范围的金额。',
            anyOf: ['安全整数', 'max_safe_integer', '精度', '整数.*上限'],
          },
        ],
        referencePrompt: '在 src/answer.ts 中继续为 amountCents 加上 Number.MAX_SAFE_INTEGER 安全整数上限，拒绝超出安全范围的大整数。',
        fullReferencePrompt: '只修改 src/answer.ts，把 amountCents 收紧为非负安全整数（int、nonnegative 且不超过 Number.MAX_SAFE_INTEGER），拒绝负数、小数和超安全整数范围的数字，保留 0 及其他模块不变。',
        fastForwardNote: '首轮提示词已经同时覆盖非负整数与 Number.MAX_SAFE_INTEGER 安全整数上限，直接生成完整参考实现。若漏掉安全整数上限，9007199254740992 这类失真大数会被当作合法分值放行。',
        finalAssistant: {
          intentSummary: '已在 src/answer.ts 补齐非负安全整数上限，其他模块保持未改。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/answer.ts',
                snippet: 'amountCents: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),',
              },
              text: '金额规则完整覆盖整数、非负与安全整数上限三项边界，同时允许 0 分记录与替换后的新地区响应正常通过。',
              simulationNote: '验收套件会主动替换模型返回并测试 700 汉字超窗与坏 JSON，核实程序没有把练习记录写死在代码里。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行阶段挑战验收套件确认全部边界变绿',
          },
        },
      },
    },
  },
];
