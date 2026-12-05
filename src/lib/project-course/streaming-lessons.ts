import type { ProjectLesson } from './guide';
import {
  streamingStarter,
  streamingProject,
  streamingRecoveryInitialProject,
  streamingRecoveryProject,
} from './streaming';

const streamInput = '请逐项说明这条记录的地区、月份、金额和来源：华南 2026-02 销售额 47000 分，来源 south-02。';
const interruptionInput = '把这条记录整理成一段完整说明：华南 2026-02 销售额 47000 分，来源 south-02。';
const sampleOutputFor = (value: string) => `模拟回答：${value}\n收到的指令：你是业务助理，只根据给定记录，用列表回答。`;

export const streamingLessons: ProjectLesson[] = [
  {
    id: 'stream-text',
    title: '边接收边显示回答',
    order: 30,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「把指令与本次输入分开」，能读取模型请求与返回'],
    legacyTopics: ['0.8'],
    streaming: true,
    starter: streamingStarter,
    reference: streamingProject,
    input: streamInput,
    sampleOutput: sampleOutputFor(streamInput),
    check: 'streaming',
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/contracts.ts', 'src/main.ts'],
      intro: {
        summary: '本课将模型辅助模块 src/model.ts 改为消费流式迭代器，在接收文本片段的同时校验最终正文一致性并确保关闭流。',
        scaffoldNotice: {
          text: '练习起点已在 src/contracts.ts 声明 adapters.stream 异步迭代器，并把 src/main.ts 接到 streamAnswer。本课只修改 src/model.ts，流式断流与停止的故障分类在进阶课「分清断流、停止与完整回答」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/contracts.ts',
              snippet: 'stream(request: ModelRequest): AsyncIterator<string, ModelResponse>;',
            },
            {
              target: 'starter',
              file: 'src/main.ts',
              snippet: 'const response = await streamAnswer({ input, instructions, max_output_tokens: 512 }, adapters);',
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点，观察输出面板与执行轨迹，确认当前仍是一次性等待完整响应。',
          expectedPhenomenon: 'streamAnswer 内部直接调用 adapters.model，执行轨迹中只有 model-response，没有 text-delta 片段。',
          anchor: {
            target: 'starter',
            file: 'src/model.ts',
            snippet: 'return adapters.model(request);',
          },
        },
        notes: [
          {
            title: '为什么 streamAnswer 返回完整 ModelResponse，而不是只返回拼好的字符串？',
            body: '最终响应除了 output_text，还承载后续工具调用项、供应商上下文和用量统计。统一返回 ModelResponse 后，S2 的工具循环和 S1 的结构化解析都可以复用同一个辅助函数。',
          },
        ],
      },
      criteria: [
        {
          id: 'consume-stream',
          label: '开启 stream 并迭代片段',
          hint: '调用 adapters.stream({ ...request, stream: true })，循环读取 next() 累加文本片段。',
          anyOf: ['adapters.stream', 'stream.*true', 'next', '逐段', '流式.*迭代'],
        },
        {
          id: 'verify-final-text',
          label: '核对正文一致并返回完整响应',
          hint: '在 chunk.done 为 true 时核对 chunk.value.output_text 与拼接文本一致，再返回 chunk.value。',
          anyOf: ['output_text', '一致', '完整响应', 'modelresponse', 'chunk.done'],
        },
        {
          id: 'finally-close',
          label: '在 finally 清理迭代器',
          hint: '使用 try/finally 调用 stream.return?.()，确保正常结束或异常退出都能关闭流。',
          anyOf: ['finally', 'stream.return', '关闭.*流', '清理.*迭代'],
        },
      ],
      referencePrompt: '修改 src/model.ts 的 streamAnswer：调用 adapters.stream({ ...request, stream: true }) 逐段读取并拼接文本，chunk.done 为 true 时校验 chunk.value.output_text 与已拼接正文一致后返回完整 ModelResponse，并在 finally 中调用 stream.return?.() 清理流。',
      assistant: {
        intentSummary: '已将 src/model.ts 切换为异步流式读取，补齐终结正文核对与 finally 清理。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/model.ts',
              snippet: 'const stream = adapters.stream({ ...request, stream: true });',
              endSnippet: 'text += chunk.value;',
            },
            text: '循环持续拉取 text-delta 片段并累加到 text，在 done 为 true 前不会把半截片段当作最终答案。',
            simulationNote: '模拟器按当前请求生成回显文本并切片推送，用于验证增量显示与主动停止，不代表真实供应商的吐字速度。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/model.ts',
              snippet: "if (chunk.value.output_text !== text) throw new Error('流式正文与最终响应不一致');",
              endSnippet: 'return chunk.value;',
            },
            text: '程序在收尾时核对累积片段与最终 output_text 是否一致，避免静默吞掉丢片或错位响应。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/model.ts',
              snippet: '} finally {',
              endSnippet: 'await stream.return?.();',
            },
            text: 'finally 保证正常完成和异常中断都会释放迭代器；主动停止按钮与总运行预算仍由宿主脚手架强制执行。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对流式增量与主动停止',
        },
      },
    },
  },
  {
    id: 'stream-interruption',
    title: '分清断流、停止与完整回答',
    order: 40,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    prerequisites: ['完成「边接收边显示回答」，能区分片段与完整响应'],
    legacyTopics: ['0.8', '4.5', '4.6'],
    streaming: true,
    starter: streamingProject,
    reference: streamingRecoveryProject,
    input: interruptionInput,
    sampleOutput: sampleOutputFor(interruptionInput),
    check: 'stream-errors',
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/contracts.ts'],
      intermediate: streamingRecoveryInitialProject,
      intro: {
        summary: '本课在 src/model.ts 中区分流式请求的两个失败阶段：未收到任何片段前的启动失败，与已收到部分文本后的中途断流。',
        scaffoldNotice: {
          text: 'src/main.ts、src/contracts.ts 与流式迭代框架已就绪，本课只修改 src/model.ts。主动停止由宿主中止 Worker 并拒绝迟到片段，后续重试策略会在 S8 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/model.ts',
              snippet: 'export async function streamAnswer(request: ModelRequest, adapters: Adapters): Promise<ModelResponse> {',
              endSnippet: 'await stream.return?.();',
            },
          ],
        },
        observe: {
          prompt: '先切换到「首片段前失败」或「两片段后断流」模拟场景运行练习起点，观察原始报错是否标明了失败阶段。',
          expectedPhenomenon: '起点没有在 streamAnswer 内分类异常，只抛出底层断线消息，调用方无法区分是否已收到过部分片段。',
          presetScenarioId: 'stream-interrupted',
          anchor: {
            target: 'starter',
            file: 'src/model.ts',
            snippet: '} finally {',
          },
        },
        notes: [
          {
            title: '为什么主动停止不能只是隐藏界面结果？',
            body: '网页端停止会中止当前 Worker 并取消上游请求，独立工程会终止执行子进程，并通过运行标识拒绝迟到事件。finally 负责正常控制流的资源关闭，强制中止仍由可信宿主执行。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'catch-and-rethrow',
            label: '捕获流异常并继续抛出',
            hint: '在 finally 前增加 catch 分支，标注错误原因后继续抛出，不能吞掉异常冒充成功。',
            anyOf: ['catch', '捕获', 'stream_interrupted', '断流', '抛出.*错误'],
          },
          {
            id: 'keep-finally',
            label: '保留 finally 清理流',
            hint: '保留原有 finally 里的 stream.return?.() 关闭逻辑。',
            anyOf: ['finally', '清理', '关闭.*流', 'return'],
          },
        ],
        partialPrompt: '在 src/model.ts 的 finally 前加上 catch，把流异常标记为 stream_interrupted 后重新抛出，并保留 finally 里的流清理。',
        intermediateAssistant: {
          intentSummary: '已在 src/model.ts 添加 catch 分支并生成初版快照，但所有流失败目前都会被统一记作 stream_interrupted。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/model.ts',
                snippet: '} catch (error) {',
                endSnippet: "throw new Error('stream_interrupted：' + (error instanceof Error ? error.message : String(error)));",
              },
              text: '初版捕获并重新抛出了错误，没有伪造成功回答，但尚未检查 text 是否为空。',
              simulationNote: '请切换「首片段前失败」场景或运行验收套件，观察未收到任何片段时被误报成中途断流的现象。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「首片段前失败」运行并暴露错误分类混淆',
            scenarioId: 'stream-start-failure',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'distinguish-start-vs-interrupted',
            label: '按 text 是否为空区分两类错误',
            hint: '当 text 为空时标为 stream_start_failed，已收到片段时才标为 stream_interrupted。',
            anyOf: ['stream_start_failed', '首片段', 'text.*空', '区分.*阶段', '是否.*收到.*片段'],
          },
        ],
        referencePrompt: '根据已拼接的 text 是否为空区分阶段：未收到任何片段时抛出 stream_start_failed，已收到片段后断流才抛出 stream_interrupted。',
        fullReferencePrompt: '在 src/model.ts 的 finally 前增加 catch，按已拼接的 text 是否为空区分 stream_start_failed 和 stream_interrupted 并重新抛出错误，保留 finally 里的 stream.return?.() 清理逻辑。',
        fastForwardNote: '你在首轮就已经明确按 text 是否为空区分了 stream_start_failed 与 stream_interrupted，这里直接生成完整参考实现。若漏掉这项区分，首片段前就断开的请求会被误记成中途断流，干扰排查。',
        finalAssistant: {
          intentSummary: '已按 text 是否为空区分 stream_start_failed 与 stream_interrupted，并保留原有 finally 资源释放。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/model.ts',
                snippet: "const stage = text ? 'stream_interrupted' : 'stream_start_failed';",
                endSnippet: "throw new Error(stage + '：' + (error instanceof Error ? error.message : String(error)));",
              },
              text: '程序依据已接收文本状态给出确定的阶段前缀：0 片段对应启动失败，已有片段对应中途断流，二者都不会产出最终响应。',
              simulationNote: '「首片段前失败」与「两片段后断流」均由模拟场景注入，用于核对失败证据保留与不伪造完整回答。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对四种流式结果',
          },
        },
      },
    },
  },
];
