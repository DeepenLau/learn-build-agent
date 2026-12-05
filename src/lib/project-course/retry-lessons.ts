import { taskLessons } from './task-lessons';
import type { ProjectLesson } from './guide';
import {
  retryClassifyStarter,
  retryClassifyProject,
  retryBackoffInitialProject,
  retryBackoffProject,
  retryBudgetProject,
  retryTaskProject,
  retryChallengeStarter,
} from './retry-projects';

const common = {
  stage: 'S8',
  version: '3',
  checksVersion: '2',
  mcp: true,
  mcpHttp: true,
  status: 'published' as const,
  streaming: true,
  input: '2026-10华东线上销售额',
  sampleInput: taskLessons[0].sampleInput,
  suggestedInputs: taskLessons[0].suggestedInputs,
  sampleOutput: taskLessons[0].sampleOutput,
  sampleResult: taskLessons[0].sampleResult,
};

export const retryLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'classify-retry-failure',
    title: '从错误代码选择下一步',
    order: 1200,
    check: 'retry-classify',
    starter: retryClassifyStarter,
    reference: retryClassifyProject,
    prerequisites: [
      '能从检查点恢复任务，并核对报告审批与交付状态',
      '完成「区分编译、运行异常与普通日志」，能区分模型权限故障、暂时故障与分析编译/运行错误',
    ],
    legacyTopics: ['0.7', '1.8', '1.9', '1.12', '2.8', '2.10', '4.1', '4.2', '4.3', '4.7', '4.10', '4.12', '6.9', '9.5', '12.2'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/retry-contract.ts', 'src/task-run.ts', 'src/task-snapshot.ts'],
      intro: {
        summary: '本课在 src/retry-policy.ts 中完善 safeFailure，只按白名单 Schema 提取结构化错误码和可选等待元数据，让任务能把认证权限、分析修复与暂时故障分开处置。',
        scaffoldNotice: {
          text: '练习起点已提供 ResourceAdapter、retryStateSchema、task-snapshot 的 initialRetry、task-run 的 retrySession 串行保存接线以及 nextAction 分类骨架（暂对暂时故障直接交接）。本课只修改 src/retry-policy.ts 的 safeFailure；有界等待和交接事实持久化在随后两节核心课展开，跨阶段累计额度在进阶课「保存自动链已经花掉的额度」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/retry-contract.ts',
              snippet: "export const failureSchema=z.object({code:z.enum(['configuration','invalid_request','unsupported','budget','authentication','permission','balance','model','rate_limit','timeout','network','upstream','incomplete','stream_interrupted','response_format','stopped','analysis_compile','analysis_runtime','analysis_validation','unknown','interrupted','unfinished','effect_unknown']),retryAfterMs:nonnegative.optional(),remainingMs:nonnegative.optional()}).strict();",
            },
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: 'if(state.retry.status===\'handoff\')return {task:state,revision:envelope.revision,persisted:true};',
            },
          ],
        },
        observe: {
          prompt: '先切到「权限拒绝」场景（retry-permission），创建任务并继续一个阶段，观察起点记录的错误代码。',
          expectedPhenomenon: '起点中 safeFailure 无视解析结果直接返回 unknown，交接记录看不到真正的 permission 错误码，无法指导排查方向。',
          presetScenarioId: 'retry-permission',
          anchor: {
            target: 'starter',
            file: 'src/retry-policy.ts',
            snippet: "return {code:'unknown'};",
          },
        },
        notes: [
          {
            title: '为什么只提取结构化字段，不解析中文报错文本？',
            body: '不同供应商或网络层的报错文案随时可能变化，且原始异常可能夹带密钥或私有路径。safeFailure 只按 failureSchema 提取已知 code、retryAfterMs 和 remainingMs，未知结构统一归类为 unknown 并交接，确保换一种报错措辞仍得到同一分类。',
          },
          {
            title: '输入错误、正常空集、权限错误与分析错误各走什么路径？',
            body: '输入错误需修改输入，正常空集属于合法查询结果，权限/认证/余额错误需停止排查配置，编译/运行/校验错误沿用已有受控分析修复，只有限流、网络或上游暂不可用才具备等待重试条件。',
          },
        ],
      },
      criteria: [
        {
          id: 'return-parsed-safe-failure',
          label: '按 failureSchema 白名单返回安全错误',
          hint: '在 src/retry-policy.ts 的 safeFailure 中返回 parsed.success ? parsed.data : { code: \'unknown\' }，保留已校验的 code、retryAfterMs 与 remainingMs。',
          anyOf: ['parsed.success', 'parsed.data', 'failureschema', '白名单', 'safefailure'],
        },
        {
          id: 'fallback-unknown-no-raw-text',
          label: '未知结构回落 unknown 且不透传原文',
          hint: '校验失败时回落为 { code: \'unknown\' }，不解析报错文案，也不把供应商原始错误或私有路径写进状态。',
          anyOf: ['unknown', '不解析', '结构化', '安全字段', '原始错误'],
          allowNegated: true,
        },
      ],
      referencePrompt: '修改 src/retry-policy.ts 的 safeFailure：用 failureSchema.safeParse 白名单校验 code、retryAfterMs 和 remainingMs，校验通过返回 parsed.data，未知结构回落为 { code: "unknown" }，不解析报错文案或透传原始异常正文。',
      assistant: {
        intentSummary: '已在 src/retry-policy.ts 启用 failureSchema 白名单提取，未知结构统一回落为 unknown。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/retry-policy.ts',
              snippet: "return parsed.success?parsed.data:{code:'unknown'};",
            },
            text: 'safeFailure 只放行 Schema 允许的错误码和有限毫秒数字段，隔离供应商原文、密钥与内部堆栈。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/retry-policy.ts',
              snippet: "if(['analysis_compile','analysis_runtime','analysis_validation'].includes(failure.code))return {kind:'repair' as const,reason:'只修复当前片段，沿用独立核验和两次分析上限'};",
              endSnippet: "if(!['rate_limit','network','upstream'].includes(failure.code))return {kind:'handoff' as const,reason:'此错误不能靠自动等待解决'};",
            },
            text: 'nextAction 据此把分析片段错误分流到原受控修复，把权限/认证/配置类错误直接收束为 handoff，避免盲目重试。',
            simulationNote: '本课中 nextAction 对暂时故障仍先返回 handoff，有界等待将在下一课接入；每次独立实验需使用新任务标识。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对权限拦截与变化数据查询',
        },
      },
    },
  },
  {
    ...common,
    id: 'wait-within-retry-budget',
    title: '等待后再重试同一请求',
    order: 1210,
    check: 'retry-backoff',
    starter: retryClassifyProject,
    reference: retryBackoffProject,
    prerequisites: ['能按结构化错误代码区分重试、修复与结束'],
    legacyTopics: ['4.4', '4.5', '4.6', '4.9', '4.11', '4.13', '12.7', '12.10'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/retry-run.ts', 'src/retry-contract.ts'],
      intermediate: retryBackoffInitialProject,
      intro: {
        summary: '本课在 src/retry-policy.ts 的 nextAction 中接入有界退避等待，并核对等待时长与剩余总执行预算，防止超预算盲目等待。',
        scaffoldNotice: {
          text: '练习起点已在 src/retry-run.ts 接好单次模型流读取、3 次同类失败上限、8 次总请求上限、wait 计时器调用和取消清理，本课只修改 src/retry-policy.ts 的 nextAction。跨阶段累计额度扣减在进阶课「保存自动链已经花掉的额度」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/retry-run.ts',
              snippet: "const next=nextAction(failure,Math.max(0,current.remaining.timeMs-100),same,true,'not_started');",
              endSnippet: 'attempt.waitMs=next.ms;await save();await adapters.wait(next.ms);',
            },
          ],
        },
        observe: {
          prompt: '先切到「限流建议等待 1150ms」场景（retry-wait）运行起点，观察识别到限流后是否真正执行等待。',
          expectedPhenomenon: '起点中 nextAction 仍返回 handoff，只发出 1 次模型请求就结束，轨迹里没有 wait-start 或 wait-end 事件。',
          presetScenarioId: 'retry-wait',
          anchor: {
            target: 'starter',
            file: 'src/retry-policy.ts',
            snippet: "return {kind:'handoff' as const,reason:'已识别暂时故障；下一课接入有界等待'};",
          },
        },
        notes: [
          {
            title: '为什么只把重试套在模型请求外，而不套在整个任务或交付外？',
            body: '模型请求只提出建议、不执行外部副作用，失败的半截流留在原调用轨迹，只有终结一致的完整响应才会交给 Agent 分发工具。报告交付和工具执行涉及外部状态，不能随模型流一起自动重试。',
          },
          {
            title: '3 次同类失败和 8 次总请求上限在成功或重入后会清零吗？',
            body: '不会。这些上限统计同一任务的持久化尝试记录，成功一轮或再次调用 helper 都不清零；等待期间点击停止会立即取消计时器，晚到响应不能产生新事实。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'return-wait-with-backoff',
            label: '限流按建议等待，网络按指数退避返回 wait',
            hint: '在 src/retry-policy.ts 的 nextAction 中，对 rate_limit 使用明确 retryAfterMs（缺失时交接），对 network/upstream 使用 100、200ms 递增退避，并返回 { kind: \'wait\', ms }。',
            anyOf: ['wait', 'retryafterms', '递增', '指数退避', '100', '200'],
          },
          {
            id: 'keep-three-failure-cap',
            label: '保留三次同类失败上限与未知等待交接',
            hint: '保持同类失败达 3 次交接，以及限流未提供明确 retryAfterMs 时返回 handoff。',
            anyOf: ['三次', '3 次', 'samefailures', '未知.*等待', 'undefined', 'handoff'],
          },
        ],
        partialPrompt: '修改 src/retry-policy.ts 的 nextAction：对 rate_limit 读取明确的 retryAfterMs（缺失则 handoff），对 network 和 upstream 按 100、200ms 递增计算等待毫秒数，保留三次同类失败上限，返回 { kind: "wait", ms } 执行真实等待。',
        intermediateAssistant: {
          intentSummary: '已在 src/retry-policy.ts 接通 { kind: "wait", ms } 退避等待，生成初版快照，但目前未把等待时长与剩余总执行预算比较。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/retry-policy.ts',
                snippet: "if(ms===undefined)return {kind:'handoff' as const,reason:'服务没有给出明确等待时间'};",
                endSnippet: "return {kind:'wait' as const,ms};",
              },
              text: '初版会对 1150ms 限流和网络抖动真正等待并在第 3 次失败后停手，但如果建议等待时长已经等于或超过剩余时间预算，仍会盲目进入 wait 导致超时或无效派发。',
              simulationNote: '请切到「限流等待超余量」场景（retry-wait-long）或运行验收套件，观察 retry-wait-equal 与 retry-wait-long 失败项。',
            },
          ],
          nextAction: {
            kind: 'switch-scenario',
            label: '切到「限流等待超余量」场景复现盲目等待',
            scenarioId: 'retry-wait-long',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'compare-wait-against-remaining-budget',
            label: '等待时长与剩余总预算比较提前交接',
            hint: '在返回 wait 之前检查 ms >= Math.min(remainingMs, failure.remainingMs ?? remainingMs)，等待等于或超过剩余时间预算时直接返回 handoff。',
            anyOf: ['remainingms', '剩余.*时间', '剩余.*预算', '用完', 'math.min', '提前交接', '大于等于'],
          },
        ],
        referencePrompt: '在 src/retry-policy.ts 的 nextAction 返回 wait 之前补上预算比较守卫：当 ms >= Math.min(remainingMs, failure.remainingMs ?? remainingMs) 时，直接返回 handoff（等待将用完剩余执行时间），不进入无效等待。',
        fullReferencePrompt: '修改 src/retry-policy.ts 的 nextAction：保留三次同类失败上限和未知等待交接，对 rate_limit 用 retryAfterMs、对 network/upstream 用 100 和 200ms 递增计算 ms，并在返回 { kind: "wait", ms } 前比较 ms >= Math.min(remainingMs, failure.remainingMs ?? remainingMs)，等于或超过剩余时间预算时提前 handoff。',
        fastForwardNote: '首轮提示词已经同时覆盖退避等待与剩余预算提前交接守卫，这里直接生成完整参考实现。若漏掉 ms 与 remainingMs 比较，限流等待等于或超过余量时程序仍会白白等待并浪费执行时间。',
        finalAssistant: {
          intentSummary: '已在 src/retry-policy.ts 补齐等待时长与剩余执行时间的比较守卫，超预算或等预算等待会直接交接。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/retry-policy.ts',
                snippet: "if(ms>=Math.min(remainingMs,failure.remainingMs??remainingMs))return {kind:'handoff' as const,reason:'等待将用完剩余执行时间'};",
                endSnippet: "return {kind:'wait' as const,ms};",
              },
              text: '同时取本地剩余时间与错误自带 remainingMs 的较小值，只有等待严格小于剩余预算时才返回 wait，否则立即 handoff，避免明知超时仍发请求。',
              simulationNote: '本课仅校验单次宿主运行的等待与 3 次停止边界，跨任务阶段累计资源扣减会在进阶课「保存自动链已经花掉的额度」完成。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对真实 1150ms 等待、三次停止与超余量交接',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'carry-retry-allowance',
    title: '保存自动链已经花掉的额度',
    order: 1220,
    check: 'retry-budget',
    starter: retryBackoffProject,
    reference: retryBudgetProject,
    prerequisites: ['能观察真实等待、取消和第三次失败后的停止'],
    legacyTopics: ['4.14', '5.8', '12.8', '12.9', '12.12', '14.1', '14.7', '16.4'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/retry-contract.ts', 'src/task-run.ts'],
      intro: {
        summary: '本课在 src/retry-run.ts 接通跨阶段累计额度收紧与增量结算，让查询、报告、工具、分析与等待共用同一套持久化预算余额。',
        scaffoldNotice: {
          text: '练习起点已在 src/retry-contract.ts 定义累计上限（12000ms、32000 输出字符、16000 输出 Token、8 次模型请求、64 步、2 次分析），并在 src/task-run.ts 实现派发前保存 running 与中断恢复交接。本课只修改 src/retry-run.ts 的资源收紧与 account 增量结算；交接事实持久化在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/retry-contract.ts',
              snippet: 'export const retryLimits:Resources={timeMs:12000,outputChars:32000,maxOutputTokens:16000,maxRequests:8,maxSteps:64,maxAnalysisAttempts:2};',
            },
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: "if(state.retry.status==='running'){handoff(state,{code:'interrupted'},'上次执行未结算，不能自动重启链',true);await save();return {task:state,revision:envelope.revision,persisted:true};}",
            },
          ],
        },
        observe: {
          prompt: '先运行起点完成查询阶段并观察 retry.used，再查看 src/retry-run.ts 中被注释掉的 adapters.resources(remaining) 与未累加的 account 函数。',
          expectedPhenomenon: '起点没有向宿主提交收紧后的 remaining 额度，account 也始终把 ledger.used 维持在旧值，跨阶段恢复看不到上一阶段花掉的请求数与耗时。',
          anchor: {
            target: 'starter',
            file: 'src/retry-run.ts',
            snippet: '// The host still bounds each run; cumulative allowance is the next lesson.',
          },
        },
        notes: [
          {
            title: '时间、Token 和步骤分别怎么计量？',
            body: '时间按执行区间的墙钟增量累计，不把人工停留、审批等待或并发子操作耗时重复相加；输出 Token 无真实 usage 时按宿主保守估算扣减，与供应商账单不同。0 代表额度耗尽，不能用 || 回退默认值。',
          },
          {
            title: '为什么中断后状态停在 running 时只做交接而不续跑？',
            body: '网页关闭、取消或进程退出可能发生在结算保存之前，实际消耗无法精确确认。下次恢复检测到 running 时只保存带 costUncertain: true 的交接记录，不自动重启未结算的自动链。',
          },
        ],
      },
      criteria: [
        {
          id: 'tighten-host-resources',
          label: '启动会话时向宿主收紧剩余累计额度',
          hint: '在 src/retry-run.ts 的 retrySession 中调用 await adapters.resources(remaining)，把 retryLimits 减去已保存 used 的余额提交给宿主收紧。',
          anyOf: ['adapters.resources', '收紧', 'remaining', '累计额度', 'retrylimits'],
        },
        {
          id: 'accumulate-resource-delta',
          label: '按宿主可信增量累加 ledger.used',
          hint: '在 account 函数中把每个资源字段更新为 before[key] + Math.max(0, current.used[key] - base.used[key])，并在每次保存和阶段结算前写入最新消耗。',
          anyOf: ['ledger.used', '增量', 'current.used', 'base.used', '累加', '结算'],
        },
      ],
      referencePrompt: '修改 src/retry-run.ts 的 retrySession：启动时调用 await adapters.resources(remaining) 把 retryLimits 扣除已用额度后的余额提交给宿主收紧，并在 account 中按 before[key] + Math.max(0, current.used[key] - base.used[key]) 累加每个资源字段的真实增量。',
      assistant: {
        intentSummary: '已在 src/retry-run.ts 接通宿主剩余额度收紧和逐字段增量结算，跨阶段运行共享同一累计余额。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/retry-run.ts',
              snippet: 'await adapters.resources(remaining);',
            },
            text: '会话启动先核对最小可运行余额，再把 remaining 交给宿主只降不升地收紧本轮硬上限；0 余额直接触发 budget 交接。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/retry-run.ts',
              snippet: 'const account=async()=>{const current=await adapters.resources();for(const key of Object.keys(before) as (keyof Resources)[])ledger.used[key]=before[key]+Math.max(0,current.used[key]-base.used[key]);return current;};',
            },
            text: '每次派发前保存 pending 与阶段结束结算时，都读取宿主可信 used 增量写入 ledger.used，并为最终 save 预留步数和输出字符空间。',
            simulationNote: '验收套件会验证跨天续写报告时累计请求数和耗时、缺失 retry 字段拒绝恢复，以及等待中停止后新沙箱生成 costUncertain 交接。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对累计额度结算与中断交接',
        },
      },
    },
  },
  {
    ...common,
    id: 'handoff-verified-results',
    title: '把事实与不确定影响交给人核对',
    order: 1230,
    check: 'retry-handoff',
    starter: retryBudgetProject,
    reference: retryTaskProject,
    prerequisites: ['完成「等待后再重试同一请求」，能区分自动重试上限与需要人工交接的故障，并能按 factKey 核对工具事实'],
    legacyTopics: ['1.9', '5.8', '11.7', '12.10', '12.12', '14.9', '16.11'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/task-run.ts', 'src/retry-contract.ts'],
      intro: {
        summary: '本课在 src/retry-run.ts 的工具包装层把经过 factSchema 核验并去重的工具事实实时持久化到 retry.facts，避免后续模型断线抹去已有查询成果。',
        scaffoldNotice: {
          text: '练习起点已在 src/retry-run.ts 写好 toolAttempts 记录、firstError 首错锁定、factSchema 校验与 factKey 去重判断，以及 src/task-run.ts 的报告审批与未知交付交接（needs-review）。本课只修改 src/retry-run.ts 中的工具事实入账语句；重建环境防重开挑战在进阶课「重建环境后不重开失败链」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/retry-run.ts',
              snippet: 'const parsed=factSchema.safeParse(object.ok===true?object.fact:value);',
              endSnippet: '  return value;',
            },
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: "if(state.position==='needs-review')handoff(state,{code:'effect_unknown'},'交付结果需要人工核对，不重复交付');",
            },
          ],
        },
        observe: {
          prompt: '先切到「有查询事实后断线」场景（retry-final-network）运行起点，观察工具查出 2026-10 华东线上 120000 分（s5、course-sales-v1）后末次模型断线时 retry.facts 的内容。',
          expectedPhenomenon: '起点把通过 factSchema 校验的结果丢给了 void parsed，末次模型断线交接后 retry.facts 为空，已核验的 120000 分与 s5 查询成果没有保下来。',
          presetScenarioId: 'retry-final-network',
          anchor: {
            target: 'starter',
            file: 'src/retry-run.ts',
            snippet: 'if(parsed.success&&!ledger.facts.some(f=>factKey(f)===factKey(parsed.data))){void parsed;}',
          },
        },
        notes: [
          {
            title: '为什么只从工具回执入账事实，而不从模型正文提取？',
            body: '普通查询返回事实对象，受限分析返回 { ok: true, fact }，两者都经过 factSchema.safeParse 和 factKey 去重后随同一次 persist 落盘。模型叙述、console.log 或失败产物不可信，绝不拿来补造事实。',
          },
          {
            title: '交付确认丢失（unknown）后为什么不能自动重试交付？',
            body: '文件交付属于外部副作用，确认丢失并不等于肯定没写入。程序在 task-run.ts 中保留 needs-review 与 effect_unknown 交接身份，只有在状态明确为 not_started 且当前批准仍有效时才允许再次执行同一交付。',
          },
        ],
      },
      criteria: [
        {
          id: 'persist-verified-tool-facts',
          label: '把已核验去重的事实写入 ledger.facts',
          hint: '在 src/retry-run.ts 包装的 tool 返回处理中，把 void parsed 改为 ledger.facts.push(parsed.data)，随本次 toolAttempts 一起调用 persist 落盘。',
          anyOf: ['ledger.facts', 'push', 'parsed.data', '保留.*事实', '保存.*事实', '入账'],
        },
        {
          id: 'keep-fact-schema-and-dedup',
          label: '保持 factSchema 校验、factKey 去重与首错不覆盖',
          hint: '只写入通过 factSchema 校验且按 factKey 去重后的工具事实，保持 firstError 与 toolAttempts 不被覆盖，交付未知状态仍交由人工核对。',
          anyOf: ['factschema', 'factkey', '去重', 'firsterror', 'toolattempts', '人工核对'],
        },
      ],
      referencePrompt: '修改 src/retry-run.ts 中 wrapped.tool 的返回处理：保持 factSchema.safeParse 校验、factKey 去重、toolAttempts 记录和 firstError 首错锁定不变，把验证通过的新事实通过 ledger.facts.push(parsed.data) 写入账本并在同一次 persist 中持久化。',
      assistant: {
        intentSummary: '已在 src/retry-run.ts 将通过 factSchema 校验且按 factKey 去重的工具事实写入 ledger.facts 并同事务持久化。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/retry-run.ts',
              snippet: 'if(parsed.success&&!ledger.facts.some(f=>factKey(f)===factKey(parsed.data))){ledger.facts.push(parsed.data);}',
              endSnippet: '  return value;',
            },
            text: '普通查询对象与分析工具回执统一经 factSchema 校验、factKey 去重后写入 ledger.facts，并在返回给 dispatch 前落盘，即使后续模型断线也不丢成果。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(state.position==='needs-review')handoff(state,{code:'effect_unknown'},'交付结果需要人工核对，不重复交付');",
            },
            text: '交付状态为 requested 或 unknown 时转入 needs-review 与人工交接并保留影响标识，重复恢复不会二次调用 deliver。',
            simulationNote: '本课交付夹具模拟确认丢失的本机写入场景，不向外部收件人发送内容。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对断线保事实与未知交付防重复',
        },
      },
    },
  },
  {
    ...common,
    id: 'retry-handoff-challenge',
    title: '重建环境后不重开失败链',
    order: 1240,
    check: 'retry-challenge',
    starter: retryChallengeStarter,
    reference: retryTaskProject,
    prerequisites: ['能保存带事实和影响范围的交接记录，并复核幂等交付'],
    legacyTopics: ['4.14', '5.8', '12.7', '12.8', '12.9', '12.10', '12.12', '16.4', '16.11'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/retry-run.ts', 'src/retry-policy.ts', 'src/retry-contract.ts'],
      intro: {
        summary: '本课是重试与交接阶段挑战：定位并移除挑战起点里清空 retry 状态的错误分支，确保重建沙箱或恢复任务后，已交接和未结算链不再重新领取额度。',
        scaffoldNotice: {
          text: '挑战起点保留了完整的错误分类、有界退避、累计额度结算、交接事实持久化以及既有 MCP 查询和分析修复能力，只在 src/task-run.ts 中混入了一条读取 handoff 或 running 后重置 retry 状态的故障代码。请先运行验收套件定位失败用例，再独立拟定修复提示词。',
          anchors: [
            {
              target: 'starter',
              file: 'src/task-run.ts',
              snippet: "if(state.retry.status==='handoff'||state.retry.status==='running')state.retry=initialRetry();",
            },
          ],
        },
        observe: {
          prompt: '先对挑战起点运行验收套件，观察网络连续失败后重入（repeat）以及等待中停止后新沙箱恢复（recover-stop）两个用例的表现。',
          expectedPhenomenon: '由于起点在恢复前执行了 state.retry = initialRetry()，已交接的失败链和中断的 running 链都被清空次数并重新派发请求。',
          anchor: {
            target: 'starter',
            file: 'src/task-run.ts',
            snippet: "if(state.retry.status==='handoff')return {task:state,revision:envelope.revision,persisted:true};",
            endSnippet: "if(state.retry.status==='running'){handoff(state,{code:'interrupted'},'上次执行未结算，不能自动重启链',true);await save();return {task:state,revision:envelope.revision,persisted:true};}",
          },
        },
        notes: [
          {
            title: '下载成品工程到本地后如何做跨进程复验？',
            body: '下载导出包并在独立目录启动后，可创建任务并触发查询后故障，直接退出 Node 再启动新进程读取同一任务记录，核对原问题、事实、首错与尝试次数完好且没有重复效果。导出包不含任务私密记录，批准也不跨宿主继承。',
          },
          {
            title: '重试阶段对既有 MCP 查询与分析修复有什么边界约束？',
            body: '等待、分析、模型与输出共用当前累计上限，不能在 catch 中新建运行器绕过；分析失败继续走原片段修复并在账本保留首错和 2 次分析消耗，已保存的修复事实在恢复写报告时不重复分析。',
          },
        ],
      },
      criteria: [
        {
          id: 'remove-retry-reset',
          label: '删除清空 retry 状态的重置分支',
          hint: '在 src/task-run.ts 中删除把 handoff 或 running 重置为 initialRetry() 的语句以及多余的 initialRetry 导入。',
          anyOf: ['initialretry', '删除.*重置', '清空.*retry', '不清空', '不重置', 'task-run.ts'],
        },
        {
          id: 'preserve-handoff-and-interrupted-running',
          label: '保持 handoff 直接返回且 running 落盘交接',
          hint: '保留 state.retry.status 为 handoff 时直接返回原记录，为 running 时写入 interrupted 与 costUncertain: true 交接并持久化，不重启请求或等待。',
          anyOf: ['handoff', 'running', 'interrupted', 'costuncertain', '直接返回', '不确定消耗'],
        },
      ],
      referencePrompt: '只修改 src/task-run.ts：删除读取 handoff 或 running 时把 state.retry 重置为 initialRetry() 的故障代码及多余导入，保留已保存的尝试、消耗与事实；确保 handoff 直接返回原状态，running 只生成带 interrupted 与 costUncertain: true 的人工交接并保存，不重新派发请求或等待。',
      assistant: {
        intentSummary: '已从 src/task-run.ts 移除重置 retry 状态的故障分支，重建环境或恢复任务后不再重开已交接或未结算的失败链。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/task-run.ts',
              snippet: "if(state.retry.status==='handoff')return {task:state,revision:envelope.revision,persisted:true};",
              endSnippet: "if(state.retry.status==='running'){handoff(state,{code:'interrupted'},'上次执行未结算，不能自动重启链',true);await save();return {task:state,revision:envelope.revision,persisted:true};}",
            },
            text: '恢复读取到 handoff 直接原样返回，读取到未结算的 running 则记录 interrupted 与 costUncertain: true 后落盘返回，即使切换正常场景或重建沙箱也不能重新领取额度。',
            simulationNote: '挑战验收同时回归普通 MCP 查询、追问和受控分析修复，核实已有事实和首次错误记录不受影响。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行重试阶段挑战验收套件',
        },
      },
    },
  },
];
