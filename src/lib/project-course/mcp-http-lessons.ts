import type { ProjectLesson } from './guide';
import {
  mcpHttpStarter,
  mcpHttpProject,
  mcpProtocolStarter,
  mcpProtocolProject,
  mcpConnectionInitialProject,
  mcpConnectionProject,
  mcpScopeStarter,
  mcpScopeInitialProject,
  mcpScopeProject,
  mcpHttpChallengeStarter,
} from './mcp-http-projects';

const answer = {
  answer: '已根据查询事实组织说明，金额单位为分。',
  facts: [
    {
      status: 'found',
      amountCents: 180000,
      rowIds: ['s5', 's6'],
      filters: { month: '2026-10', region: '华东' },
      dataset: 'course-sales-v1',
      unit: '分',
    },
  ],
  errors: [],
};

const common = {
  stage: 'S6',
  version: '3',
  checksVersion: '2',
  status: 'published' as const,
  mcp: true,
  mcpHttp: true,
  streaming: true,
  input: '2026-10 华东销售额',
  sampleOutput: answer,
  sampleResult: answer,
};

export const mcpHttpLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'connect-mcp-http',
    title: '用 HTTP 连接同一查询服务',
    order: 900,
    check: 'mcp-http-lifecycle',
    starter: mcpHttpStarter,
    reference: mcpHttpProject,
    prerequisites: ['完成「修复参数转发，再下载运行服务」，能核对初始化、发现、调用和关闭'],
    legacyTopics: ['6.3', '6.4', '6.7', '6.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/queries.ts', 'src/mcp-mode.ts'],
      intro: {
        summary: '本课把 MCP 传输方式切换到 Streamable HTTP，并在连接结束时先显式终止服务端 HTTP 会话，再关闭客户端连接。',
        scaffoldNotice: {
          text: '练习起点已新增 src/mcp-transport.ts（默认 stdio），并保留前一课完整的 withQueries、会话追问、偏好、报告审批和持久任务。本课只修改 src/mcp-transport.ts 与 src/mcp-client.ts；协议错误分类、断线处理和外部结果范围绑定在后三课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-transport.ts',
              snippet: "export const mcpTransport: 'stdio' | 'http' = 'stdio';",
            },
          ],
        },
        observe: {
          prompt: '先运行练习起点查询 2026-10 华东销售额，核对金额（180000 分，s5、s6）以及结束时的 MCP 状态操作。',
          expectedPhenomenon: '起点按 stdio 初始化且结束时只调用 close，没有传出 http 传输选择，也没有先发 terminate。',
          anchor: {
            target: 'starter',
            file: 'src/mcp-client.ts',
            snippet: "  await adapters.mcp({ method: 'close' });",
          },
        },
        notes: [
          {
            title: '为什么 HTTP 模式在 close 之前必须显式调用 terminate？',
            body: 'MCP SDK 的 close() 只关闭客户端连接，不会发送 HTTP DELETE。显式调用 terminate 对应 SDK 的 terminateSession() 与 DELETE 请求，用来确认服务端会话已清理；如果服务端返回 405，课程适配会报告 mcp_termination，不会当作确认删除。',
          },
          {
            title: '网页模拟与本地独立包的 HTTP 传输有什么区别？',
            body: '网页内继续使用 SDK 内存协议模拟；下载工程后执行 pnpm install && pnpm start 会启动监听本机端口 /mcp 的真实 Streamable HTTP 服务。临时传输授权值留在宿主进程，不进入源码或模型上下文。',
          },
        ],
      },
      criteria: [
        {
          id: 'select-http-transport',
          label: '切换为 http 并在 initialize 传入传输类型',
          hint: '把 src/mcp-transport.ts 的 mcpTransport 设为 http，在 src/mcp-client.ts 导入它并传给 initialize 请求，同时让连接 Schema 接受 http。',
          anyOf: ['mcptransport', 'mcp-transport', 'http', 'initialize.*transport'],
        },
        {
          id: 'terminate-before-close',
          label: 'HTTP 结束时先 terminate 再在 finally 中 close',
          hint: '在 closeMcp 中，当 mcpTransport 为 http 时先请求 terminate，并把 close 放进 finally 确保即使终止失败也会关闭连接。',
          anyOf: ['terminate', 'finally.*close', '终止.*关闭', 'delete'],
        },
      ],
      referencePrompt: '把 src/mcp-transport.ts 的 mcpTransport 改为 http；在 src/mcp-client.ts 导入 mcpTransport，initializeMcp 的连接 Schema 接受 memory/stdio/http 并在 initialize 请求带上 transport: mcpTransport；把 closeMcp 改为在 try 中判断 mcpTransport === "http" 时先调用 terminate，并在 finally 中调用 close。',
      assistant: {
        intentSummary: '已将传输选择切为 http，并在 src/mcp-client.ts 补齐初始化传输协商与先 terminate 后 close 的关闭顺序。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-transport.ts',
              snippet: "export const mcpTransport: 'stdio' | 'http' = 'http';",
            },
            text: '传输方式集中在 mcp-transport.ts 声明，只在下一次运行生效，连接中途不会切换目标。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-client.ts',
              snippet: "  const connection = z.object({ transport: z.enum(['memory', 'stdio', 'http']), capabilities: z.object({ tools: z.object({}).passthrough() }) }).passthrough();",
              endSnippet: "  return connection.parse(await adapters.mcp({ method: 'initialize', transport: mcpTransport }));",
            },
            text: '初始化时只向宿主声明 stdio 或 http，不允许学习者核心指定任意 URL 或凭据，服务地址由宿主固定。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-client.ts',
              snippet: "  try {\n    if (mcpTransport === 'http') await adapters.mcp({ method: 'terminate' });\n  } finally { await adapters.mcp({ method: 'close' }); }",
            },
            text: 'HTTP 模式先发 terminate 请求删除服务端会话，再在 finally 中关闭客户端连接与宿主资源；stdio 没有 HTTP 会话，只执行 close。',
            simulationNote: '下载工程在本地运行 pnpm start 可验证真实 Streamable HTTP 服务，切回 stdio 重跑会得到同一组事实。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 HTTP 传输与先 terminate 后 close',
        },
      },
    },
  },
  {
    ...common,
    id: 'classify-mcp-errors',
    title: '分清协议错误与工具失败',
    order: 910,
    check: 'mcp-http-errors',
    starter: mcpProtocolStarter,
    reference: mcpProtocolProject,
    prerequisites: ['完成「用 HTTP 连接同一查询服务」，能找到同 id 的协议请求和响应'],
    legacyTopics: ['6.2', '6.5', '6.9'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/mcp-errors.ts', 'src/mcp-client.ts', 'src/mcp-result.ts'],
      intro: {
        summary: '本课在 src/tools.ts 的 dispatch 中接入 classifyToolError，把服务端返回的 JSON-RPC 协议错误保留为 mcp_protocol，与工具执行失败 data_unavailable 明确区分。',
        scaffoldNotice: {
          text: '练习起点已提供 src/mcp-errors.ts 的 classifyToolError，收录了 invalid_result、comparison_scope、mcp_protocol 等安全错误码白名单。本课只修改 src/tools.ts；断线、超时与取消错误在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-errors.ts',
              snippet: 'export function classifyToolError(error: unknown): string {',
              endSnippet: "  return known.find(code => error.message === code || error.message.startsWith(code + '：')) ?? 'data_unavailable';",
            },
          ],
        },
        observe: {
          prompt: '先切换到「服务返回 JSON-RPC error」场景运行练习起点，再对比「工具执行失败」场景的错误码。',
          expectedPhenomenon: '虽然原始协议消息中前者带有 JSON-RPC error.code，后者在 result 中带 isError: true，但起点在 dispatch 的 catch 里把两者都归成了 data_unavailable。',
          presetScenarioId: 'mcp-protocol-error',
          anchor: {
            target: 'starter',
            file: 'src/tools.ts',
            snippet: "  } catch (error) { return { callId, result: { ok: false, code: error instanceof Error && error.message.startsWith('invalid_result：') ? 'invalid_result' : error instanceof Error && error.message === 'comparison_scope' ? 'comparison_scope' : 'data_unavailable' } }; }",
          },
        },
        notes: [
          {
            title: '为什么只认白名单里的错误码，不直接透传异常全文？',
            body: '外部服务或协议栈的原始异常可能夹带内部堆栈或不受信任的文本。classifyToolError 只把前缀命中白名单的错误映射为固定短码，未知异常统一回落为 data_unavailable，防止原始外部报错被当成模型指令。',
          },
        ],
      },
      criteria: [
        {
          id: 'import-classify-tool-error',
          label: '在 tools.ts 导入并调用 classifyToolError',
          hint: '从 src/mcp-errors.ts 导入 classifyToolError，替换 dispatch 中 catch 分支的手写错误码判断。',
          anyOf: ['classifytoolerror', 'mcp-errors', 'tools.ts', 'dispatch'],
        },
        {
          id: 'distinguish-protocol-and-tool-error',
          label: '保留 mcp_protocol 与 data_unavailable 区分并保留 callId',
          hint: '确保 JSON-RPC error 保留为 mcp_protocol、工具失败保持 data_unavailable、invalid_result 与 comparison_scope 不丢，且失败回执继续绑定原 callId。',
          anyOf: ['mcp_protocol', '协议错误', 'data_unavailable', 'callid', '错误分类'],
        },
      ],
      referencePrompt: '修改 src/tools.ts：导入 src/mcp-errors.ts 的 classifyToolError，把 dispatch 的 catch 分支改为返回 { callId, result: { ok: false, code: classifyToolError(error) } }，保留协议错误 mcp_protocol、工具失败 data_unavailable 以及原有的参数校验与事实 Map。',
      assistant: {
        intentSummary: '已在 src/tools.ts 的 dispatch 接入 classifyToolError，统一通过安全白名单区分协议错误与工具失败。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/tools.ts',
              snippet: '  } catch (error) { return { callId, result: { ok: false, code: classifyToolError(error) } }; }',
            },
            text: 'dispatch 捕获异常后由 classifyToolError 提取已知短码，保持原 callId 配对；JSON-RPC error 归为 mcp_protocol，工具 isError 保持 data_unavailable，不会用空集 empty 掩盖失败。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-errors.ts',
              snippet: "  return known.find(code => error.message === code || error.message.startsWith(code + '：')) ?? 'data_unavailable';",
            },
            text: '程序只传递受控错误码，不把外部异常全文送入模型上下文；权限、目标和终止错误常量也已就绪，将在后两课验证。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对 mcp_protocol 与 data_unavailable 分类',
        },
      },
    },
  },
  {
    ...common,
    id: 'end-mcp-connection',
    title: '断线后结束本次连接',
    order: 920,
    check: 'mcp-http-connection',
    starter: mcpProtocolProject,
    reference: mcpConnectionProject,
    prerequisites: ['完成「分清协议错误与工具失败」，能保留不同失败原因并定位对应调用'],
    legacyTopics: ['6.7', '6.8', '6.9', '10.8'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/tools.ts', 'src/queries.ts'],
      intermediate: mcpConnectionInitialProject,
      intro: {
        summary: '本课扩展连接相关错误码，并在 src/mcp-client.ts 维护本次执行内的连接可用标记，确保断线后不误发 terminate 覆盖原错误，且 finally 仍完成关闭清理。',
        scaffoldNotice: {
          text: '练习起点已在 src/tools.ts 接入 classifyToolError，在 src/mcp-client.ts 实现先 terminate 后 close。本课只修改 src/mcp-errors.ts 与 src/mcp-client.ts；请求参数与外部结果范围绑定在下一课展开，有限退避重试在 S8 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-errors.ts',
              snippet: "const known = ['invalid_result', 'comparison_scope', 'mcp_protocol', 'mcp_permission', 'mcp_denied', 'mcp_request', 'mcp_target', 'mcp_termination'];",
            },
          ],
        },
        observe: {
          prompt: '先切换到「查询后连接中断」场景运行练习起点，观察原来的断线错误发生了什么。',
          expectedPhenomenon: '起点既未识别 mcp_connection 错误码，又在收尾时对已断开的 HTTP 连接继续请求 terminate，导致关闭异常盖住了原始断线原因。',
          presetScenarioId: 'mcp-disconnect',
          anchor: {
            target: 'starter',
            file: 'src/mcp-client.ts',
            snippet: "  try {\n    if (mcpTransport === 'http') await adapters.mcp({ method: 'terminate' });\n  } finally { await adapters.mcp({ method: 'close' }); }",
          },
        },
        notes: [
          {
            title: 'available 标记应该存进会话或任务状态吗？',
            body: '不能。available 只活在当前这一次执行的内存中，SDK 连接对象和 HTTP 会话标识都不能写入业务会话或任务检查点。下一次查询需要重新初始化和发现工具。',
          },
          {
            title: '等待超时与主动停止有什么区别？',
            body: '「服务等待超过预算」会触及时间上限以 limited 结束，主动停止会以 stopped 结束；两者都不会产生迟到的成功事实或最终回答。如果是在成功查询后停止等待终答，已取得的事实会保留，未完成文字不会当作最终回答。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'add-connection-error-codes',
            label: '在 mcp-errors.ts 补齐 4 类连接错误码',
            hint: '在 src/mcp-errors.ts 的 known 列表中补入 mcp_connection、mcp_timeout、mcp_stopped 与 mcp_closed。',
            anyOf: ['mcp_connection', 'mcp_timeout', 'mcp_stopped', 'mcp_closed', '连接.*错误码'],
          },
          {
            id: 'track-available-flag',
            label: '在 mcp-client.ts 用 available 控制 terminate 与 close',
            hint: '在 src/mcp-client.ts 增加模块内 available 状态：initializeMcp 成功后设为 true，closeMcp 仅在 http 且 available 为 true 时调用 terminate，finally 中置 false 并执行 close。',
            anyOf: ['available', '可用.*状态', 'closemcp.*terminate', 'finally.*close'],
          },
        ],
        partialPrompt: '在 src/mcp-errors.ts 的 known 中补入 mcp_connection、mcp_timeout、mcp_stopped 和 mcp_closed；在 src/mcp-client.ts 增加 let available = false，initializeMcp 成功后设为 true，closeMcp 仅在 mcpTransport === "http" && available 时调用 terminate，finally 中把 available 复位为 false 并执行 close。',
        intermediateAssistant: {
          intentSummary: '已补齐 4 类连接错误码并在初始化与关闭处接入 available，生成初版快照，但 queryMcp 捕获断线异常时还未把 available 置为 false。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/mcp-client.ts',
                snippet: "export async function queryMcp(adapters: Adapters, args: unknown) {\n  const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });\n  return parseMcpResult(value);\n}",
              },
              text: '工具调用中途断线时，queryMcp 直接抛出异常而没有更新 available，导致外层 finally 里的 closeMcp 误以为连接仍然可用。',
              simulationNote: '请切换到「查询后连接中断」场景运行，观察 closeMcp 继续发送 terminate 后覆盖掉原本的 mcp_connection 回执。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/mcp-errors.ts',
                snippet: "const known = ['invalid_result', 'comparison_scope', 'mcp_protocol', 'mcp_permission', 'mcp_denied', 'mcp_request', 'mcp_target', 'mcp_termination', 'mcp_connection', 'mcp_timeout', 'mcp_stopped', 'mcp_closed'];",
              },
              text: '错误码白名单已完整覆盖断线、超时、停止与已关闭四类连接状态。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「查询后连接中断」复现 terminate 覆盖原错误',
            scenarioId: 'mcp-disconnect',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'mark-unavailable-on-disconnect',
            label: '在 queryMcp 捕获断线/已关时将 available 置为 false',
            hint: '在 src/mcp-client.ts 的 queryMcp 中用 try/catch 捕获异常，借助 classifyToolError 判断属于 mcp_connection 或 mcp_closed 时先把 available 设为 false 再重新抛出。',
            anyOf: ['querymcp', 'classifytoolerror', '捕获.*断线', '断线.*false', '已关.*false', 'catch.*available'],
          },
        ],
        referencePrompt: '修改 src/mcp-client.ts 的 queryMcp：导入 classifyToolError 并用 try/catch 包住 tools/call 与 parseMcpResult，捕获到 mcp_connection 或 mcp_closed 时把 available 置为 false 再重新抛出，让 closeMcp 跳过 terminate 直接执行 close。',
        fullReferencePrompt: '在 src/mcp-errors.ts 补齐 mcp_connection、mcp_timeout、mcp_stopped、mcp_closed；在 src/mcp-client.ts 用 let available = false 跟踪连接可用状态，initializeMcp 成功后设为 true，queryMcp 捕获异常时通过 classifyToolError 识别 mcp_connection 或 mcp_closed 并把 available 设为 false 后重抛，closeMcp 仅在 mcpTransport === "http" && available 时发 terminate，finally 复位 available 并执行 close。',
        fastForwardNote: '首轮提示词已经同时覆盖 4 类连接错误码、available 生命周期以及 queryMcp 断线置 false，直接生成完整参考实现。若漏掉 queryMcp 里的断线捕获，收尾时的 terminate 会覆盖原始 mcp_connection 错误。',
        finalAssistant: {
          intentSummary: '已在 queryMcp 的 catch 中识别断线与已关闭状态并及时置 available = false，收尾时保留原断线回执并照常关闭资源。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/mcp-client.ts',
                snippet: "  } catch (error) {\n    if (['mcp_connection', 'mcp_closed'].includes(classifyToolError(error))) available = false;\n    throw error;\n  }",
              },
              text: '一旦 tools/call 收到 mcp_connection 或 mcp_closed，程序立刻把 available 置为 false 并原样抛出，不再宣称 HTTP DELETE 终止成功。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/mcp-client.ts',
                snippet: "  try {\n    if (mcpTransport === 'http' && available) await adapters.mcp({ method: 'terminate' });\n  } finally { available = false; await adapters.mcp({ method: 'close' }); }",
              },
              text: 'closeMcp 只在连接仍可用时发 terminate，但无论成功还是断线，finally 都会复位状态并执行 close 清理本次资源。',
              simulationNote: '验收套件会依次校验断线（mcp-disconnect）、超时（mcp-slow-query）以及成功查询后主动停止终答（loop-slow-final）三条边界。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对断线保留错误、超时预算与停止边界',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'bound-mcp-data',
    title: '核对外部事实与服务授权范围',
    order: 930,
    check: 'mcp-http-scope',
    starter: mcpScopeStarter,
    reference: mcpScopeProject,
    prerequisites: ['完成「断线后结束本次连接」，能保留不同失败原因并正确收尾'],
    legacyTopics: ['4.8', '6.4', '6.5', '6.10', '10.1', '10.2', '10.3', '10.4', '10.5', '10.6', '10.7', '10.8'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/mcp-scope.ts', 'src/tools.ts'],
      intermediate: mcpScopeInitialProject,
      intro: {
        summary: '本课在 src/mcp-client.ts 补齐调用前参数校验与返回后范围/数据集核对，把外部工具返回绑定到本次查询条件与当前捕获的数据集。',
        scaffoldNotice: {
          text: '练习起点已提供 src/mcp-scope.ts 的 verifyMcpFact（核对 fact.dataset 与当前数据、fact.filters 与实际 query），宿主服务也已限定仅授权 2026-09/10 且仅开放只读 query_sales。本课只修改 src/mcp-client.ts 与 src/mcp-errors.ts；抗注入下的部分成功报告会在 S8 展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-scope.ts',
              snippet: 'export function verifyMcpFact(fact: z.infer<typeof queryFactSchema>, query: z.infer<typeof querySchema>, data: unknown) {',
              endSnippet: "  if (JSON.stringify(fact.filters) !== JSON.stringify(query)) throw new Error('invalid_result：返回范围与实际请求不符');",
            },
          ],
        },
        observe: {
          prompt: '先切换到「返回另一地区的合法结构」或「返回另一数据集」场景运行练习起点，观察字段类型合法的假事实是否被接收。',
          expectedPhenomenon: '起点只做了 JSON 解码和字段 Schema 校验，虽然金额与字段类型看起来都正常，但跨地区和跨数据集的伪造结果被当作有效事实放行了。',
          presetScenarioId: 'mcp-wrong-scope',
          anchor: {
            target: 'starter',
            file: 'src/mcp-client.ts',
            snippet: "    const value = await adapters.mcp({ method: 'tools/call', params: { name: 'query_sales', arguments: args } });\n    return parseMcpResult(value);",
          },
        },
        notes: [
          {
            title: '为什么合法格式的 2026-11 会返回 mcp_permission，而不是 empty？',
            body: '2026-11 格式符合 YYYY-MM，应用层放行后由课程 MCP 服务按授权范围（仅授权 2026-09 与 2026-10）拒绝并返回 mcp_permission。越权拒绝和查无数据（empty）是两类不同结论，不能混淆。',
          },
          {
            title: '文档投毒、网页投毒与工具描述越权在哪一层被挡住？',
            body: '工具名白名单、参数 Schema、服务端授权月份、返回结构校验和范围/数据集绑定各管一层。外部资料和工具描述只能作为数据传递，不能扩展工具列表或改写授权；即使模拟模型受诱导调用 delete_sales 或 2026-11，也会在对应层返回 unknown_tool 或 mcp_permission。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'validate-args-with-query-schema',
            label: '调用前用 querySchema 校验参数并抛 invalid_arguments',
            hint: '在 src/mcp-client.ts 的 queryMcp 调用 tools/call 前用 querySchema.safeParse(args) 校验参数，失败抛出 invalid_arguments，并把 invalid_arguments 加入 src/mcp-errors.ts 白名单。',
            anyOf: ['queryschema', 'invalid_arguments', '调用前.*校验', '非法参数', 'safeparse'],
          },
        ],
        partialPrompt: '在 src/mcp-errors.ts 的 known 中加入 invalid_arguments；在 src/mcp-client.ts 的 queryMcp 导入 querySchema，调用 tools/call 前先用 querySchema.safeParse(args) 校验，失败抛 invalid_arguments：查询参数不符合约定，通过后再把解析后的 query 发给 tools/call 并用 parseMcpResult 返回。',
        intermediateAssistant: {
          intentSummary: '已在调用 tools/call 前补齐 querySchema 参数拦截与 invalid_arguments 错误码，生成初版快照，但返回后还没有调用 verifyMcpFact 核对范围和数据集。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/mcp-client.ts',
                snippet: "    const parsed = querySchema.safeParse(args);\n    if (!parsed.success) throw new Error('invalid_arguments：查询参数不符合约定');",
              },
              text: '13 月和多余参数会在发出 MCP 请求前就被拦下，不会触达外部服务。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/mcp-client.ts',
                snippet: '    return parseMcpResult(value);',
              },
              text: '这里直接返回了 parseMcpResult(value)，只要外部返回的字段类型合法，换成别的地区或别的数据集依然能混过校验。',
              simulationNote: '切换到「返回另一地区的合法结构」或「返回另一数据集」场景运行，观察跨范围假事实仍被放行。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「返回另一地区的合法结构」验证初版漏检',
            scenarioId: 'mcp-wrong-scope',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'verify-returned-scope-and-dataset',
            label: '返回后调用 verifyMcpFact 核对范围与数据集',
            hint: '在 src/mcp-client.ts 导入 verifyMcpFact 和 salesFixture，把 parseMcpResult(value)、本次 query 以及当前数据（adapters.hasData ? adapters.data : salesFixture）交给 verifyMcpFact 核对。',
            anyOf: ['verifymcpfact', 'mcp-scope', '核对.*范围', '核对.*数据集', 'dataset', 'filters'],
          },
        ],
        referencePrompt: '继续修改 src/mcp-client.ts：导入 verifyMcpFact 和 salesFixture，在 parseMcpResult(value) 之后调用 verifyMcpFact(parseMcpResult(value), query, adapters.hasData ? adapters.data : salesFixture)，拒绝范围或数据集不匹配的外部结果。',
        fullReferencePrompt: '在 src/mcp-errors.ts 加入 invalid_arguments；修改 src/mcp-client.ts 的 queryMcp：调用 tools/call 前用 querySchema.safeParse(args) 校验参数并在失败时抛 invalid_arguments，返回后用 verifyMcpFact(parseMcpResult(value), query, adapters.hasData ? adapters.data : salesFixture) 核对查询范围与当前数据集。',
        fastForwardNote: '首轮提示词已经同时覆盖调用前 querySchema 校验与返回后 verifyMcpFact 的范围/数据集绑定，直接生成完整参考实现。若漏掉 verifyMcpFact，字段格式合法但地区或数据集被篡改的外部结果会被当作真实依据接收。',
        finalAssistant: {
          intentSummary: '已在 queryMcp 中接通 verifyMcpFact，完成调用前参数拦截与返回后范围、数据集双重绑定。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/mcp-client.ts',
                snippet: '    return verifyMcpFact(parseMcpResult(value), query, adapters.hasData ? adapters.data : salesFixture);',
              },
              text: '外部结果即使通过 JSON 和 Schema 校验，也必须与本次发出的 query 和当前捕获的数据集完全一致，否则以 invalid_result 拒收。',
            },
            {
              anchor: {
                target: 'reference',
                file: 'src/mcp-errors.ts',
                snippet: "const known = ['invalid_result', 'invalid_arguments', 'comparison_scope'",
              },
              text: 'invalid_arguments 加入白名单后，dispatch 会原样向模型返回参数错误码，不再归为泛化的 data_unavailable。',
              simulationNote: '验收套件会连续验证 2026-11 越权、跨地区/跨数据集、工具描述投毒、非法结果含指令、文档与网页投毒及非法参数全部边界。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对权限、范围绑定与全部投毒拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'mcp-http-boundary-challenge',
    title: '修复跨范围的工具结果',
    order: 940,
    check: 'mcp-http-challenge',
    starter: mcpHttpChallengeStarter,
    reference: mcpScopeProject,
    prerequisites: ['完成「核对外部事实与服务授权范围」，能解释一条请求在哪一层被拒绝'],
    legacyTopics: ['6.8', '6.9', '6.10', '6.11', '10.4', '10.5', '10.8'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/mcp-client.ts', 'src/mcp-errors.ts', 'src/mcp-transport.ts'],
      intro: {
        summary: '本课是 S6 HTTP 阶段挑战：在正常查询表面全部通过的情况下，从故障证据中定位并补回被跳过的结果范围核对守卫。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的 HTTP 生命周期、错误分类、参数校验与数据集比对，只在 src/mcp-scope.ts 中移除了 filters 与 query 的一致性判断。请先运行验收套件或切换到「返回另一地区的合法结构」定位失败项，再独立拟定修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/mcp-scope.ts',
              snippet: 'export function verifyMcpFact(fact: z.infer<typeof queryFactSchema>, query: z.infer<typeof querySchema>, data: unknown) {',
              endSnippet: '  return fact;',
            },
          ],
        },
        observe: {
          prompt: '先切换到「返回另一地区的合法结构」运行起点，或直接运行验收套件，找出唯一亮红的检查项。',
          expectedPhenomenon: '正常查询和数据集校验都能通过，但 wrong-scope 用例失败：返回结构合法、金额像真的，filters 却与本次查询不一致。',
          presetScenarioId: 'mcp-wrong-scope',
          anchor: {
            target: 'starter',
            file: 'src/mcp-scope.ts',
            snippet: '  // Teaching fault: only the result schema was checked; the query scope is skipped.',
          },
        },
        notes: [
          {
            title: '下载工程后如何对真实 HTTP 与 stdio 服务做对照验证？',
            body: '点击顶栏「下载工程」并在本地执行 pnpm install && pnpm start。先在 HTTP 模式下运行同一查询并核对 terminate 与 close，再把 mcp-transport.ts 改回 stdio 重跑，确认金额、单位、筛选条件和 rowIds 一致；也可依次触发断线、协议错误、工具失败与等待停止。网页验收证明内存协议与核心逻辑，本地运行证明真实传输与进程端口释放，两者都不能等同于真实模型或生产数据库已通过验证。',
          },
        ],
      },
      criteria: [
        {
          id: 'restore-filters-equality-check',
          label: '恢复 fact.filters 与 query 的一致性核对',
          hint: '在 src/mcp-scope.ts 的 verifyMcpFact 中比较 fact.filters 与本次 query，不一致时抛出 invalid_result 错误。',
          anyOf: ['fact.filters', 'filters.*query', '范围.*不符', '范围.*比较', 'query.*比较', 'mcp-scope'],
        },
        {
          id: 'keep-dataset-and-throw-invalid-result',
          label: '保留数据集核对并抛出 invalid_result',
          hint: '保留已有 dataset 校验，不把范围不匹配改成 empty，也不写死地区、金额或来源，范围不符时抛出 invalid_result。',
          anyOf: ['invalid_result', 'dataset', '数据集', '保留.*核对', '不写死'],
        },
      ],
      referencePrompt: '修复 src/mcp-scope.ts 的 verifyMcpFact：保留已有的 dataset 核对，补回 JSON.stringify(fact.filters) !== JSON.stringify(query) 的比较，不一致时抛出 invalid_result：返回范围与实际请求不符，不写死任何地区或金额，也不改动其他模块。',
      assistant: {
        intentSummary: '已在 src/mcp-scope.ts 恢复 fact.filters 与本次 query 的严格比对，保留 dataset 核对和其余安全边界。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-scope.ts',
              snippet: "  if (JSON.stringify(fact.filters) !== JSON.stringify(query)) throw new Error('invalid_result：返回范围与实际请求不符');",
            },
            text: '对外部返回的 filters 与本次发出 query 做精确比对，跨地区或篡改条件的合法结构会立刻被以 invalid_result 拦截。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/mcp-scope.ts',
              snippet: "  if (!source.success || fact.dataset !== source.data.dataset) throw new Error('invalid_result：返回数据集不是本次数据集');",
            },
            text: '范围绑定和数据集核对同时生效，新数据集替换、越权月份和投毒样本都在各自边界被拦截。',
            simulationNote: '验收全绿后，可下载工程在本地对照 HTTP 与 stdio 两种传输并实测断线和停止清理。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行阶段挑战验收套件确认跨范围拦截与全部安全边界变绿',
        },
      },
    },
  },
];
