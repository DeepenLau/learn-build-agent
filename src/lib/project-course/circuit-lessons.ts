import type { ProjectLesson } from './guide';
import {
  circuitOpenStarter,
  circuitOpenProject,
  circuitProbeStarter,
  circuitProbeProject,
  circuitFallbackStarter,
  circuitFallbackInitialProject,
  circuitFallbackProject,
  circuitPartialStarter,
  circuitPartialProject,
  circuitChallengeStarter,
  circuitProject,
} from './circuit-projects';

const east = { month: '2026-10', region: '华东', channel: 'online' };
const lab = (steps: unknown[]) => '熔断实验 ' + JSON.stringify({ steps });
const before = { ...east, month: '2026-09' };
const south = { ...east, region: '华南' };
const offline = { ...east, channel: 'offline' };
const healthy = { ...south, month: '2026-09' };

const opening = lab([{ query: east }, { query: before }, { query: south }]);
const probing = lab([{ query: east }, { query: before }, { waitMs: 650 }, { parallel: [south, offline] }]);
const healthyAfterProbe = lab([{ query: east }, { query: before }, { waitMs: 650 }, { query: south }, { query: healthy }]);
const failedProbe = lab([{ query: east }, { query: before }, { waitMs: 650 }, { query: south }, { waitMs: 650 }, { query: healthy }]);

const sample = {
  report: {
    completeness: 'complete',
    missing: [],
    title: '销售事实报告',
    body: '以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',
    facts: [{ status: 'found', amountCents: 120000, rowIds: ['s5'], filters: east, dataset: 'course-sales-v1', unit: '分' }],
  },
};

const previewCommand = { action: 'preview-report', question: '2026-10华东线上销售额' };

const common = {
  stage: 'S8',
  version: '3',
  checksVersion: '4',
  mcp: true,
  mcpHttp: true,
  queryCache: true,
  status: 'published' as const,
  streaming: true,
  input: '2026-10华东线上销售额',
  sampleInput: previewCommand,
  sampleOutput: sample,
  sampleResult: sample,
};

export const circuitLessons: ProjectLesson[] = [
  {
    ...common,
    id: 'open-failing-service',
    title: '让持续失败的服务暂停调用',
    order: 1400,
    check: 'circuit-open',
    starter: circuitOpenStarter,
    reference: circuitOpenProject,
    suggestedInputs: [
      { label: '熔断连续查询实验', input: opening, note: '配合「持续服务故障」场景观察第 3 次调用被熔断拦下' },
      { label: '预览报告', input: previewCommand },
    ],
    prerequisites: [
      '完成「把事实与不确定影响交给人核对」，能找到实际 MCP 读取调用，并能区分暂时故障与交接终态',
    ],
    legacyTopics: ['6.9', '14.1', '14.3'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/circuit-contract.ts', 'src/queries.ts', 'src/circuit-lab.ts'],
      intro: {
        summary: '本课把熔断状态机接到已有的缓存未命中读取上，在连续两次暂时故障后打开熔断并拦住第三次主服务调用。',
        scaffoldNotice: {
          text: '练习起点已提供熔断契约（circuit-contract）、来源解析（circuit-sources）、实验驱动（circuit-lab）以及 queries、conversation、report 与 task 的接线。本课只修改 src/circuit-read.ts 的失败计数与打开分支；备用镜像核对在下一课展开，半开探测与部分报告分别在进阶课「用一次冷却探测决定是否恢复」和「保留已核事实并生成部分报告」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/circuit-contract.ts',
              snippet: 'export const circuitPolicy={failures:2,cooldownMs:600,probes:1,remoteCalls:4};',
            },
            {
              target: 'starter',
              file: 'src/queries.ts',
              snippet: 'registerQueryRead(adapters,source.data,(query,callId)=>circuit.read(query,callId));',
            },
          ],
        },
        observe: {
          prompt: '先在正常场景运行一次确认 120000 分与 s5 来源，再切换到「持续服务故障」场景，点下方「熔断连续查询实验」填入并运行。',
          expectedPhenomenon: '起点在暂时错误分支漏掉了 consecutiveFailures 递增，导致连续三次查询仍然全部打到主服务 tools/call，状态始终停在 closed。',
          presetScenarioId: 'mcp-circuit-down',
          anchor: {
            target: 'starter',
            file: 'src/circuit-read.ts',
            snippet: '/* Exercise: count temporary failures before deciding whether to open. */',
          },
        },
        notes: [
          {
            title: '哪些错误计入连续暂时故障？',
            body: '只有 mcp_unavailable、mcp_connection 和 mcp_timeout 属于暂时故障，会累加 consecutiveFailures；权限拒绝（mcp_permission）、协议错误（mcp_protocol）与参数错误保留原分类，不计入暂时故障，也不会触发替代读取。',
          },
          {
            title: '熔断状态和单次实验的模拟边界是什么？',
            body: '这里只针对当前任务使用的单个课程 MCP 服务计数，故障由真实运行的 SDK 服务模拟返回（网页走内存传输，独立包走 stdio 或 HTTP），无需外部备用数据库或付费模型。',
          },
        ],
      },
      criteria: [
        {
          id: 'count-temporary-failures',
          label: '在暂时错误分支递增连续失败次数',
          hint: '在 src/circuit-read.ts 的 temporary(code) 分支递增 state.consecutiveFailures，保留第一次暂时错误码 firstFailure。',
          anyOf: ['consecutivefailures', '连续失败', '暂时.*故障.*计数', '暂时.*错误.*计数', '累加.*失败'],
        },
        {
          id: 'open-after-threshold',
          label: '达到 2 次后切到 open 并拦截后续调用',
          hint: '连续失败达到 circuitPolicy.failures（2 次）后把 phase 改为 open 并记录 probeAfter，冷却期内直接返回 circuit_open，不再调用 queryMcp。',
          anyOf: ['open', 'probeafter', '冷却', '2 次', '两次', 'circuit_open', '暂停.*调用'],
        },
      ],
      referencePrompt: '修改 src/circuit-read.ts：在 temporary(code) 暂时错误分支递增 state.consecutiveFailures，达到 circuitPolicy.failures（2 次）后切换为 phase: open 并记录 probeAfter，让后续查询在 open 分支直接拦截为 circuit_open 而不再调用 queryMcp；非暂时错误保持原分类且不累加计数。',
      assistant: {
        intentSummary: '已在 src/circuit-read.ts 补回暂时故障连续计数，第二次暂时失败后自动打开熔断并拦住第三次主服务调用。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-read.ts',
              snippet: "if(temporary(code)){state.firstFailure??=code;state.consecutiveFailures++;if(probing||state.consecutiveFailures>=circuitPolicy.failures){state.phase='open';state.probeAfter=Date.now()+circuitPolicy.cooldownMs;}}",
            },
            text: '只有通过 temporary(code) 判定的暂时故障才累加 consecutiveFailures；达到 2 次阈值后切为 open 并设置 600 ms 后的 probeAfter，权限和协议拒绝仍原样抛出。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-read.ts',
              snippet: "if(state.phase==='open'){await observe('blocked',query,false,'circuit_open',callId);throw circuitError('circuit_open');}",
            },
            text: '第三次查询进入 read 时先读到 open，记录 blocked 观察后直接抛 circuit_open，不会再向 MCP 主服务派发 tools/call。',
            simulationNote: '使用熔断实验输入在 mcp-circuit-down 场景下运行，可对照实际 tools/call 次数是否为 2。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对两次失败后打开与权限/协议分流',
        },
      },
    },
  },
  {
    ...common,
    id: 'probe-cooled-service',
    title: '用一次冷却探测决定是否恢复',
    order: 1410,
    check: 'circuit-probe',
    starter: circuitProbeStarter,
    reference: circuitProbeProject,
    suggestedInputs: [
      { label: '冷却后并发探测实验', input: probing, note: '配合「服务恢复故障」场景观察 650ms 后单次半开探测' },
      { label: '探测后恢复读取实验', input: healthyAfterProbe },
      { label: '预览报告', input: previewCommand },
    ],
    prerequisites: ['能根据安全错误分类计数，并在两次暂时失败后暂停主服务调用'],
    legacyTopics: ['14.3'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/circuit-contract.ts', 'src/circuit-lab.ts'],
      intro: {
        summary: '本课在 src/circuit-read.ts 中实现冷却到期后的单次半开探测（half-open），并发查询只放行一个探测请求，并按真实探测结果决定恢复或继续暂停。',
        scaffoldNotice: {
          text: '练习起点已有 600 ms 冷却配置、probes 上限（1 次）与 remoteCalls 上限（4 次），但 open 分支会无条件拦截所有请求。本课只修改 src/circuit-read.ts；备用镜像核对在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/circuit-read.ts',
              snippet: "if(state.phase==='open'){await observe('blocked',query,false,'circuit_open',callId);throw circuitError('circuit_open');}",
            },
          ],
        },
        observe: {
          prompt: '切换到「服务恢复故障」场景，点下方「冷却后并发探测实验」填入并运行，观察冷却 650 ms 后并发查询是否获得探测资格。',
          expectedPhenomenon: '起点在 open 状态直接抛 circuit_open，即使过了 600 ms 冷却窗口也不会发起探测，服务永远无法恢复。',
          presetScenarioId: 'mcp-circuit-recover',
          anchor: {
            target: 'starter',
            file: 'src/circuit-read.ts',
            snippet: 'const probing=false;',
          },
        },
        notes: [
          {
            title: '为什么并发实验里的请求使用不同查询条件？',
            body: '两个并发查询和探测后的读取都用不同筛选键，避免与查询缓存命中或单飞合并混淆。冷却 600 ms 与夹具故障窗口 500 ms、恢复延迟 50 ms 都是受控实验时长，用来观测尚未完成的 half-open 探测。',
          },
          {
            title: '半开探测与取消、额度如何配合？',
            body: 'wait、MCP 请求和探测共用原 deadline、AbortSignal 与累计额度，没有后台定时器自动重连。取消等待或探测后不能继续调用或接纳晚到结果。',
          },
        ],
      },
      criteria: [
        {
          id: 'single-half-open-probe',
          label: '冷却后同步抢占唯一 half-open 探测资格',
          hint: '移除 open 无条件拦截，按 probeAfter、probes 上限判断是否允许探测；满足条件时在 await 之前同步写入 half-open 并递增 probes，让并发请求被拦为 circuit_probe_busy。',
          anyOf: ['half-open', '半开', 'probeafter', 'probes', '唯一.*探测', '一个.*探测', 'circuit_probe_busy'],
        },
        {
          id: 'probe-settle-outcome',
          label: '按真实探测结果恢复 closed 或继续 open',
          hint: '探测成功后才切回 closed、清零 consecutiveFailures 与 probeAfter；探测失败（含非暂时错误）重新写回 open 并更新冷却时间，且本链不再补发第二次探测。',
          anyOf: ['closed', '恢复', '重.*open', '继续.*暂停', '失败.*open', '探测.*结果'],
        },
      ],
      referencePrompt: '修改 src/circuit-read.ts：去掉 open 时的无条件提前抛出，改为在 state.phase === open 时检查 probeAfter 冷却到期且 probes 未达上限；满足条件时在 await 前同步切换为 half-open 并递增 probes，并发请求读到 half-open 拦为 circuit_probe_busy。探测成功切回 closed 并清零 consecutiveFailures 与 probeAfter，失败则重新写回 open 和冷却时间。',
      assistant: {
        intentSummary: '已在 src/circuit-read.ts 接通冷却后单次半开探测，并在并发场景下同步锁住唯一探测名额。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-read.ts',
              snippet: "const probing=state.phase==='open';",
              endSnippet: "if(probing){state.phase='half-open';state.probes++;}",
            },
            text: '冷却未到或已用完 1 次探测名额时继续按 circuit_open 拦截；取得探测资格后在 await 前同步置为 half-open 并递增 probes，另一个并发请求会立刻命中 half-open 分支。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-read.ts',
              snippet: "const fact=await queryMcp(adapters,query);state.phase='closed';state.consecutiveFailures=0;state.probeAfter=null;await observe(probing?'probe':'primary',query,true,null,callId);return fact;",
            },
            text: '只有主服务探测真正返回事实时才恢复 closed；若探测仍失败（包括权限或协议拒绝），则重新进入 open 并刷新 probeAfter，且本链不会再次发放探测名额。',
            simulationNote: `可用恢复实验 ${healthyAfterProbe} 与持续失败实验 ${failedProbe} 对照验证探测后的恢复读取与单次探测上限。`,
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对并发单探测、恢复读取与失败保持暂停',
        },
      },
    },
  },
  {
    ...common,
    id: 'verify-query-fallback',
    title: '核对替代查询的授权与事实',
    order: 1420,
    check: 'circuit-fallback',
    starter: circuitFallbackStarter,
    reference: circuitFallbackProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand, note: '配合「持续服务故障」场景观察镜像替代查询' },
    ],
    prerequisites: ['完成「让持续失败的服务暂停调用」，能区分主服务暂时故障与熔断暂停，并核对实际调用次数与 factKey'],
    legacyTopics: ['14.4'],
    conversation: {
      mode: 'two-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/circuit-sources.ts', 'src/circuit-read.ts', 'src/mcp-service.ts'],
      intermediate: circuitFallbackInitialProject,
      intro: {
        summary: '本课在 src/circuit-fallback.ts 中实现受控镜像的替代查询，校验镜像授权月份、剩余额度、返回 Schema，并与主来源授权快照核对事实等价性。',
        scaffoldNotice: {
          text: '练习起点已提供 resolveSources、query_sales_backup 工具注册与 candidate 包装，但返回的异步读取函数直接抛出 fallback_unavailable。本课只修改 src/circuit-fallback.ts；部分报告与缺项留存会在进阶课「保留已核事实并生成部分报告」展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/circuit-sources.ts',
              snippet: 'export function resolveSources(hasData:boolean,data:unknown):{primary:unknown;backup:unknown}{',
            },
            {
              target: 'starter',
              file: 'src/circuit-fallback.ts',
              snippet: "return async(_query:Query)=>{throw circuitError('fallback_unavailable');};",
            },
          ],
        },
        observe: {
          prompt: '切到「持续服务故障」场景并查询「2026-10华东线上销售额」，观察起点是否触发 query_sales_backup。',
          expectedPhenomenon: '主服务失败后熔断器调用了替代回调，但起点直接抛 fallback_unavailable，没有实际执行 query_sales_backup，最终缺少事实。',
          presetScenarioId: 'mcp-circuit-down',
          anchor: {
            target: 'starter',
            file: 'src/circuit-fallback.ts',
            snippet: "export const fallbackPolicy={enabled:true,months:['2026-09','2026-10']};",
          },
        },
        notes: [
          {
            title: '为什么镜像返回的是 candidate，不能直接当成已核事实？',
            body: '镜像可能落后于主来源版本、记录编号不同或金额偏差。只有经过 queryFactSchema 解析并与主来源当前授权快照做完整 factKey 等价核对后，才能交给外层作为正式查询事实。',
          },
          {
            title: '课程镜像和生产备用库有何区别？',
            body: '本课镜像是课程提供的受控副本，仅开放 2026-09 与 2026-10 两个授权月份。服务已 open 也不会放宽月份授权，2026-11 仍须返回 mcp_permission。',
          },
        ],
      },
      round1: {
        baseCriteria: [
          {
            id: 'auth-and-budget',
            label: '先校验镜像授权月份、可用性与预算',
            hint: '先调用 authorizeFallback(query) 校验 2026-09/2026-10 权限，检查 fallbackPolicy.enabled、backup !== null 与剩余 timeMs/maxSteps 预算。',
            anyOf: ['authorizefallback', '授权.*月份', 'backup.*null', 'fallback_unavailable', 'circuit_budget', '预算'],
          },
          {
            id: 'call-backup-and-schema',
            label: '调用 query_sales_backup 并用 Schema 校验 candidate',
            hint: '通过 adapters.tool 调用 query_sales_backup，取出 candidate 并使用 queryFactSchema.safeParse 校验结构。',
            anyOf: ['query_sales_backup', 'candidate', 'queryfactschema', 'safeparse', '备用工具'],
          },
        ],
        partialPrompt: '修改 src/circuit-fallback.ts 的返回读取函数：先调用 authorizeFallback 校验月份授权，检查 fallbackPolicy.enabled、backup 不为 null 和剩余预算（不足抛 circuit_budget），再调用 adapters.tool 触发 query_sales_backup 并用 queryFactSchema.safeParse 解析 candidate，不合格抛 fallback_not_equivalent。',
        intermediateAssistant: {
          intentSummary: '已接通镜像授权、预算检查、query_sales_backup 调用与 Schema 解析生成初版快照，但尚未与主来源快照核对事实等价。',
          callouts: [
            {
              anchor: {
                target: 'intermediate',
                file: 'src/circuit-fallback.ts',
                snippet: "if(!parsed.success||!known.success)throw circuitError('fallback_not_equivalent');",
              },
              text: '初版只检查了 candidate 是否符合 queryFactSchema，若镜像来自旧 dataset、rowIds 不同或金额偏差 1 分，仍会被当作合法事实放行。',
              simulationNote: '运行验收套件即可看到 wrong-version、wrong-ids、wrong-amount 三项检查报红。',
            },
            {
              anchor: {
                target: 'intermediate',
                file: 'src/circuit-fallback.ts',
                snippet: "authorizeFallback(query);if(!fallbackPolicy.enabled||backup===null)throw circuitError('fallback_unavailable');",
              },
              text: '授权月份检查在调用备用工具前执行，即使主服务处于 open 状态也不会借镜像读取未授权的 2026-11。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件查看旧版本与不等价镜像漏检（Red）',
          },
        },
      },
      round2: {
        boundaryCriteria: [
          {
            id: 'factkey-equivalence',
            label: '用 factKey 与主来源快照做等价核对',
            hint: '把 candidate 与主来源当前授权快照解析后的结果做 factKey(parsed.data) === factKey(known.data) 比对，dataset、rowIds、amountCents、filters 或 unit 任一不一致即抛 fallback_not_equivalent。',
            anyOf: ['factkey', '等价.*核对', '等价.*比较', '主来源.*一致', '主来源.*对照', 'dataset.*rowids'],
          },
        ],
        referencePrompt: '在 src/circuit-fallback.ts 中补上 factKey(parsed.data) !== factKey(known.data) 等价核对，确认镜像的 dataset、rowIds、amountCents、filters 和 unit 与主来源快照完全一致，否则抛出 fallback_not_equivalent。',
        fullReferencePrompt: '修改 src/circuit-fallback.ts 的返回读取函数：先调用 authorizeFallback 检查月份权限，校验 fallbackPolicy.enabled、backup 非空与剩余预算，调用 query_sales_backup 获取 candidate，再用 queryFactSchema.safeParse 解析并通过 factKey(parsed.data) !== factKey(known.data) 与主来源快照核对等价性，不一致抛 fallback_not_equivalent。',
        fastForwardNote: '首轮提示词已经同时覆盖镜像授权、预算、备用工具调用以及 factKey 等价核对，这里直接生成完整参考实现。若缺少 factKey 比对，旧数据集或偏差金额的镜像副本会被误采纳为已核事实。',
        finalAssistant: {
          intentSummary: '已在 src/circuit-fallback.ts 补齐 factKey 事实等价核对，拒绝旧版本、不同来源行或偏差金额的镜像副本。',
          callouts: [
            {
              anchor: {
                target: 'reference',
                file: 'src/circuit-fallback.ts',
                snippet: "if(!parsed.success||!known.success||factKey(parsed.data)!==factKey(known.data))throw circuitError('fallback_not_equivalent');",
              },
              text: '程序用 factKey 逐项核对 dataset、rowIds、amountCents、filters 与 unit，任何不一致都抛出 fallback_not_equivalent，防止过期或被篡改的镜像混入已核事实。',
              simulationNote: '验收套件会分别注入旧 dataset、不同 rowIds、金额 +1、空集、0 金额与 2026-11 未授权月份来检验完整边界。',
            },
          ],
          nextAction: {
            kind: 'run-checks',
            label: '运行验收套件核对等价镜像通过与全部不等价样本拦截',
          },
        },
      },
    },
  },
  {
    ...common,
    id: 'keep-partial-report',
    title: '保留已核事实并生成部分报告',
    order: 1430,
    check: 'circuit-partial',
    mirrorControl: true,
    starter: circuitPartialStarter,
    reference: circuitPartialProject,
    suggestedInputs: [
      { label: '双地区报告预览命令', input: { action: 'preview-report', question: '2026-10华东和华南线上销售额' }, note: '关闭镜像并切「华南查询失败」可观察 partial 报告' },
      { label: '预览报告', input: previewCommand },
    ],
    prerequisites: ['会拒绝不等价镜像，并保留已经核验的事实与失败回执'],
    legacyTopics: ['14.7'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'guided',
      relatedFiles: ['src/circuit-report.ts', 'src/report-approval.ts', 'src/task-run.ts'],
      intro: {
        summary: '本课把既有事实和缺项明细接入 src/report.ts 与 src/task-progress.ts，在主服务局部失败且无可用镜像时生成带缺项的 partial 报告并交由人工处理，同时拦住其进入完整报告审批。',
        scaffoldNotice: {
          text: '练习起点已提供 missingSchema、missingFor、parseReport 的缺项与完整性校验，以及 report-approval 与 task-run 对 partial 报告的审批拦截。本课只修改 src/report.ts 与 src/task-progress.ts；故障与预算下的闭链挑错将在下一课展开。',
          anchors: [
            {
              target: 'starter',
              file: 'src/circuit-report.ts',
              snippet: 'export function missingFor(result:{facts:Fact[];errors:{callId:string;code:string}[]},circuit?:CircuitState,items:unknown[]=[]):Missing[]{',
            },
            {
              target: 'starter',
              file: 'src/report-approval.ts',
              snippet: "if(report.completeness==='partial')throw new Error('report_partial：部分结果待人工处理，不进入完整报告审批');",
            },
          ],
        },
        observe: {
          prompt: '在运行栏将本地镜像切换为「关闭镜像（backup: null）」，选择「华南查询失败」场景，再点沙箱输入框下方的「双地区报告预览命令」运行，观察华东已查到而华南缺失时起点的行为。',
          expectedPhenomenon: '起点在 generateReport 中遇到非空 missing 直接抛出 report_incomplete，任务查询阶段也会把有事实但有缺项的结果判为 blocked，无法进入 partial-report。',
          presetScenarioId: 'mcp-circuit-region',
          disableMirror: true,
          anchor: {
            target: 'starter',
            file: 'src/report.ts',
            snippet: "const missing=missingFor(result,circuit,completed);if(missing.length)throw new Error('report_incomplete');return composeReport(question,result.facts,adapters,missing);",
          },
        },
        notes: [
          {
            title: '为什么本实验要通过运行栏关闭本地镜像？',
            body: '关闭镜像（backup: null）后，华南失败会立即留下 fallback_unavailable 缺项，为查询终答和报告生成留出足够预算；如果备用核验本身耗尽查询额度，任务会保留已取得事实并直接交接，不声称已进入 partial-report。',
          },
          {
            title: '程序校验与人工审读分别负责什么？',
            body: 'parseReport 确定性核对原金额、来源和完整缺项条目（允许重排，拒绝遗漏、重复或改条件），并强制非空 missing 只能标为 partial；正文措辞仍由模型生成并交人审读，正式文件交付需要新的明确请求与可信批准。',
          },
        ],
      },
      criteria: [
        {
          id: 'report-pass-missing',
          label: '在 generateReport 中允许带缺项调用 composeReport',
          hint: '保留「没有已核事实就抛 report_incomplete」的守卫，移除对非空 missing 直接抛错的拦截，直接把 missingFor(result, circuit, completed) 传给 composeReport。',
          anyOf: ['generatereport', 'composereport', 'missingfor', 'src/report.ts', '允许.*缺项', '传递.*missing'],
        },
        {
          id: 'task-progress-partial-report',
          label: '在 task-progress 中把有事实且有缺项切到 partial-report',
          hint: '修改 src/task-progress.ts：没有事实仍置为 blocked，有事实且 missing 非空切到 partial-report，完整事实继续 report。',
          anyOf: ['partial-report', 'task-progress', '有事实.*缺项', 'blocked.*partial-report'],
        },
      ],
      referencePrompt: '修改 src/report.ts 和 src/task-progress.ts：在 generateReport 保留无事实抛 report_incomplete 的检查，去掉非空 missing 直接抛错的分支，把 missingFor(result, circuit, completed) 直接传给 composeReport；在 task-progress.ts 的 query 分支中，无事实保持 blocked，有事实但 missing 非空改为 partial-report，完整事实进入 report。',
      assistant: {
        intentSummary: '已在 src/report.ts 与 src/task-progress.ts 打通带缺项的部分报告路径，保留完整报告审批与任务交接隔离。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/report.ts',
              snippet: "if(!('facts'in result)||!result.facts.length)throw new Error('report_incomplete：没有可核验事实，不能生成报告');",
              endSnippet: 'return composeReport(question,result.facts,adapters,missingFor(result,circuit,completed));',
            },
            text: '完全没有可核验事实时依然阻断；只要已有有效事实，就把 missingFor 产出的未解决缺项交给 composeReport，由 parseReport 强校验 completeness 必须为 partial。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/task-progress.ts',
              snippet: "return {...state,facts,missing,position:!facts.length?'blocked':missing.length?'partial-report':'report'};",
            },
            text: '任务查询阶段把「有事实且有缺项」保存为 partial-report；下一阶段只使用已保存事实和缺项写正文并停在 partial / handoff，不重新连 MCP，也不会进入完整审批。',
            simulationNote: '可在运行栏切换「关闭镜像（backup: null）」配合「华南查询失败」场景对照观察，再通过验收套件核对省略缺项与伪称完整的拦截。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行验收套件核对部分报告、缺项校验与审批隔离',
        },
      },
    },
  },
  {
    ...common,
    id: 'circuit-budget-challenge',
    title: '在故障与预算下结束本次任务',
    order: 1440,
    check: 'circuit-challenge',
    starter: circuitChallengeStarter,
    reference: circuitProject,
    suggestedInputs: [
      { label: '预览报告', input: previewCommand },
      { label: '熔断连续查询实验', input: opening },
    ],
    prerequisites: ['能生成经核对的部分报告，且不会把 partial/handoff 送入完整批准或交付'],
    legacyTopics: ['14.1', '14.7', '14.10'],
    conversation: {
      mode: 'single-round',
      promptScaffold: 'challenge',
      relatedFiles: ['src/circuit-read.ts', 'src/task-run.ts', 'src/circuit-contract.ts'],
      intro: {
        summary: '本课是 S8 熔断阶段挑战：在综合故障、冷却取消、预算耗尽与检查点恢复约束下，定位并修复挑战起点中被削弱的备用镜像等价校验。',
        scaffoldNotice: {
          text: '挑战起点保留了熔断打开、单次半开探测、部分报告与闭链交接守卫，但在备用镜像核验处移除了与主来源快照的等价比较。请先运行验收套件定位失败项，再独立拟定修复开发提示词，不破坏已有的预算预留与停止保护。',
          anchors: [
            {
              target: 'starter',
              file: 'src/circuit-read.ts',
              snippet: "if(!active)throw circuitError('circuit_closed');",
            },
            {
              target: 'starter',
              file: 'src/circuit-fallback.ts',
              snippet: "if(!parsed.success||!known.success)throw circuitError('fallback_not_equivalent');",
            },
          ],
        },
        observe: {
          prompt: '先运行验收套件，查看哪些镜像边界用例出现 Red，同时核对冷却等待停止、任务中断恢复与预算交接的行为。',
          expectedPhenomenon: '正常主服务读取、打开熔断与部分报告都能通过，但 wrong-version、wrong-ids、wrong-amount 三个不等价镜像检查失败。',
          anchor: {
            target: 'starter',
            file: 'src/circuit-fallback.ts',
            snippet: 'const parsed=queryFactSchema.safeParse(candidate),known=queryFactSchema.safeParse(expected);',
          },
        },
        notes: [
          {
            title: '预算耗尽或任务中途停止后，恢复时应如何处理？',
            body: '探测、MCP 请求、备用查询、等待与模型正文共用同一份资源预算和 retry.used。等待或连接中被停止且任务仍停在未结算 running 时，新运行只能转为人工交接（costUncertain: true），不能重连主服务、重领额度或伪造成功；缺失 circuit 字段的损坏状态会被 task_invalid 拒绝。',
          },
          {
            title: '本阶段挑战的验证边界是什么？',
            body: '课程服务、受控镜像与模拟故障覆盖程序侧的熔断计数、单探测、等价核对与闭链恢复，不代表真实供应商质量或生产备用服务可用性。下载独立包本地复验时，源码包不包含网页私有任务或批准记录。',
          },
        ],
      },
      criteria: [
        {
          id: 'restore-factkey-check',
          label: '恢复候选与主来源的 factKey 等价核对',
          hint: '在 src/circuit-fallback.ts 中补回 factKey(parsed.data) !== factKey(known.data) 比较，拒绝 dataset、rowIds 或金额不一致的镜像结果。',
          anyOf: ['factkey', '等价.*核对', '等价.*比较', '主来源.*一致', 'fallback_not_equivalent'],
        },
        {
          id: 'preserve-budget-and-closed-guards',
          label: '保持预算预留、关闭拦截与交接守卫不变',
          hint: '只修复 src/circuit-fallback.ts 的等价校验，保留 circuit_closed、预算预留、冷却停止与未结算 running 交接规则，不重置累计计数。',
          anyOf: ['预算', 'circuit_closed', '交接', 'handoff', '不重置', '只改.*circuit-fallback', '保留.*守卫'],
          allowNegated: true,
        },
      ],
      referencePrompt: '只修复 src/circuit-fallback.ts：补回 factKey(parsed.data) !== factKey(known.data) 与主来源快照的完整等价核对，拒绝旧 dataset、不同 rowIds 或偏差金额的镜像并抛 fallback_not_equivalent；保持 circuit-read 与 task-run 的预算预留、circuit_closed 拦截与未结算 running 交接守卫不变。',
      assistant: {
        intentSummary: '已在 src/circuit-fallback.ts 恢复主来源 factKey 等价核对，熔断计数、预算预留与中断交接守卫全部保持原样。',
        callouts: [
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-fallback.ts',
              snippet: "if(!parsed.success||!known.success||factKey(parsed.data)!==factKey(known.data))throw circuitError('fallback_not_equivalent');",
            },
            text: '结构合法但与主来源快照不等价的镜像重新被拦为 fallback_not_equivalent，不会混入已核事实。',
          },
          {
            anchor: {
              target: 'reference',
              file: 'src/circuit-read.ts',
              snippet: "const resources=await adapters.resources();if(resources.remaining.timeMs<100||resources.remaining.maxSteps<4)throw circuitError('circuit_budget');",
            },
            text: '读取和探测继续在派发前预留收尾与保存步骤，连同 circuit_closed 守卫一起防止已关闭包装或耗尽预算的链路继续外发。',
            simulationNote: '验收套件会实测冷却等待中停止、连接中断后恢复交接、缺失熔断字段拒绝恢复和预算交接不重领四项尾部边界。',
          },
        ],
        nextAction: {
          kind: 'run-checks',
          label: '运行熔断阶段挑战验收套件确认全部边界变绿',
        },
      },
    },
  },
];
