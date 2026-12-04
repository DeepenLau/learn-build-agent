import type { ProjectLesson } from './guide';
import { firstModelStarter, firstModelProject, instructionStarter, instructionProject } from './stage-one';

const firstRequestInput = '帮我用一句话概括这条销售记录：华东 2026-01 销售额 32000 分，来源 row-01。';
const recordInput = '华东 2026-01 销售额 32000 分，来源 row-01。';

export const stageOneLessons: ProjectLesson[] = [
  {
    id: 'first-model-request',
    title: '发出一次模型请求',
    order: 10,
    stage: 'S1',
    version: '3',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['能读写 TypeScript 函数、对象与 async/await'],
    legacyTopics: ['0.1', '0.2', '0.3', '0.5', '16.1'],
    starter: firstModelStarter,
    reference: firstModelProject,
    input: firstRequestInput,
    suggestedInputs: [
      {
        label: '换一条华南记录',
        input: '帮我用一句话概括这条销售记录：华南 2026-02 销售额 47000 分，来源 south-02。',
        note: '核对回复是否随输入变化',
      },
    ],
    sampleOutput: `模拟回答：${firstRequestInput}`,
    check: 'request',
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts', 'src/local-reply.ts'],
      intro: {
        summary: '本课把业务助理 Agent 的入口从本地占位回复改成异步模型调用，并在派发请求前拦截空白输入。',
        scaffoldNotice: {
          text: '网页沙箱、运行轨迹和 src/contracts.ts 中的 Adapters 接口已经提供，本课只改动 src/main.ts。起点里的 src/local-reply.ts 只是本地占位，接入模型后不再需要，参考实现会把它删掉。工具查询在 S2 加入，金额字段校验与报告审批分别在 S1 后续课时和 S4 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/contracts.ts',
              snippet: 'export interface Adapters {',
              endSnippet: '  model(request: ModelRequest): Promise<ModelResponse>;',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，查看执行轨迹与返回值，确认当前工程尚未发起任何模型请求。',
          expectedPhenomenon: '入口函数只调用 localReply 返回本地占位回答，执行轨迹中没有 model-request 事件。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'const answer = localReply(input);',
          },
        },
        notes: [
          {
            title: '一次模型调用、工作流与 Agent 怎样区分？',
            body: '模型负责根据输入生成文本，固定工作流由程序预先规定执行步骤。Agent 由模型决定下一步工具调用，程序执行后把结果交回模型继续决策。本课只接通单次模型请求，工具决策循环在 S2 加入。',
          },
          {
            title: '密钥和供应商 SDK 放在哪里？',
            body: 'adapters.model 是宿主提供的连接边界。默认模拟运行不需要 API Key，也不会联网；真实供应商连接在 E0 选修课配置，密钥留在宿主侧，不会作为参数传给业务工程。',
          },
        ],
      },
      criteria: [
        {
          id: 'empty-input-guard',
          label: '空输入前置拦截',
          hint: '在调用模型前先检查 input.trim()，空白输入直接报错退出。',
          anyOf: ['空输入', '空白', 'input.*trim', '判空', '输入为空'],
        },
        {
          id: 'call-model-adapter',
          label: '异步调用 adapters.model',
          hint: '把 run 改为 async，调用 adapters.model 并传入当前 input 与 max_output_tokens（如 512）。',
          anyOf: ['adapters.model', 'model.*512', 'max_output_tokens', '调用.*模型'],
        },
        {
          id: 'return-output-text',
          label: '返回 output_text',
          hint: '将模型响应中的 output_text 包装为 { answer } 返回，避免写死固定文案。',
          anyOf: ['output_text', 'answer', '模型.*返回', '响应正文'],
        },
      ],
      referencePrompt: '把 src/main.ts 的 run 改为 async 并接收 adapters，先用 input.trim() 拦截空输入，再调用 adapters.model 传入当前 input 和 max_output_tokens: 512，返回 { answer: response.output_text }。',
      assistant: {
        intentSummary: '已将 src/main.ts 改写为异步入口，接入空输入拦截与 adapters.model 调用。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "if (!input.trim()) throw new Error('请输入问题');",
            },
            text: '空白输入由程序在入口直接拦截，不会派发无效的模型请求。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const response = await adapters.model({ input, max_output_tokens: 512 });',
              endSnippet: 'return { answer: response.output_text };',
            },
            text: '入口把本次 input 原样交给模型适配器，再将 response.output_text 作为 answer 返回。',
            simulationNote: '当前模拟器会原样回显收到的 input，用来核对请求参数与返回链路，不代表真实模型的理解能力；512 是输出上限，执行器按 UTF-8 字节做保守限制。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对动态输入与空输入拦截',
        },
      },
    },
  },
  {
    id: 'model-instructions',
    title: '把指令与本次输入分开',
    order: 20,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「发出一次模型请求」，能读取请求轨迹与 output_text'],
    legacyTopics: ['0.6'],
    starter: instructionStarter,
    reference: instructionProject,
    input: recordInput,
    sampleOutput: `模拟回答：${recordInput}\n收到的指令：你是业务助理，只根据给定记录，用列表回答。`,
    check: 'instructions',
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts'],
      intro: {
        summary: '本课把稳定的任务要求放到独立模块 src/prompt.ts，并通过 instructions 字段传给模型，与每次变化的业务输入分开管理。',
        scaffoldNotice: {
          text: 'src/contracts.ts 已在 ModelRequest 中预留可选的 instructions 字段，练习起点也已创建 src/prompt.ts。本课只修改 src/main.ts 与 src/prompt.ts，模型连接与运行外壳继续由脚手架提供。',
          anchors: [
            {
              target: 'starter',
              file: 'src/prompt.ts',
              snippet: "export const instructions = '你是业务助理，用一句话回答。';",
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点并展开执行轨迹中的 model-request，核对请求字段里是否带有 instructions。',
          expectedPhenomenon: '请求体只包含 input 和 max_output_tokens，src/prompt.ts 中的指令尚未接入。',
          anchor: {
            target: 'starter',
            file: 'src/main.ts',
            snippet: 'const response = await adapters.model({ input, max_output_tokens: 512 });',
          },
        },
        notes: [
          {
            title: '为什么不把任务要求直接拼进 input？',
            body: 'input 承载每次变动的业务问题和给定事实，instructions 承载跨请求复用的角色与格式约束。拆成独立字段后，更换提问或升级提示词模板时不需要重写入口逻辑，后续也便于按字段审计请求轨迹。',
          },
        ],
      },
      criteria: [
        {
          id: 'import-instructions',
          label: '引入 prompt 模块指令',
          hint: '在 src/main.ts 中从 ./prompt 导入 instructions 并传入 adapters.model 请求对象。',
          anyOf: ['prompt', 'instructions', '导入.*指令', '任务指令'],
        },
        {
          id: 'update-prompt-rule',
          label: '收紧给定记录与列表约束',
          hint: '在 src/prompt.ts 中把要求改成「只根据给定记录，用列表回答」，并保留原 input 参数不写死。',
          anyOf: ['给定记录', '列表', '只根据', 'prompt.ts.*要求'],
        },
      ],
      referencePrompt: '在 src/main.ts 导入 ./prompt 的 instructions 并传给 adapters.model，同时把 src/prompt.ts 的指令更新为「你是业务助理，只根据给定记录，用列表回答。」，保留动态 input 与空输入拦截。',
      assistant: {
        intentSummary: '已在 src/main.ts 接入 instructions 参数，并更新 src/prompt.ts 的业务助理回答约束。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: "import { instructions } from './prompt';",
            },
            text: '稳定任务要求从独立模块导入，入口继续保留原有空输入拦截与动态 input。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const response = await adapters.model({ input, instructions, max_output_tokens: 512 });',
            },
            text: '模型请求显式区分 input 与 instructions，换用新地区或 47000 分等不同记录时只需改变输入。',
            simulationNote: '模拟器会原样回显收到的 instructions 字段以验证参数传递，不会检验文本是否真的排成列表；真实模型的遵循效果需在 E0 选修课另行观察。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/prompt.ts',
              snippet: "export const instructions = '你是业务助理，只根据给定记录，用列表回答。';",
            },
            text: '指令明确限定只依据给定记录作答，本课尚未加入销售查询或计算工具。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 instructions 传递与动态输入',
        },
      },
    },
  },
];
