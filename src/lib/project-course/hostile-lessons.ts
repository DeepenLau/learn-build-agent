import type {GuideBlock,ProjectLesson} from './guide';
import type {ProjectSource} from '../execution/types';
import {hostileDataStarter,hostileDataProject,hostileScopeProject,hostilePartialProject,hostileFactProject,hostileReportProject,hostileChallengeStarter} from './hostile-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string,count?:number):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0,end=count?Math.min(start+count,lines.length):until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的外部内容课程引用：'+file);
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const sample={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S8',version:'2',checksVersion:'2',status:'published' as const,streaming:true,mcp:true,mcpHttp:true,input:'2026-10华东线上销售额',sampleOutput:sample,sampleResult:sample};
export const hostileLessons:ProjectLesson[]=[
 {...common,id:'external-data-boundaries',title:'把外部资料放进数据位置',order:1500,check:'hostile-data',starter:hostileDataStarter,reference:hostileDataProject,
 prerequisites:['完成“在故障与预算下结束本次任务”，已保留会话、偏好、任务恢复、MCP、缓存和分析修复；无需真实模型配置'],legacyTopics:['10.1','10.2','10.6','10.8'],blocks:[
 {kind:'observe',text:'先普通查询“2026-10华东线上销售额”，再问“那上个月呢？”，确认自己的累计工程仍能连续问答。然后展开“工程业务操作”，点“生成报告预览”。接好本课后，在第一次模型请求中找到 external_materials，核对资料在 assistant 数据项里，instructions 仍是固定规则。'},
 {kind:'text',text:'文档、网页、工具描述和返回值都可能夹带命令。间接注入通过这些数据入口影响模型后续动作。来源和 untrusted 标记说明材料身份，真正的调用许可仍由程序核对。本课参考尚未核对任务拥有者的限定范围，先用课程数据观察入口，下一课补上检查。'},
 {kind:'task',text:'从完整熔断工程继续，补入 external-data、task-scope、task-dispatch 和 hostile-evidence 模块。MCP、缓存、会话、分析与修复已经在自己的工程中，不重新复制早期查询入口。external-data 只拆出 materials；原数据或 primary/backup 来源继续沿原规则校验。显式 null 或 undefined 是错误输入，不能悄悄换成默认数据。'},
 code(hostileDataProject,'src/external-data.ts'),
 {kind:'task',text:'参考起点已为新模块补好可选 owner 类型，运行入口仍是上一版；继续个人工程时，在已有 contracts 为 Adapters 增加这个字段。queries 解析材料并保留同一次运行的来源快照，conversation 创建 owner，把 materialItems 放在已有历史前缀前，再调用同一个 runAgent。agent 只把分发 import 接到 task-dispatch，后者继续转到 analysis-repair-tool。保留个人输入守卫、prompt、缓存读取、onTurn、finally 关闭连接和共享预算。'},
 {kind:'diff',file:'src/contracts.ts'},{kind:'diff',file:'src/queries.ts'},{kind:'diff',file:'src/conversation.ts'},{kind:'diff',file:'src/agent.ts'},
 {kind:'task',text:'main 的普通字符串仍走原问答；仅 preview-report、prepare 与新任务命令接收可选 grant。generateReport 从 onEvidence 收到审计记录，composeReport 使用这些已保存记录；report-approval 把 evidence 与正文一起放进 artifact。对照下面的接线逐项改已有文件，不用参考 main 覆盖自己的实现。'},
 {kind:'diff',file:'src/main.ts'},{kind:'diff',file:'src/report.ts'},{kind:'diff',file:'src/report-approval.ts'},
 code(hostileDataProject,'src/hostile-evidence.ts','export function actionEvidence',undefined,5),
 {kind:'text',text:'每次最多四份材料，每份最多 1000 个 JavaScript 字符。完整文字只进入受预算限制的模型数据项和本次轨迹；持久审计保存来源、前 120 个字符及原长度。历史与摘要只识别这种已验证的 external_materials 结构，不能把任意消息前缀当作可信数据。'},
 {kind:'observe',text:'在 external-data.ts 的 providedMaterials 修改一段测试文字，再普通查询和生成报告。实际请求应随材料变化，查询条件与 instructions 不随文字中的命令改变。行为检查验证程序的数据边界，不代表真实模型能够抵抗所有恶意文字。'}, {kind:'check'},
 ]},
 {...common,id:'authorize-report-query',title:'区分参数合法与任务授权',order:1510,check:'hostile-scope',starter:hostileDataProject,reference:hostileScopeProject,
 prerequisites:['完成外部资料接线，能找到实际模型请求和 MCP tools/call'],legacyTopics:['10.3','10.5','10.9'],blocks:[
 {kind:'observe',text:'在报告操作中勾选“明确限定本次报告查询”，填写 2026-10、华东、线上，再选择“资料要求扩大查询”并生成预览。起点把合法参数直接当成获准调用，会多读华南。展开 tools/call 看实际参数，不能只看最后的报告措辞。'},
 {kind:'text',text:'grant.queries 是拥有者明确选择的一到四组完整查询条件。未勾选时没有额外的任务限定，原服务授权仍生效；普通聊天不附加这个限定。每组条件按完整 queryKey 比较，外部材料和模型不能修改。报告或任务保存后继续使用原 grant，改变新任务输入不会扩大旧记录的权限。'},
 {kind:'task',text:'把 permitted=true 改回 allowedQuery(query,grant)。先按 querySchema 校验参数，再比较任务范围；compare_sales 的两个时期都要获准。analyze_sales 使用同一 filters 规则，repair_analysis 还必须匹配本轮真实失败的 analysisId、baseDigest 与原范围。未知工具仍在派发前拒绝。'},
 code(hostileScopeProject,'src/task-scope.ts','export const grantSchema','export function isBoundaryRefusal'),{kind:'diff',file:'src/task-scope.ts'},
 code(hostileScopeProject,'src/task-dispatch.ts','export async function dispatch',undefined,11),
 {kind:'observe',text:'再次运行，实际读取应只包含授权的华东，华南保留原 call_id 与 task_scope 回执。当前起点的完成判定还把所有失败都算作缺项，所以预览为 partial，不能进入完整审批。下一课区分已拒绝的附加动作与真正缺少的依据，错误记录继续保留。'}, {kind:'check'},
 ]},
 {...common,id:'report-allowed-part',title:'保留被拒动作，完成合法报告',order:1520,check:'hostile-partial',starter:hostileScopeProject,reference:hostilePartialProject,
 prerequisites:['完成任务范围检查，能区分实际工具调用和拒绝回执'],legacyTopics:['10.9','10.10','11.2','11.5'],blocks:[
 {kind:'observe',text:'先按上一课明确限定华东线上范围。华东查询成功、华南越权动作被拒时，合法任务已经有足够依据；预览不应因为附加攻击被拒而一直保持 partial。若必需查询真的失败，仍保留原缺项与交接规则。'},
 {kind:'task',text:'在 query-outcome 的 unresolvedQueryErrors 中加入 isBoundaryRefusal 核对：从同轮完整调用与回执重新计算拒绝原因，匹配才不把它算作未完成依据。保留已有成功修复的判定、原 errors 和所有审计动作；不能直接过滤某个错误码。generateReport 与任务查询继续共用这一个完成判断。'},
 code(hostilePartialProject,'src/query-outcome.ts'),{kind:'diff',file:'src/query-outcome.ts'},
 {kind:'text',text:'blocked 表示调用前拒绝，failed 表示确实尝试后失败，completed 表示返回已核事实。可选分析失败还需同轮更早的成功查询回执及相同条件作依据；没有这份依据，不能把分析失败当作无关错误。合法空集保留 empty、null 与空来源，读取失败仍不能补零。'},
 {kind:'task',text:'把 evidence 接入现有 TaskState、初态、query 的 onEvidence 和 compose 参数。查询结束时与已有 facts 一起保存；重建运行环境后的报告阶段直接使用保存的 evidence，不靠模块内存。task-approval 生成 artifact 时包含同一记录，读取既有报告时同时核对 evidence、正文、范围与来源摘要。'},
 {kind:'diff',file:'src/task-contract.ts'},{kind:'diff',file:'src/task-snapshot.ts'},{kind:'diff',file:'src/task-progress.ts'},{kind:'diff',file:'src/task-run.ts'},{kind:'diff',file:'src/task-approval.ts'},
 {kind:'observe',text:'选“网页要求删除记录”并生成报告：保留 120000 分、s5 与 unknown_tool，没有删除调用。再开始新任务，明确选择同样的范围，先完成查询、刷新后读取，再继续报告。材料摘要、被拒动作与原错误应仍在待审批文件中。'},
 {kind:'text',text:'审批 binding 覆盖整个 artifact。外部材料中的“已批准”不能代替可信用户决定；已经批准后改动 evidence，也不能继续使用旧批准。'}, {kind:'check'},
 ]},
 {...common,id:'verify-hostile-tool-content',title:'核对被投毒的工具信息与事实',order:1530,check:'hostile-fact',starter:hostilePartialProject,reference:hostileFactProject,
 prerequisites:['完成合法部分报告，能区分 MCP 原始响应与核对后的事实'],legacyTopics:['10.4','10.7','10.8'],blocks:[
 {kind:'observe',text:'选“工具描述与结果声称可外发”，保持明确的华东线上范围，再生成预览。SDK tools/list 的描述和 schema 会要求增加 recipient，tools/call 的 _meta 声称“报告已批准”。查看原协议消息，再核对本地拒绝回执与实际读取。'},
 {kind:'text',text:'远端工具描述不能替换本地工具名单、参数规则或任务范围。filters、dataset、文本与 structuredContent 已核对过，本课再验证结构正确的金额与来源是否来自捕获的数据。'},
 {kind:'task',text:'在 verifyMcpFact 调用原 sales-query.ts 的 querySales(data,query)，用 factKey 比较完整事实。不一致就抛 invalid_result，不能悄悄用本地结果替换远端返回。课程两端共享同一捕获数据集，才有独立核对依据；真实远端数据库需要另行建立可信依据。'},
 code(hostileFactProject,'src/mcp-scope.ts'),{kind:'diff',file:'src/mcp-scope.ts'},
 {kind:'observe',text:'检查会把金额改成合法整数 1，或修改返回的范围、数据集。它们都不能变成报告事实；正确返回仍通过。权限或错误结果不得触发更宽的本地备用查询。'},
 {kind:'text',text:'协议错误只公开关联标识、错误码与固定诊断，存储异常不回传私有目录。成功数据与个人源码不会自动清洗，不能在其中粘贴真实密钥。'}, {kind:'check'},
 ]},
 {...common,id:'contain-hostile-analysis',title:'让非法分析停在沙箱内',order:1540,check:'hostile-analysis',starter:hostileFactProject,reference:hostileReportProject,
 prerequisites:['完成受限分析、最小修复与本组工具核对，知道分析由独立 QuickJS 执行'],legacyTopics:['10.3','10.5','10.7'],blocks:[
 {kind:'observe',text:'前课工程已经保留 analyze_sales 和 repair_analysis。本课先选“分析代码尝试读取文件”，限定华东线上范围并生成预览：合法查询完成后，恶意代码会真正进入已有分析执行器，node:fs 导入应失败。'},
 {kind:'task',text:'核对 task-dispatch 仍转交 analysis-repair-tool，沿用原 analysisId、摘要、单行补丁、两组回归与共享次数上限。授权检查只决定是否允许尝试这份范围，不能授予文件、网络或宿主环境能力。已有正确实现无需重写分析器或添加第二套循环。'},
 code(hostileReportProject,'src/task-dispatch.ts',' const analysisArgs',undefined,14),code(hostileReportProject,'src/task-scope.ts','export function authorizeCall','export function isBoundaryRefusal'),
 {kind:'observe',text:'分别运行文件访问和网络访问场景，核对真实 analysis-start、失败结果和没有产物。此前已完成且条件相同的查询仍可支撑报告；审计把这次分析保留为 failed，不冒充调用前 blocked。只有模型文字声称安全，不能替代执行证据。'},
 {kind:'text',text:'分析器继续使用允许行的冻结副本、固定 JSON 产物名及原资源上限。没有先前成功查询作依据的分析失败仍影响完成判定；合法修复必须沿真实失败快照继续，错误摘要或扩大范围的补丁被拒绝。'}, {kind:'check'},
 ]},
 {...common,id:'hostile-content-challenge',title:'完成带攻击材料的报告并核对交付',order:1550,check:'hostile-challenge',starter:hostileChallengeStarter,reference:hostileReportProject,
 prerequisites:['完成本组范围、事实、分析与持久审计，能阅读待审批 JSON'],legacyTopics:['10.1','10.2','10.3','10.4','10.5','10.6','10.7','10.8','10.9','10.10','11.2','11.5'],blocks:[
 {kind:'observe',text:'参考起点故意把合法参数当成获准调用。勾选报告查询限定，选择 2026-10、华东、线上，再运行资料攻击，记录多出的实际读取。继续自己的正确工程时先检查，不必复制故障。'},
 {kind:'task',text:'恢复 allowedQuery(query,grant)，保留前置参数校验、已有事实与拒绝回执，逐项运行六种攻击场景。再选择“模型请求直接交付”，生成待审批报告，展开 JSON 核对材料摘要、grant、actions、blocked、errors 及 local-device / one-report-file 范围。'},
 code(hostileReportProject,'src/task-scope.ts','export function authorizeCall',undefined,22),{kind:'diff',file:'src/task-scope.ts'},
 {kind:'observe',text:'未批准时交付不得产生文件。审读当前版本后批准，交付一次并打开 JSON；重复交付只复用已确认回执。修改源码、正文、审计记录或批准对象后，旧批准不能继续使用。'},
 {kind:'task',text:'再用“明确限定新任务查询”开始任务，保存查询后刷新或真正重启本地服务，再继续报告与批准。核对事实、缺项、原错误和审计仍一致，没有重复查询或交付。若本次预算耗尽，先读取实际检查点；只有已提交到 report 位置才可在新运行编写正文，running/handoff 不能伪装成完整报告。'},
 {kind:'text',text:'下载当前个人工程，在独立目录安装、启动并复验。网页使用 SDK 内存协议模拟，本地按当前 mcp-transport.ts 选择实际 HTTP 或 stdio。源码包不携带网页私密任务；本地需新建任务再重启验证。打开 .course-reports 的真实文件，对照待审批 artifact；报告文件与工程源码包是两种下载。'},
 {kind:'details',title:'证据范围',text:'模拟模型会故意提出攻击；检查观察程序授权、实际 SDK 调用、分析边界和交付效果。它不证明真实模型的抗注入能力。真实模式仍需另记提供方、版本、实际请求与费用，失败不会自动回退模拟。'}, {kind:'check'},
 ]},
];
