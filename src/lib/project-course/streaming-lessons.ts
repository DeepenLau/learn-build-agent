import type { ProjectLesson } from './guide';
import { streamingStarter, streamingProject, streamingRecoveryProject } from './streaming';

const input = '华南 2026-02 销售额为 47000 分，来源 south-02。请根据给定记录回答。';
const sampleOutput = `模拟回答：${input}\n收到的指令：你是业务助理，只根据给定记录，用列表回答。`;
export const streamingLessons: ProjectLesson[] = [
  {
    id: 'stream-text', title: '边接收边显示回答', order: 30, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「把指令与本次输入分开」，能读取模型请求与返回'], legacyTopics: ['0.8'], streaming: true,
    starter: streamingStarter, reference: streamingProject, input, sampleOutput, check: 'streaming',
    blocks: [
      { kind: 'observe', text: '先运行从上一课带来的工程。它应一次取回完整响应，界面不会逐段显示。保留你自己的指令、输入校验和请求设置；本课先接入模型 helper，再把 helper 改成流式读取。' },
      { kind: 'text', text: '本课参考起点已完成 main.ts 与 contracts.ts 的接线，使用它时可核对下列引用后直接改 helper。沿用上一课自己的工程时，先完成下面的接线；补文件不会修改已有入口。' },
      { kind: 'task', text: '在“工程草稿与检查点”中点击“补入本课提供的文件”，只新增缺失的 src/model.ts，不会覆盖已有文件。它暂时调用 adapters.model，所以接入后行为仍与上一课相同。' },
      { kind: 'task', text: '先修改已有 src/contracts.ts：给 ModelRequest 补 stream?: boolean；ModelResponse 保留 output_text 并补 output、可选 usage；Adapters 增加 stream(request): AsyncIterator<string, ModelResponse>。保留你已添加的其他类型。下面是接线后的参考起点，完整文件可展开对照。' },
      { kind: 'code', version: 'starter', file: 'src/contracts.ts', startLine: 1, endLine: 15 },
      { kind: 'task', text: '再修改已有 src/main.ts：从 ./model 导入 streamAnswer，把原来的 await adapters.model(请求对象) 改为 await streamAnswer(同一个请求对象, adapters)。保留自己的 prompt、输入校验、请求参数和返回处理，不要整份替换 main.ts。' },
      { kind: 'code', version: 'starter', file: 'src/main.ts', startLine: 1, endLine: 9 },
      { kind: 'observe', text: '接线后再运行一次，答案应与刚才相同，轨迹仍没有 text-delta。下面开始修改已经接入的 src/model.ts；此后改动这个 helper 才会影响当前工程。' },
      { kind: 'code', version: 'starter', file: 'src/model.ts', startLine: 1, endLine: 5 },
      { kind: 'text', text: '预置 adapters.stream 返回异步迭代器。next() 的 done 为 false 时，value 是一个文本片段；done 为 true 时，value 是完整的 ModelResponse。界面会显示执行器实际收到的片段，片段本身还不是完整回答。' },
      { kind: 'code', version: 'reference', file: 'src/contracts.ts', startLine: 7, endLine: 15 },
      { kind: 'task', text: '把 helper 改为读取 adapters.stream({ ...request, stream: true })。逐段拼接 text，收到 done 后核对正文一致并返回完整响应。finally 中关闭迭代器，正常结束或发生异常都清理请求。接线完成后，这一步只改 src/model.ts。' },
      { kind: 'code', version: 'reference', file: 'src/model.ts', startLine: 3, endLine: 18 },
      { kind: 'diff', file: 'src/model.ts' },
      { kind: 'observe', text: '选择「正常结束」运行，观察“接收中”的文本逐段变长，随后才出现完整回答。运行时换输入不会改变这次请求。再运行一次，在接收中按停止；保留的片段不能当作完整回答。' },
      { kind: 'details', title: '为什么不只返回拼好的字符串？', text: '模型最终响应还可能包含工具调用、供应商上下文项与用量。helper 返回完整 ModelResponse，main.ts 本课只读取 output_text。后续工具循环和结构化解析会继续使用这个接口，不需要另写一套请求逻辑。' },
      { kind: 'text', text: '本课模拟器按当前请求生成回显文本，再分片送入同一执行器。它验证增量与停止流程，不代表供应商的流速或理解效果。停止按钮和总预算由脚手架执行，学习者代码不能绕过。' },
      { kind: 'check' },
    ],
  },
  {
    id: 'stream-interruption', title: '分清断流、停止与完整回答', order: 40, stage: 'S1', version: '1', checksVersion: '1', status: 'published',
    prerequisites: ['完成「边接收边显示回答」，能区分片段与完整响应'], legacyTopics: ['0.8', '4.5', '4.6'], streaming: true,
    starter: streamingProject, reference: streamingRecoveryProject, input, sampleOutput, check: 'stream-errors',
    blocks: [
      { kind: 'observe', text: '先用起点分别运行「首片段前失败」和「两片段后断流」。这两种故障由练习场景注入，不是起点本身损坏。前者没有片段，后者保留已收到的文本；两者都不应出现完整回答。' },
      { kind: 'code', version: 'starter', file: 'src/model.ts', startLine: 3, endLine: 18 },
      { kind: 'task', text: '只修改 src/model.ts：在 finally 前增加 catch，根据 text 是否为空区分 stream_start_failed 与 stream_interrupted，再抛出错误。保留原来的关闭逻辑，不把捕获异常改成返回一份“成功”回答。' },
      { kind: 'code', version: 'reference', file: 'src/model.ts', startLine: 15, endLine: 20 },
      { kind: 'diff', file: 'src/model.ts' },
      { kind: 'observe', text: '依次核对四种结果：正常完成有最终响应；首片段前失败没有文本；中途断流保留部分文本并显示失败；主动停止显示已停止。停止后等一会儿，文本不应继续增加，再次运行应能正常开始。' },
      { kind: 'text', text: '网络断开是请求没有正常结束，主动停止是使用者取消本次任务。超时则由总预算终止执行，也必须保留已收到内容。程序结束、模型响应完整和业务答案正确是不同的检查对象。' },
      { kind: 'details', title: '为什么关闭按钮不能只是隐藏结果？', text: '网页停止会终止本次 Worker 并取消模型请求；独立工程停止会终止固定执行子进程。运行标识还会拒绝迟到事件。finally 用于核心正常控制流的资源清理，强制停止和执行器故障仍由可信脚手架处理。' },
      { kind: 'task', text: '下载当前工程，在本地界面重复正常、故障和主动停止。两端都应逐段显示同一输入的内容；确认修复时请发起新运行，旧片段只作为原快照的证据。' },
      { kind: 'check' },
    ],
  },
];
