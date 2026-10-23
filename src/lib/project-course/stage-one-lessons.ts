import type { ProjectLesson } from './guide';
import { firstModelStarter, firstModelProject, instructionStarter, instructionProject } from './stage-one';

const input = '华东 2026-01 的销售额为 32000 分，来源 row-01。请概括这份记录。';
export const stageOneLessons: ProjectLesson[] = [
  {
    id: 'first-model-request', title: '发出一次模型请求', order: 10, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['能读写 TypeScript 函数、对象与 async/await'], legacyTopics: ['0.1', '0.2', '0.3', '0.5', '16.1'],
    starter: firstModelStarter, reference: firstModelProject, input, sampleOutput: `模拟回答：${input}`, check: 'request',
    blocks: [
      { kind: 'text', text: '最终目标是同一份业务助理工程：按指定月份、地区和渠道查询销售记录，生成能核对金额、单位与来源的报告，批准当前版本后才交付，并在中断后继续。先在目标预览中观察查询范围、来源和待审批状态。本课只接通一次模型调用；查询、审批和恢复还没有加入。' },
      { kind: 'observe', text: '先运行起点。它只把输入交给 greet，返回问候语；轨迹中没有模型请求。把输入改成自己的问题再运行，确认当前工程确实读到了它。' },
      { kind: 'code', version: 'starter', file: 'src/main.ts', startLine: 1, endLine: 7 },
      { kind: 'text', text: '文件列表、运行按钮和草稿保存已提供。在电脑上选择 src/main.ts，运行后分别查看日志与最终返回；运行完成不代表验收通过。改代码前可点击“保存本课工程检查点”，再展开已保存检查点查看源码，选择“保留当前工程并恢复此检查点”。“下载此检查点工程”和“导出工程记录备份”分别保留代码包与学习记录。阅读标记由你自己决定。零值、小数和换数据的规则在本阶段结构化回答挑战中验证。' },
      { kind: 'text', text: '界面、隔离执行器和模型适配器已经提供，src/contracts.ts 声明了接口。本课只修改 src/main.ts。适配器接收 input 和 max_output_tokens，返回 output_text；你需要把返回值交给界面。' },
      { kind: 'code', version: 'reference', file: 'src/contracts.ts', startLine: 1, endLine: 9 },
      { kind: 'task', text: '把 run 改为 async，接收 adapters。先检查空输入，再等待 adapters.model({ input, max_output_tokens: 512 })，返回 { answer: response.output_text }。保留输入参数，避免把当前问题写死在代码中。' },
      { kind: 'code', version: 'reference', file: 'src/main.ts', startLine: 3, endLine: 7 },
      { kind: 'diff', file: 'src/main.ts' },
      { kind: 'observe', text: '运行自己的工程，展开模型请求和模型返回。确认 input 是当前输入，输出与 output_text 一致。再换一个问题；清空输入时应失败，轨迹里不应出现模型请求。' },
      { kind: 'text', text: '当前接入的是回显模拟器：它把收到的文本写回响应，帮助核对参数与返回链路。它没有理解销售问题。这里的 512 是请求的输出 Token 上限；执行器还会按 UTF-8 字节保守限制模拟输出，这不是实际 Token 统计。' },
      { kind: 'details', title: '这与聊天机器人、工作流和 Agent 有什么关系？', text: '模型负责根据输入生成内容；聊天界面负责收发和展示消息。固定工作流由程序预先规定下一步。Agent 则让模型决定下一步行动，程序执行后把结果交回模型。是否有聊天界面、调用了几次模型，都不能单独决定它是不是 Agent。本课只有一次模型调用；工具决策与反馈会在 S2 加入。' },
      { kind: 'details', title: '判断练习：固定调用三次模型，和没有聊天界面的工具循环，谁是 Agent？', text: '只按预定顺序调用三次模型、没有决策与行动反馈的是固定工作流。即使没有聊天界面，只要模型选择工具、程序执行并把结果交回模型继续决策，就构成 Agent 循环。判断依据是决策与反馈，不能只数请求次数。' },
      { kind: 'details', title: '密钥与 SDK 在哪里？', text: 'adapters.model 是预置连接边界。模拟运行不需要 Key，也不会联网；真实连接将在可选配置课接到供应商 SDK。学习者核心只提交请求，密钥不会作为函数参数传入工程。' },
      { kind: 'check' },
    ],
  },
  {
    id: 'model-instructions', title: '把指令与本次输入分开', order: 20, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「发出一次模型请求」，能读取请求轨迹与 output_text'], legacyTopics: ['0.6'],
    starter: instructionStarter, reference: instructionProject, input, sampleOutput: `模拟回答：${input}\n收到的指令：你是业务助理，只根据给定记录，用列表回答。`, check: 'instructions',
    blocks: [
      { kind: 'observe', text: '先运行起点。它已经调用模型，但请求中没有 instructions。本课的 src/prompt.ts 已提供一条指令，尚未接入；先在轨迹中确认这个差别。' },
      { kind: 'code', version: 'starter', file: 'src/prompt.ts', startLine: 1, endLine: 1 },
      { kind: 'text', text: 'input 放本次问题与给定事实；instructions 放稳定的任务要求。本次把指令从独立模块导入请求，便于后面更换问题时继续使用。模型连接和界面仍由脚手架提供。' },
      { kind: 'task', text: '修改 src/main.ts，导入 instructions 并加入模型请求。运行一次后，保持输入不变，把 src/prompt.ts 的要求改成「你是业务助理，只根据给定记录，用列表回答。」，再运行一次。' },
      { kind: 'code', version: 'reference', file: 'src/main.ts', startLine: 1, endLine: 8 },
      { kind: 'diff', file: 'src/main.ts' },
      { kind: 'code', version: 'reference', file: 'src/prompt.ts', startLine: 1, endLine: 1 },
      { kind: 'diff', file: 'src/prompt.ts' },
      { kind: 'observe', text: '比较两次请求：input 应相同，instructions 应变化。再把华东记录换成华南、金额换成 47000 分并换来源，确认请求和返回都使用新文本。金额只是本次给定的练习事实，本课没有查询或计算工具。' },
      { kind: 'text', text: '模拟器会原样回显指令，不会判断回答是否真的符合“一句话”或“列表”。这能验证参数传递；指令对真实模型的效果，需要在可选真实调用中另行观察。' },
      { kind: 'details', title: '参考代码为什么没有自动替换我的工程？', text: '参考实现展示一种满足接口的写法。你可以使用其他组织方式，只要行为相同。片段无法在当前文件中唯一匹配时，页面保留参考对照并说明无法精确定位，不会改写你的代码。' },
      { kind: 'check' },
    ],
  },
];
