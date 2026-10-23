import type {ProjectLesson,GuideBlock} from './guide';
import type {ProjectSource} from '../execution/types';
import {
 circuitOpenStarter,circuitOpenProject,circuitProbeStarter,circuitProbeProject,
 circuitFallbackStarter,circuitFallbackProject,circuitPartialStarter,circuitPartialProject,
 circuitChallengeStarter,circuitProject,
} from './circuit-projects';

function code(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock{
 const source=project.files[file];if(source===undefined)throw new Error('缺少熔断课程引用文件：'+file);
 const lines=source.trimEnd().split('\n');
 const start=from?lines.findIndex(line=>line.includes(from)):0;
 const end=until?lines.findIndex((line,index)=>index>start&&line.includes(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的熔断课程引用：'+file+' / '+from+' / '+until);
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};
}
function line(project:ProjectSource,file:string,needle:string):GuideBlock{
 const lines=project.files[file]?.split('\n'),index=lines?.findIndex(value=>value.includes(needle))??-1;
 if(index<0)throw new Error('失效的熔断课程单行引用：'+file+' / '+needle);
 return {kind:'code',version:'reference',file,startLine:index+1,endLine:index+1};
}
const east={month:'2026-10',region:'华东',channel:'online'};
const lab=(steps:unknown[])=>'实验 '+JSON.stringify({steps});
const opening=lab([{query:east},{query:east},{query:east}]);
const probing=lab([{query:east},{query:east},{waitMs:650},{parallel:[east,east]},{query:east}]);
const failedProbe=lab([{query:east},{query:east},{waitMs:650},{parallel:[east,east]},{waitMs:650},{query:east}]);
const sample={report:{completeness:'complete',missing:[],title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:east,dataset:'course-sales-v1',unit:'分'}]}};
const common={stage:'S8',version:'1',checksVersion:'1',status:'published' as const,streaming:true,input:'2026-10华东线上销售额',sampleOutput:sample,sampleResult:sample};

export const circuitLessons:ProjectLesson[]=[
 {...common,id:'open-failing-service',title:'让持续失败的服务暂停调用',order:1400,check:'circuit-open',starter:circuitOpenStarter,reference:circuitOpenProject,
 prerequisites:['完成“核对外部事实与服务授权范围”，会初始化、发现和关闭 MCP','完成“重建环境后不重开失败链”，会保存累计额度与交接终态'],legacyTopics:['6.9','14.1','14.3'],blocks:[
  {kind:'observe',text:'先用普通输入“2026-10华东线上销售额”运行自己的上一版，核对 120000 分、线上范围与 s5 来源。本课接好 MCP 后，再选择持续服务故障。起点漏记连续失败，三次查询仍会请求主服务；本课完成后应在第二次失败后暂停。'},
  {kind:'text',text:'closed 表示允许向服务查询，open 表示暂时拦住主服务调用。这里只为本任务使用的一个课程服务计数：mcp_unavailable、mcp_connection 和 mcp_timeout 属于暂时故障；权限、协议与参数错误保留原分类，不触发替代来绕过拒绝。成功查询才清零连续故障计数。'},
  {kind:'task',text:'补入本课提供的 circuit-* 文件，以及当前工程还缺少的 mcp-* 文件。协议客户端、服务和安全错误桥已提供；本课修改 circuit-read 中的计数与打开分支。half-open、镜像候选和部分报告的接口先提供，后面三课分别展开。补文件只添加缺失项，已有 main、contracts 和工具接线还需要逐项修改。'},
  {kind:'task',text:'contracts 保留 ResourceAdapter、TaskAdapter 和 ReportAdapter，增加 mcp(request: unknown): Promise<unknown>。registerTool 的回调增加第二个 context 参数，类型为 AnalysisContext & {operationId: string}，让查询能沿用实际 callId。工具注册和 MCP 请求仍使用当前运行的同一份适配器。'},
  code(circuitOpenProject,'src/contracts.ts','export interface Adapters'),
  {kind:'task',text:'在 tools 的 registerSales 中保留自己的查询实现、事实 Map 与比较工具，增加可选 queryExecutor(args, callId)。query_sales 注册为 async 回调，有执行器时 await 它，随后仍用 queryFactSchema 校验并保存事实；没有执行器时继续调用本地 querySales。dispatch 的 catch 改用 mcp-errors 导出的 classifyToolError(error)，不从私有错误文案推断分类。回调把 context.callId ?? context.operationId 传下去，并保留 querySales、querySchema、queryTool、queryFactSchema、salesTools 的导出，供原 MCP 服务复用。'},
  code(circuitOpenProject,'src/tools.ts','export function registerSales','export async function dispatch'),
  {kind:'details',title:'把个人入口接到同一查询路径',text:'main 导入 runCircuitBusiness。先沿用自己的问题守卫、trim 和 prompt，再把整理后的 input、adapters、instructions 交给它；带 question 的 task-start/prepare 命令也保留个人校验。原先在 main 提前执行的 registerSales/registerAnalysis 移到 circuit-queries，避免重复注册。withCircuitQueries 先选择主来源、初始化并发现 MCP，再通过 queryExecutor 注册同一 query_sales，最后关闭连接；初始化失败也关闭。task-start、task-inspect、使用已保存事实编写报告的阶段，以及批准或撤销等操作不提前连接 MCP。prepare 仍先执行必要查询。保留 mcp-mode 的显式 local 选择；本章熔断练习使用 mcp，遇错不会自动切换这个配置。'},
  code(circuitOpenProject,'src/main.ts'),code(circuitOpenProject,'src/circuit-queries.ts'),
  {kind:'details',title:'已有 MCP、任务与报告文件的提供代码',text:'已有 mcp-errors 改为读取安全 code；mcp-result、mcp-scope、mcp-client 抛出的本地校验错误也保留明确 code。mcp-service 通过 resolveSources(context.hasData, context.data).primary 读取本次主来源。任务部分在 task-contract 的 taskSchema 中新增必填 circuit/missing，task-snapshot 仅在新建分支调用 initialCircuit 并写 missing: []，恢复时不补默认值。task-run 仅在 query 阶段把原 advanceProgress 包进 withCircuitQueries；其余阶段继续原路径。TaskProgress 和报告已提供 completeness/missing 字段与部分位置的契约；本课先按参考接通，当前缺项仍结束为 blocked，第四课再接通部分报告与交接。保留原来的源码身份、模式、累计额度、审批与交付复核。'},
  code(circuitOpenProject,'src/circuit-main.ts'),code(circuitOpenProject,'src/task-snapshot.ts','export async function createTaskState'),
  {kind:'task',text:'保留真实发现的工具描述：openCircuit 返回 tools；withCircuitQueries 合并原 repairTools 与发现的 query_sales，并把 active/tools 交给回调。agent 的第四个 context 增加可选 tools，buildRequest 使用 context?.tools ?? salesTools；已有 context 字段与历史处理继续保留。generateReport 接收 circuit/tools 并把 tools 传给 runAgent；task-progress 的 queryContext 也传 tools。prepare 的 runReportCommand 接收 {tools, circuit}，继续传给 generateReport，让缺项能保留原筛选条件。只做 tools/list 却仍向模型发送旧描述，接线还没有完成。'},
  line(circuitOpenProject,'src/agent.ts','const request = buildRequest'),line(circuitOpenProject,'src/report-approval.ts','generateReport(command.question'),
  {kind:'details',title:'保留同一条重试记录',text:'已有 retry-contract 的安全错误枚举补入本课的 MCP、熔断与报告校验代码。retry-run 记录模型尝试时，把 partial-report 归到 report；工具结果及已核事实在一次完成后统一保存，候选仍不能提前成为事实。本课提供的步骤预留已包含 MCP 收尾与状态保存，保留资源检查、累计 used 和 ready/running/handoff 守卫，不提高宿主上限。这些是已有重试模块的接线修改，补入 circuit 文件不会替你改好。'},
  line(circuitOpenProject,'src/retry-run.ts','stage:(state.position'),
  {kind:'task',text:'在暂时错误分支增加 consecutiveFailures，并保留第一次安全错误。达到 2 次后写 phase: open 和 probeAfter；后续查询先检查状态，冷却期内不再调用 queryMcp。remoteAttempts 记录真正准备派发的次数，成功结果和被拦请求也保留对应 callId 与筛选条件。'},
  code(circuitOpenProject,'src/circuit-contract.ts','export const circuitSchema','export function circuitError'),code(circuitOpenProject,'src/circuit-read.ts','  async read(','  async close'),{kind:'diff',file:'src/circuit-read.ts'},
  {kind:'observe',text:'接线后在持续故障场景运行：'+opening+'。完成本课后，应只有两次主服务 tools/call；第三次由 open 分支拦住。观察脚本已提供，只分发同一个注册查询，不另外计算业务答案。错误说明、普通日志和模型文字不能替代实际请求计数。'},
  {kind:'text',text:'改完源码后开始新任务再保存状态；旧任务仍绑定原源码摘要。课程故障由实际运行的 SDK 服务返回；网页使用内存传输，独立包使用 stdio 或 HTTP。备用数据库、付费模型和浏览器操作都不是本课前置。'},
  {kind:'check'},
 ]},
 {...common,id:'probe-cooled-service',title:'用一次冷却探测决定是否恢复',order:1410,check:'circuit-probe',starter:circuitProbeStarter,reference:circuitProbeProject,
 prerequisites:['能根据安全错误分类计数，并在两次暂时失败后暂停主服务调用'],legacyTopics:['14.3'],blocks:[
  {kind:'observe',text:'先选择服务恢复故障，再运行：'+probing+'。两次失败后等待 650 ms，然后同时发起两个查询。完成本课后只能有一个请求成为 probe；它的真实结果决定服务恢复还是继续暂停。'},
  {kind:'text',text:'本工程冷却 600 ms，课程恢复夹具的故障窗口为 500 ms。时间到只说明可以尝试一次，状态仍保持 open，直到下一条查询取得探测资格。half-open 表示这次探测正在进行；其它同时到达的查询不能再创建探测。'},
  {kind:'task',text:'上一版在 open 时立即返回。把这条提前结束改为按 probeAfter、probes 与剩余额度判断。符合条件时，先同步写 half-open 并增加 probes，再 await 后续操作。这样另一个并发查询读到 half-open 时会被拦住。每条自动链最多 1 次 probe、4 次主服务调用，创建另一个 helper 不能把这些已用次数清零。'},
  code(circuitProbeProject,'src/circuit-read.ts','  async read(','   try{'),{kind:'diff',file:'src/circuit-read.ts'},
  {kind:'task',text:'探测成功后才写 closed、清零 consecutiveFailures 并清除 probeAfter。探测仍失败就重新写 open 和冷却时间，保留失败记录；本链的一次探测已经用完，后续等待不能补发第二次。权限或协议拒绝也不能当作恢复成功。'},
  code(circuitProbeProject,'src/circuit-read.ts','   try{','  async close'),
  {kind:'observe',text:'换成持续故障场景运行：'+failedProbe+'。即使又等了 650 ms，主服务调用仍应只有最初两次加一次失败探测。再检查停止：实际等待或探测中取消后，不得继续调用或接纳晚到结果。'},
  {kind:'text',text:'wait、MCP 请求和探测都使用原 deadline 与 AbortSignal，也扣减同一累计额度。这里没有后台定时器自动重连。连接已断开时，这次探测仍可能失败；它应留下错误并继续暂停。'},
  {kind:'check'},
 ]},
 {...common,id:'verify-query-fallback',title:'核对替代查询的授权与事实',order:1420,check:'circuit-fallback',starter:circuitFallbackStarter,reference:circuitFallbackProject,
 prerequisites:['能区分服务暂停、正在探测和恢复成功，并核对实际调用次数'],legacyTopics:['14.4'],blocks:[
  {kind:'observe',text:'选持续服务故障，查询“2026-10华东线上销售额”。完成本课后，轨迹应出现真实 query_sales_backup 调用；已核事实仍是 120000 分、s5 和 course-sales-v1。备用工具先返回 candidate，核对通过后才能成为 query_sales 的事实。'},
  {kind:'text',text:'本课镜像是课程提供的受控副本。主来源和镜像都必须满足当前授权，且回答同一组筛选条件。权限拒绝、协议错误或参数错误直接保留失败；服务已 open 也不扩大镜像的授权月份。'},
  {kind:'task',text:'复核已提供的 resolveSources：普通 dataset/rows 输入作为同一主来源和课程镜像；显式 {primary, backup} 分别选择两份快照，backup: null 表示没有镜像。未注入数据时才使用工程夹具；显式 null、坏结构或缺字段不能悄悄回到默认数据。MCP 服务取 primary，本地镜像取 backup。本课只改备用查询的权限和结果核对。'},
  code(circuitFallbackProject,'src/circuit-sources.ts'),code(circuitFallbackProject,'src/mcp-service.ts'),
  {kind:'task',text:'query_sales_backup 的注册与 candidate 包装已提供，起点返回的读取函数仍抛 fallback_unavailable。本课实现这个异步函数：先校验本次镜像权限并检查剩余额度，再实际调用备用工具。本课程只允许 2026-09 和 2026-10。用 queryFactSchema 和 factKey 对照 candidate 与主来源当前授权快照：dataset 标识、rowIds、amountCents、filters、unit 及其它事实字段都要一致。'},
  code(circuitFallbackProject,'src/circuit-fallback.ts'),{kind:'diff',file:'src/circuit-fallback.ts'},
  {kind:'text',text:'candidate 是待核对结果。外层重试记录不能先把它存入已核事实；只有完整契约核对成功，queryExecutor 才返回事实并进入原工具回执。计算方法可不同，结果和依据必须满足同一要求。'},
  {kind:'observe',text:'检查使用变化金额、旧 dataset、不同 rowIds 和不可用镜像。等价副本应返回新数据的真实结果；不等价或缺失副本保留 fallback_not_equivalent/fallback_unavailable，并留下缺项。再查询 2026-11：无论主服务是否已 open，都不能调用镜像来绕过 mcp_permission。'},
  {kind:'text',text:'这里保留 queryExecutor 这个已有读取接点，自己的筛选与金额计算仍放在 sales-query.ts。跨服务切换与浏览器兜底留给选修；本课只需课程查询服务和镜像。'},
  {kind:'check'},
 ]},
 {...common,id:'keep-partial-report',title:'保留已核事实并生成部分报告',order:1430,check:'circuit-partial',starter:circuitPartialStarter,reference:circuitPartialProject,
 prerequisites:['会拒绝不等价镜像，并保留已经核验的事实与失败回执'],legacyTopics:['14.7'],blocks:[
  {kind:'observe',text:'先正常运行“2026-10华东线上销售额”，核对 report.completeness 为 complete、missing 为空。再准备主来源可查、镜像不可用的场景：先保存当前工程检查点，在 circuit-sources.ts 的普通数据分支把 return {primary:value,backup:value} 改为 return {primary:value,backup:null}，另存“无镜像观察版”，选择只让华南查询失败的课程故障。然后新建任务，输入“2026-10华东和华南线上销售额”。先继续查询，再读取保存的状态。观察结束后恢复 backup:value 并运行完整检查；旧任务仍绑定观察版源码，回看时恢复对应代码检查点。'},
  {kind:'text',text:'完成缺项接线后，华东查询已成功、华南仍缺事实时，任务先保存 partial-report。下一阶段让模型依据已有事实和缺项写正文，完成后保存 partial 并进入 handoff。当前返回的是“部分结果，待人工处理”，尚未生成或交付已批准文件。'},
  {kind:'task',text:'missingSchema 与 missingFor 已提供。它们从原错误回执保留 callId/code，按相同 callId 找到最近失败观察的 filters。没有可确认条件时写 null，不能补猜范围。未完成的比较期间也要列入 missing。成功事实原样保留，不用失败结果填零或凑出完整比较。'},
  code(circuitPartialProject,'src/circuit-report.ts'),
  {kind:'task',text:'在已有 generateReport 中，保留“没有已核事实就结束”的判断，移除对所有非空 missing 直接抛错的分支，把 missingFor 的结果交给 composeReport。报告的 completeness/missing 字段、模型请求和校验已提供：parseReport 核对原金额、来源及完整缺项条目的出现次数，允许重排，拒绝遗漏、重复或改条件；missing 非空只能是 partial。保留这些规则和自写正文指令，模型继续负责生成正文。'},
  code(circuitPartialProject,'src/report.ts','export async function generateReport','export async function composeReport'),code(circuitPartialProject,'src/report.ts','export function parseReport','export async function generateReport'),{kind:'diff',file:'src/report.ts'},
  {kind:'task',text:'修改 task-progress 的查询结果分支：有事实但还有 missing 时，从 blocked 改到 partial-report；没有事实仍为 blocked，完整事实继续 report。后续任务接线已提供：task-run 仅在 query 阶段调用 withCircuitQueries，partial-report 直接使用已保存事实写报告；完成 partial 后保留 handoff。taskSchema 核对这些位置与事实、报告、missing 是否一致，task-snapshot 只在新建时初始化，恢复缺字段仍拒绝。'},
  code(circuitPartialProject,'src/task-progress.ts','export async function advanceProgress','export async function runProgress'),line(circuitPartialProject,'src/task-run.ts','const next=state.position'),{kind:'diff',file:'src/task-progress.ts'},
  {kind:'task',text:'保留完整报告的原批准流程。prepare 遇到 partial 报告应拒绝提出完整审批，部分任务也不能进入 task-request、delivery 或 complete。已有 confirmed/requested/unknown 交付记录继续按原规则处理，不因生成部分正文而重发。'},
  line(circuitPartialProject,'src/report-approval.ts',"if(report.completeness==='partial')"),line(circuitPartialProject,'src/task-run.ts',"command.action==='task-request'&&state.missing.length"),
  {kind:'observe',text:'读取 partial-report 检查点时不应连接 MCP 或请求模型；继续报告阶段只有模型编写，没有重新查询。报告列出华南缺项，并保留华东金额和来源。之后重复继续只读回原 handoff。若完全没有可核事实，就保留失败与接管信息，不生成缺依据的报告。'},
  {kind:'text',text:'程序核对结构化事实和缺项，不证明全部自然语言表达正确，正文仍需人审读。正式文件需要新的明确请求与可信批准；本课不增加部分文件审批状态机。'},
  {kind:'check'},
 ]},
 {...common,id:'circuit-budget-challenge',title:'在故障与预算下结束本次任务',order:1440,check:'circuit-challenge',starter:circuitChallengeStarter,reference:circuitProject,
 prerequisites:['能生成经核对的部分报告，且不会把 partial/handoff 送入完整批准或交付'],legacyTopics:['14.1','14.7','14.10'],blocks:[
  {kind:'observe',text:'起点保留 candidate 的结构检查，却跳过与主来源的 factKey 比较。先核对正常路径仍能查询并生成完整报告，再用持续服务故障、失败探测和不等价镜像运行当前工程。把实际 MCP 请求数、probe 次数、备用工具调用和最终缺项放在一起看，确认已有事实保留，未完成部分没有变成“成功”。'},
  {kind:'task',text:'先恢复候选与主来源的完整等价核对。结构合法但 dataset、rowIds、金额或条件不同，仍须返回 fallback_not_equivalent。可保留自己的等价比较实现，随后用同一批变化数据和失败检查验证。'},
  {kind:'diff',file:'src/circuit-fallback.ts'},
  {kind:'task',text:'沿用原 resources 与 retry.used，探测、MCP 请求、备用查询、等待和模型正文都消耗同一份额度。派发前预留必要的结束与保存步骤；余额为零或运行已取消时，不创建新请求、连接或执行器来继续。预算不足以写正文时，保留已核事实与未完成位置，不能宣称已生成部分报告。'},
  code(circuitProject,'src/circuit-read.ts','  async read(','   try{'),code(circuitProject,'src/circuit-fallback.ts',' let sequence='),
  {kind:'task',text:'复查闭链规则：handoff 直接返回；未结算的 running 只能交接。相同状态对象中的 consecutiveFailures、probes、remoteAttempts 与累计余额都不重置。再次调用旧 helper、创建新 session 或恢复到新 Worker，也不能重开已结束的自动链；已关闭的查询包装应拒绝调用。'},
  line(circuitProject,'src/circuit-read.ts',"if(!active)throw circuitError('circuit_closed')"),code(circuitProject,'src/task-run.ts',' const save=',' const requireModel='),
  {kind:'task',text:'分别在网页和独立包重建运行环境：网页保存查询或 partial-report 后真正刷新；下载当前个人源码，在独立目录建立任务，退出 Node 再启动。核对原事实、缺项、源码摘要和已用额度，继续时只执行尚未完成且仍合法的步骤。包不带私密任务或批准，这不是网页任务向本地迁移。'},
  {kind:'observe',text:'在真实等待或探测时停止，然后从新运行读取同一任务。保存的 running 应变为人工交接，模型、MCP 和工具都不再派发。再检查权限拒绝、来源不等价以及原 requested/unknown 交付：它们都不能通过重新等待、探测或审批清除不确定性。'},
  {kind:'text',text:'用当前工程运行检查，保留实际轨迹与失败原因。课程服务、受控镜像和模拟故障足以完成这次挑战；结果不能证明真实供应商质量或生产备用服务可用。'},
  {kind:'check'},
 ]},
];
