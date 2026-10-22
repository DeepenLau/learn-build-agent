import type { ProjectLesson } from './guide';
import { structuredAnswerProject } from './structured';

const input = '{"region":"华南","amountCents":47000,"source":"south-02"}';
const sampleOutput = { region: '华南', amountCents: 47000, source: 'south-02' };
export const modelLessons: ProjectLesson[] = [
  ...(['openai', 'deepseek'] as const).map((provider, index): ProjectLesson => ({
    id: `configure-${provider}`, title: `配置 ${provider === 'openai' ? 'OpenAI' : 'DeepSeek'} 并观察一次响应`, order: 100 + index * 10, stage: 'S1', version: '1', checksVersion: '1', status: 'published', optional: true,
    prerequisites: ['完成「检查金额与来源字段」，能区分流式片段、最终响应与字段校验'], legacyTopics: provider === 'openai' ? ['0.4', '0.10', '10.6'] : ['0.11', '0.4'],
    starter: structuredAnswerProject, reference: structuredAnswerProject, input, sampleOutput, streaming: true, check: 'model-errors',
    blocks: [
      { kind: 'observe', text: '先用模拟模式运行自己的工程。它已经能接收流式响应并检查金额与来源字段。真实配置是选做；不配置也能完成后续主线。本课不改核心文件，只更换可信宿主的模型连接。' },
      { kind: 'code', version: 'reference', file: 'src/main.ts', startLine: 1, endLine: 12 },
      { kind: 'task', text: `打开“模型配置”，选择 ${provider === 'openai' ? 'OpenAI' : 'DeepSeek'}，填写自己的 API Key 和有权限使用的模型名，再应用配置。服务地址由适配器固定，Key 只放配置栏。应用配置不会发请求，也不能证明 Key 已有效。` },
      { kind: 'task', text: '在“下次运行”明确选择真实调用，再运行当前工程。核对本次模式、供应商和模型名，以及轨迹里的模型请求、返回和用量；不要把旧运行的结果当作新配置的结果。真实请求可能产生供应商费用。' },
      { kind: 'code', version: 'reference', file: 'src/model.ts', startLine: 3, endLine: 21 },
      { kind: 'observe', text: '模型负责生成响应，程序仍执行流式终结检查和字段校验。收到响应不代表金额与事实正确；本课核对接口与字段，工具事实核验会在报告阶段继续完成。用量只展示服务实际返回的值，缺失保持未知。' },
      { kind: 'details', title: '上下文如何经过供应商适配？', text: provider === 'openai' ? '适配器保留支持的文本、函数调用标识、推理上下文和 assistant phase，关闭响应存储并由工程显式回传上下文。函数参数增量不用于提前执行工具。工具循环课会使用同一完整响应接口。' : 'DeepSeek 继续使用同一个 Responses 适配器。返回中有明文推理时会移除不能回传的加密元数据，并处理已知 message phase；其他未知格式仍会失败。不能为兼容而放开参数、凭据或执行范围。' },
      { kind: 'task', text: '停止当前运行，再修改配置或切回模拟；这些选择只影响下一次运行。真实失败会保留原因和已收到片段，不会自动改成模拟成功。下方代码检查始终使用模拟，不会消耗 Key，也不会证明真实配置有效。' },
      { kind: 'details', title: '下载后怎样使用真实配置？', text: '工程包中的 README 与 .env.example 说明本地设置。密钥只从本地服务父进程的环境读取，隔离子进程环境为空。准备 .env 后用 pnpm start:configured 启动，确认页面显示的供应商和模型，再主动选择真实模式并运行。配置文件不会随网页工程导出。' },
      { kind: 'check' },
    ],
  })),
  {
    id: 'model-failure-evidence', title: '根据模型失败证据决定下一步', order: 120, stage: 'S1', version: '1', checksVersion: '1', status: 'published', modelErrors: true,
    prerequisites: ['完成「分清断流、停止与完整回答」与字段校验；无需真实模型配置'], legacyTopics: ['4.2', '4.3', '4.4', '4.5', '4.12'],
    starter: structuredAnswerProject, reference: structuredAnswerProject, input, sampleOutput, streaming: true, check: 'model-errors',
    blocks: [
      { kind: 'observe', text: '先选择模拟模式和正常场景运行。下面的故障由课程注入，不会访问供应商。核心继续使用已有 streamAnswer 与字段校验；本课观察可信边界给出的失败证据。' },
      { kind: 'code', version: 'reference', file: 'src/model.ts', startLine: 15, endLine: 21 },
      { kind: 'task', text: '在“模拟模型故障”中依次选择认证、权限和余额不足，再运行。核对错误码、源码位置及请求次数；这类错误需要检查配置或账户条件，当前任务应停止。不能靠重复相同请求解决。' },
      { kind: 'task', text: '比较限流的四个场景：建议等待 100ms、5000ms、6000ms 或未知。练习设定剩余时间为 5000ms。等待等于或超过余量时，本次必须结束；短于余量也只给出手动等待建议，不自动重试；未知时不能猜测时间。' },
      { kind: 'observe', text: '再比较请求超时、网络断开与返回格式错误。看模型边界的错误码，而不只看外层“流开始失败”。主动按停止表示使用者取消，与网络故障不同。所有失败都应保留已有内容，结束后不再派发。' },
      { kind: 'details', title: '重试、修复与另开模拟运行有什么区别？', text: '重试沿用相同输入重新请求；修复会先更正代码或配置；切到模拟后运行是另一个新的运行。真实失败的记录保持失败，不能被后来模拟通过覆盖。有限自动重试将在后续可靠执行阶段实现，本阶段只记录与提示。' },
      { kind: 'text', text: '真实模式会从 SDK 状态和受限响应中生成相同类别的安全错误。上游原始报错可能含敏感内容，因此只传错误码、可用的等待建议与源码位置。真实模型配置课是选做，本课的判断练习不依赖 Key。' },
      { kind: 'check' },
    ],
  },
];
