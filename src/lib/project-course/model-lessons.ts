import type { ProjectLesson } from './guide';
import { structuredAnswerProject } from './structured';

const input = '{"region":"华南","amountCents":47000,"source":"south-02"}';
const sampleOutput = { region: '华南', amountCents: 47000, source: 'south-02' };

export const modelLessons: ProjectLesson[] = [
  {
    id: 'configure-openai',
    title: '配置 OpenAI 并观察一次响应',
    order: 100,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    optional: true,
    prerequisites: ['完成「检查金额与来源字段」，能区分流式片段、最终响应与字段校验'],
    legacyTopics: ['0.4', '0.10', '10.6'],
    starter: structuredAnswerProject,
    reference: structuredAnswerProject,
    input,
    sampleOutput,
    streaming: true,
    check: 'fields',
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/model.ts', 'src/answer.ts'],
      intro: {
        summary: '本课为 E0 选修课（可跳过，不阻塞后续主线）：在不改动业务工程源码的前提下，理解宿主侧 OpenAI 真实连接边界与临时密钥隔离规则。',
        scaffoldNotice: {
          text: '本课零源码改动，业务工程继续沿用 S1 完成的 src/main.ts、src/model.ts 与 src/answer.ts。供应商地址由宿主适配器固定，临时 API Key 仅驻留在当前页面内存；无 Key 也可以直接基于模拟轨迹完成诊断。',
          anchors: [
            {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const request = buildRequest(input, instructions);',
              endSnippet: 'return { answer: parseAnswer(response.output_text) };',
            },
          ],
        },
        observe: {
          prompt: '先在模拟模式下运行一次工程，核对流式读取与字段校验链路；若有 OpenAI API Key，可在顶栏环境弹窗填入临时 Key 切换真实调用再观察一次。',
          expectedPhenomenon: '无论模拟还是真实调用，业务核心代码都不接触密钥，且返回仍须经过 streamAnswer 终结核对与 Zod 字段校验。',
          anchor: {
            target: 'reference',
            file: 'src/model.ts',
            snippet: 'const stream = adapters.stream({ ...request, stream: true });',
          },
        },
        notes: [
          {
            title: '上下文如何经过 OpenAI 适配器？',
            body: '适配器保留支持的文本、函数调用标识、推理上下文和 assistant phase，关闭远端响应存储并由工程显式回传上下文。函数参数增量不会用于提前执行工具；用量只展示服务实际返回的值，缺失则保持未知。',
          },
          {
            title: '下载成品工程后怎样在本地使用真实配置？',
            body: '本地工程的 README 与 .env.example 说明了配置步骤。密钥只由本地服务父进程从 .env 读取，隔离子进程环境为空；准备好 .env 后用 pnpm start:configured 启动即可，配置文件不会随网页工程导出。',
          },
        ],
      },
      rounds: [
        {
          question: '切换到 OpenAI 真实配置时，为什么服务地址与密钥不写入业务工程，且验收套件全绿也不能证明真实 Key 有效？',
          criteria: [
            {
              id: 'host-boundary-and-fixed-url',
              label: '宿主固定地址与密钥隔离',
              hint: '说明供应商地址由宿主适配器固定，API Key 只停留在临时配置或宿主环境，不写入业务源码。',
              anyOf: ['固定.*地址', '密钥.*隔离', '不写入.*源码', '页面内存', '宿主.*适配器', '不传.*工程'],
            },
            {
              id: 'simulated-checks-no-key-proof',
              label: '模拟验收零扣费且不验证真实 Key',
              hint: '说明验收套件固定走模拟环境、不消耗额度，也不能当作真实 Key 有效的证明。',
              anyOf: ['模拟', '零扣费', '不消耗', '不证明.*有效', '不能证明.*key'],
              allowNegated: true,
            },
          ],
          referencePrompt: '供应商地址由宿主适配器固定，API Key 只留在页面内存或本地父进程环境，不写入业务工程源码；验收套件固定走确定性模拟环境、零扣费，因此全绿不能证明真实 Key 已有效。',
          assistant: {
            intentSummary: '已确认 OpenAI 连接边界：业务源码保持零密钥、零供应商地址硬编码，真实调用与模拟验收分开承担验证职责。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/model.ts',
                  snippet: "if (chunk.value.output_text !== text) throw new Error('流式正文与最终响应不一致');",
                },
                text: '切到真实调用后，程序仍然在客户端边界执行流式正文一致性和 Zod 字段校验；真实调用失败会保留原始失败原因，不会自动回退成模拟成功。',
                simulationNote: '验收套件始终使用确定性模拟响应，不会发起真实网络请求或产生计费。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行模拟验收套件确认选修课边界',
            },
          },
        },
      ],
    },
  },
  {
    id: 'configure-deepseek',
    title: '配置 DeepSeek 并观察一次响应',
    order: 110,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    optional: true,
    prerequisites: ['完成「检查金额与来源字段」，能区分流式片段、最终响应与字段校验'],
    legacyTopics: ['0.11', '0.4'],
    starter: structuredAnswerProject,
    reference: structuredAnswerProject,
    input,
    sampleOutput,
    streaming: true,
    check: 'fields',
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/model.ts', 'src/answer.ts'],
      intro: {
        summary: '本课为 E0 选修课（可跳过，不阻塞后续主线）：在不改动业务工程源码的前提下，核对 DeepSeek 复用同一 Responses 适配器时的上下文清理与失败边界。',
        scaffoldNotice: {
          text: '本课零源码改动，继续沿用 S1 完成的业务工程源码。DeepSeek 与 OpenAI 共用同一宿主适配器契约；无 Key 学习者可直接基于模拟轨迹完成本课诊断。',
          anchors: [
            {
              target: 'reference',
              file: 'src/main.ts',
              snippet: 'const response = await streamAnswer(request, adapters);',
            },
          ],
        },
        observe: {
          prompt: '先在模拟模式下运行一次工程确认结构化输出链路；若有 DeepSeek API Key，可在顶栏环境弹窗填入临时 Key 切到真实调用观察响应与用量字段。',
          expectedPhenomenon: '业务核心代码保持不变，宿主适配器负责处理 DeepSeek 响应格式与流式片段，缺失的用量字段保持未知。',
          anchor: {
            target: 'reference',
            file: 'src/model.ts',
            snippet: 'export async function streamAnswer(request: ModelRequest, adapters: Adapters): Promise<ModelResponse> {',
          },
        },
        notes: [
          {
            title: 'DeepSeek 复用 Responses 适配器时做了哪些清理？',
            body: '当响应带有明文推理内容时，适配器会移除不能回传的加密元数据，并规范已知的 message phase；遇到无法识别的未知格式仍按错误失败，不会为了兼容放宽参数、凭据或执行范围。',
          },
          {
            title: '本地独立工程如何切换 DeepSeek？',
            body: '在导出工程的 .env 中设置 MODEL_PROVIDER=deepseek 与对应的 DEEPSEEK_API_KEY，再用 pnpm start:configured 启动，隔离子进程依然保持空环境变量。',
          },
        ],
      },
      rounds: [
        {
          question: 'DeepSeek 复用同一 Responses 适配器时，如何处理明文推理上下文和真实调用失败？',
          criteria: [
            {
              id: 'clean-reasoning-context',
              label: '清理不可回传元数据与明文推理边界',
              hint: '说明适配器在保留已知 phase 的同时会移除不可回传的加密元数据，未知格式直接报错，不放宽安全边界。',
              anyOf: ['明文推理', '推理', '加密元数据', '移除', '未知格式', 'responses'],
            },
            {
              id: 'no-fallback-to-simulated',
              label: '真实失败不自动回退为模拟成功',
              hint: '说明真实调用失败时保留失败原因和已收片段，不自动切回模拟冒充成功，且验收仍固定走模拟。',
              anyOf: ['不.*回退', '模拟成功', '保留.*原因', '零扣费', '验收.*模拟'],
              allowNegated: true,
            },
          ],
          referencePrompt: 'DeepSeek 复用同一 Responses 适配器，遇到明文推理时会移除不能回传的加密元数据，遇到未知格式直接失败；真实调用失败只保留真实错误和已收片段，不会自动回退成模拟成功，正式验收仍固定走模拟环境。',
          assistant: {
            intentSummary: '已确认 DeepSeek 适配边界：供应商协议差异收敛在宿主层，真实失败保留原始错误而不回退模拟成功。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/model.ts',
                  snippet: "const stage = text ? 'stream_interrupted' : 'stream_start_failed';",
                  endSnippet: "throw new Error(stage + '：' + (error instanceof Error ? error.message : String(error)));",
                },
                text: '无论是 DeepSeek 还是 OpenAI，流式中断与格式异常都会保留明确错误分类，不会被静默转换成模拟成功。',
                simulationNote: '本课行为验收固定使用确定性模拟响应，零扣费，不验证真实账户余额或密钥权限。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行模拟验收套件完成选修核对',
            },
          },
        },
      ],
    },
  },
  {
    id: 'model-failure-evidence',
    title: '根据模型失败证据决定下一步',
    order: 120,
    stage: 'S1',
    version: '2',
    checksVersion: '1',
    status: 'published',
    modelErrors: true,
    prerequisites: ['完成「分清断流、停止与完整回答」与字段校验；无需真实模型配置'],
    legacyTopics: ['4.2', '4.3', '4.4', '4.5', '4.12'],
    starter: structuredAnswerProject,
    reference: structuredAnswerProject,
    input,
    sampleOutput,
    streaming: true,
    check: 'model-errors',
    conversation: {
      mode: 'diagnostic',
      promptScaffold: 'guided',
      relatedFiles: ['src/main.ts', 'src/model.ts', 'src/answer.ts'],
      intro: {
        summary: '本课零源码改动，通过 10 类模拟模型故障观察宿主边界返回的安全错误证据，建立「配置排查」与「预算内限流等待」的分流判断。',
        scaffoldNotice: {
          text: '业务工程继续沿用 S1 完整实现，本课不改源码；10 类模型故障由运行栏的模拟故障下拉胶囊注入，不访问真实供应商。有限自动退避重试会在 S8 展开，本阶段只根据证据决定下一步动作。',
          anchors: [
            {
              target: 'reference',
              file: 'src/model.ts',
              snippet: "const stage = text ? 'stream_interrupted' : 'stream_start_failed';",
              endSnippet: "throw new Error(stage + '：' + (error instanceof Error ? error.message : String(error)));",
            },
          ],
        },
        observe: {
          prompt: '先用正常场景运行一次，再切换到「认证失败」「权限不足」或「余额不足」场景运行，对照错误码、源码定位和实际请求次数。',
          expectedPhenomenon: '每次故障只发起 1 次模型请求即终止，返回脱敏后的安全错误码与源码位置，没有伪造最终回答或额外重试。',
          presetScenarioId: 'model-authentication',
          anchor: {
            target: 'reference',
            file: 'src/model.ts',
            snippet: 'const chunk = await stream.next();',
          },
        },
        notes: [
          {
            title: '重试、修复与切回模拟运行有什么区别？',
            body: '重试是用相同输入再次发起请求；修复是先更正配置或代码再运行。切回模拟会开始一次新的模拟运行并覆盖当前结果区，模拟成功不能证明前一次真实配置已经修好。',
          },
          {
            title: '为什么不直接透传上游原始报错？',
            body: '真实供应商的原始响应可能夹带密钥片段或内部堆栈，因此宿主边界统一收敛为 8 类安全错误码、可用等待建议与工程源码位置。',
          },
        ],
      },
      rounds: [
        {
          question: '第 1 轮诊断：观察认证（authentication）、权限（permission）和余额不足（balance）三类失败后，为什么当前任务必须停止并排查配置，而不是重复相同请求？',
          criteria: [
            {
              id: 'stop-and-check-config',
              label: '停机排查配置或账户条件',
              hint: '指出这三类错误属于凭据、权限或账户状态问题，需要停止当前任务并检查配置或账户。',
              anyOf: ['排查配置', '检查配置', '账户', '停止', '凭据', '权限'],
            },
            {
              id: 'no-blind-retry',
              label: '不重复发起相同请求',
              hint: '明确指出不能靠重复发送相同请求解决，且轨迹中只有 1 次模型请求。',
              anyOf: ['不.*重复', '不.*重试', '一次请求', '1 次'],
              allowNegated: true,
            },
          ],
          referencePrompt: '认证、权限和余额不足属于配置与账户条件错误，必须停止当前任务去排查配置或账户状态，不能重复发送相同请求。',
          assistant: {
            intentSummary: '第 1 轮结论已对齐：认证、权限和余额不足在外部配置修好前重试必败，应保留单次请求证据并停止当前任务。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/model.ts',
                  snippet: '} catch (error) {',
                  endSnippet: "throw new Error(stage + '：' + (error instanceof Error ? error.message : String(error)));",
                },
                text: '这三类失败都发生在首片段前，轨迹仅记录 1 次 model-request，没有 model-response 或 final 事件。',
                simulationNote: '下一轮请切换 4 个限流场景（100ms、5000ms、6000ms 与未知时长），对比在剩余时间 5000ms 下的等待建议差异。',
              },
            ],
            nextAction: {
              kind: 'switch-scenario',
              label: '切到「限流 6000ms」场景对照 5000ms 剩余预算',
              scenarioId: 'model-rate-limit-long',
            },
          },
        },
        {
          question: '第 2 轮诊断：在剩余时间 5000ms 的条件下，对照限流 100ms、5000ms、6000ms 与未知时长，以及超时/断网/格式错误，应该如何决定下一步？',
          criteria: [
            {
              id: 'compare-5000ms-budget',
              label: '按 5000ms 剩余预算分界',
              hint: '指出等待时长等于或超过 5000ms 剩余时间时本次必须结束，未知等待时长不能猜测。',
              anyOf: ['5000', '剩余.*时间', '余量', '超过.*预算', '不猜测'],
            },
            {
              id: 'manual-wait-no-auto-retry',
              label: '短等待仅手动建议且不自动重试',
              hint: '指出 100ms 等短等待也只给手动等待建议、本阶段不自动重试；超时/断网/格式错误需看底层错误码并保留已有内容。',
              anyOf: ['手动等待', '不自动重试', '100', '错误码', '保留.*内容'],
              allowNegated: true,
            },
          ],
          referencePrompt: '在剩余时间 5000ms 下，建议等待达到 5000ms 或 6000ms 时本次必须结束，未知等待时长不能猜测；100ms 短等待也只给出手动等待建议且本阶段不自动重试。超时、断网和格式错误要看底层错误码并保留已有内容。',
          assistant: {
            intentSummary: '第 2 轮结论已对齐：5000ms 剩余预算决定能否等待，未知时长不猜测，本阶段不执行隐式自动重试。',
            callouts: [
              {
                anchor: {
                  target: 'reference',
                  file: 'src/model.ts',
                  snippet: "const stage = text ? 'stream_interrupted' : 'stream_start_failed';",
                },
                text: '排查超时、断网和响应格式错误时要结合模型边界错误码，不要只看外层的流开始失败前缀；主动停止则属于用户取消，与网络故障不同。',
                simulationNote: '10 类故障场景均在本地模拟触发，无需真实 API Key；自动退避与人工交接会在 S8 实现。',
              },
            ],
            nextAction: {
              kind: 'run-checks',
              label: '运行验收套件核对全部 10 类模型失败证据',
            },
          },
        },
      ],
    },
  },
];
