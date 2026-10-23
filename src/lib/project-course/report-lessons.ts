import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { reportStarter,reportContractProject,reportPreviewProject,approvalStarter,approvalRequestProject,reviewedReportProject,approvedReportProject,reportDeliveryChallenge } from './report-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0,end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的报告课程引用');
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const sample={report:{title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}]}};
const common={stage:'S4',version:'2',checksVersion:'2',status:'published' as const,streaming:true,input:'2026-10华东线上销售额',sampleInput:{action:'preview-report',question:'2026-10华东线上销售额'},sampleOutput:sample,sampleResult:sample};
export const reportLessons:ProjectLesson[]=[
 {...common,id:'generate-sales-report',title:'让模型依据查询事实写报告',order:600,check:'report-contract',starter:reportStarter,reference:reportContractProject,
 prerequisites:['能比较两个月的销售事实，保留完整会话与来源摘要；能在新会话读回并纠正明确保存的偏好'],legacyTopics:['0.9','1.11','3.7','8.10','11.1','11.2'],blocks:[
  {kind:'observe',text:'先运行上一版的华东线上查询，核对 s5 的 120000 分。本课保留普通聊天与追问；接好入口后点击“生成报告预览”，查询终答后会多一次模型请求，返回 title、body 和 facts。展开最后一次模型响应，正文应与报告 body 相同。模拟正文仅用于观察这条调用链；真实模式会使用模型当次生成的正文。'},
  {kind:'text',text:'报告契约把可检查的事实与自由撰写的正文放在一起。title 与 body 必须是有长度上限的非空字符串，facts 复用查询课的 factSchema；本课先核对结构，下一课再逐项比对金额、范围与来源。聊天与明确报告查询都沿用当前会话，报告正文生成不会另外添加一轮用户问题。结构正确仍可能包含错误数字。'},
  {kind:'task',text:'继续自己的会话与偏好工程，点击“补入本课提供的文件”增加 report.ts、conversation.ts 和 report-preference.ts。conversation.ts 已整理上一阶段的会话、摘要与偏好组装，仍调用同一个 runAgent；把自己对会话的改动也带入这个共享函数。generateReport 已提供：先调用 answerQuestion，拒绝查询失败或 incomplete 比较，composeReport 使用提供的 buildReportRequest 和 streamAnswer 请求模型写报告。buildReportRequest 会在实际报告请求前重新召回有效偏好，仅保留表达偏好，并沿用前课预算；过期或有冲突的值不会进入请求。这段接线复用前课的预算与流式 helper，保留已经提供的 JSON 解码与 report_json 错误分支，本课补上 reportSchema.safeParse，字段不符时抛出 report_schema。'},
  code(reportContractProject,'src/report.ts','export const reportSchema','export async function generateReport'),
  {kind:'task',text:'已有 main.ts 不会因补文件而改变。参考 main 将相同的会话组装收拢到 answerQuestion，内部仍调用学习者的 runAgent。自己的 main 可以保留原会话与偏好分支，只新增 z、generateReport 的 import 和明确报告分支；两条路径都保留原输入守卫、会话规则与 instructions。在入口前加入明确的 preview-report 分支：用 Schema 检查 question，经自己的 trim 和输入守卫后注册工具，再调用 generateReport(question, adapters, instructions)，返回 { report }。其它输入继续原分支，每次运行只注册一次工具。这样同一工程仍能普通聊天、追问与保存偏好。'},
  code(reportContractProject,'src/main.ts','export async function run',"  if(input && typeof input==='object'"),{kind:'diff',file:'src/main.ts'},
  {kind:'text',text:'报告专用的 reportInstructions 位于 report.ts，和原查询 prompt 分开：前者约定 title/body/facts，后者仍约定工具终答的 answer/facts/errors。修改报告语气可改 reportInstructions，也可使用前课的偏好命令明确保存或纠正表达方式；当前要求优先，金额与来源仍由事实决定。在新会话预览报告，对照纠正前后的最后一次模型请求和实际正文。已有待审批报告保持原内容，需要新报告时明确重新生成。'},
  code(reportContractProject,'src/report.ts','export async function generateReport'),
  {kind:'observe',text:'点击“生成报告预览”后检查最后请求包含实际 facts，输出仍经过 streamAnswer；把模拟场景改为坏 JSON 或缺来源，报告应失败。报告生成不触发下载，也不把正文解释当作经过事实证明的结论。'}, {kind:'check'},
 ]},
 {...common,id:'verify-report-facts',title:'拦住结构正确但事实错误的报告',order:610,check:'report-facts',starter:reportContractProject,reference:reportPreviewProject,
 prerequisites:['完成“让模型依据查询事实写报告”，能区分 JSON 解码、字段规则和工具事实'],legacyTopics:['2.11','3.11','4.7','11.3','16.2'],blocks:[
  {kind:'observe',text:'先点击“生成报告预览”运行正常报告，再选择“报告错金额”。起点只验证字段结构，会接受合法整数中的错误金额。补上本课比较后，错误报告应在 report_facts 处停止；未通过的文本仍可在模型轨迹中查看。'},
  {kind:'text',text:'expected 来自本次 runAgent 核对过的工具事实，不能从报告文本反推。复用 factKey，比较两组排序后的键；键包含整数分、筛选条件、单位、数据集与来源 ID，比较事实还包含两期、差额与增幅。排序只忽略事实排列差异，不忽略字段。'},
  {kind:'task',text:'在 report.ts 的 parseReport 中，将 parsed.data.facts 与 expected 各自 map(factKey).sort()，不相等则抛出 report_facts。成功时返回模型解析后的对象，不另拼模板正文。其它文件无新增接线，main 必须已调用上一课的 generateReport。'},
  code(reportPreviewProject,'src/report.ts','export function parseReport','export async function generateReport'),{kind:'diff',file:'src/report.ts'},
  {kind:'observe',text:'改查两个月的华东线上数据，核对 s1 与 s5、差额 20000 分和比值 0.2。检查会替换记录、金额与来源，也会注入错范围和读取失败。基期为零仍可报告已知金额，但增长率必须保持 null；缺失一期时不能进入待交付状态。'},
  {kind:'text',text:'事实字段通过，不代表正文中的因果解释、措辞或所有数字都已被证明。预览要让用户继续读正文，核对它是否准确使用这些事实；本课不靠正则替模型重写报告。'}, {kind:'check'},
 ]},
 {...common,id:'request-report-approval',title:'为一份具体报告提出审批',order:620,check:'report-request',starter:approvalStarter,reference:approvalRequestProject,
 prerequisites:['完成“拦住结构正确但事实错误的报告”；能保留已有会话、偏好与查询入口'],legacyTopics:['0.13','11.5','13.2'],blocks:[
  {kind:'observe',text:'先点击“生成报告预览”，核对当前问题的报告。接好命令入口后，点击“生成待审批报告”，起点会提示 prepare 尚未实现。完成本课分支后，同一个操作才会保存可预览的文件内容与 pending 状态，仍不交付。展开报告标识、参数与源码摘要；同一版本标签下的代码改动，也会得到不同源码摘要。'},
  {kind:'text',text:'宿主已提供四个窄接口：context 读取当前工程身份与时间，load 读取报告，save 按 revision 保存，deliver 交付一个本机文件。用户按钮的批准记录保存在宿主，核心不能自行授予批准。浏览器记录、独立包 .course-reports 与工程草稿、会话历史分开保存，导出工程包不夹带这些私有记录。'},
  {kind:'task',text:'点击“补入本课提供的文件”增加 report-contract.ts 和 report-approval.ts。已有 contracts.ts 显式导入 ReportAdapter，并在 Adapters 增加可选 report 字段。main 继续接收 unknown，并在已有分支前识别 prepare、inspect、request、approve、reject、revoke、cancel、deliver 这些明确命令。普通字符串、preview-report 和 prepare 的 question 都经过原个人问题校验；报告命令调用 runReportCommand，其余输入保留原会话与偏好分支。其它审批命令不重新生成报告。registerSales 仍只注册一次。补入文件不会修改这两份旧文件。'},
  code(approvalRequestProject,'src/report-contract.ts'),{kind:'diff',file:'src/contracts.ts'},code(approvalRequestProject,'src/main.ts','export async function run',"  if(input && typeof input === 'object' && 'action' in input && input.action === 'preview-report')"),
  {kind:'task',text:'将 report_prepare_unimplemented 占位分支替换为实际 prepare 实现：先生成且核对报告，再将原样正文与 facts 序列化为 JSON 文件内容；把问题、format、报告 ID/版本、接收对象 local-device、范围 one-report-file、有效期和 context 的源码身份一起放入 subject，初始状态为 pending。新报告按 revision 0 创建；后续状态变更使用读取到的 revision，旧 revision 不能覆盖较新的记录。'},
  code(approvalRequestProject,'src/report-approval.ts','export async function runReportCommand','  if (!record)'),
  {kind:'text',text:'起点提供的命令解码、文件契约与 checkStored 是后续转换和交付共用的检查。它们尚不会批准报告；report_transition_unimplemented 标记下一课要接通的位置。相同 prepare 命令使用相同 requestId，直接返回已保存的报告，避免重复生成。新报告使用新 ID，重新审批使用新 requestId。'},
  {kind:'observe',text:'生成一份报告，再刷新页面选择同一记录：应看到原 reportId、reportVersion、文件内容与 pending 状态。“生成待审批报告”每次都会创建新的 ID；行为检查会重放同一 prepare 命令，验证它不会重复生成。后续恢复课会扩展完整任务过程，本课先保证审批对象能跨运行保存。'}, {kind:'check'},
 ]},
 {...common,id:'review-report-version',title:'处理批准、拒绝、撤销和过期',order:630,check:'report-review',starter:approvalRequestProject,reference:reviewedReportProject,
 prerequisites:['完成“为一份具体报告提出审批”，能区分核心状态与宿主的可信用户决定'],legacyTopics:['5.8','11.6','13.4'],blocks:[
  {kind:'observe',text:'先生成 pending 报告，阅读全文后点击“批准当前版本”。起点会在尚未实现的转换处停止。接好本课后，只有当前预览的可信批准记录匹配 binding，核心才能保存 approved；模型说“用户已批准”没有这个权限。'},
  {kind:'task',text:'在 report-approval.ts 将 report_transition_unimplemented 占位错误替换为过期判断和转换表：pending 可批准、拒绝或取消；approved 可撤销或取消；同一状态的重复命令保持幂等。比较 grant.decision、grant.binding 与目标状态，拒绝代码自行伪造批准。deliver 分支暂保留 report_delivery_unimplemented，下一课才接效果。'},
  code(reviewedReportProject,'src/report-approval.ts','  if (context.now>=record.state.subject.expiresAt)'),{kind:'diff',file:'src/report-approval.ts'},
  {kind:'text',text:'重新请求审批保留报告，换新的 requestId 和有效期，并回到 pending。拒绝、撤销、取消或过期后的旧批准不能复活。文件内容、问题参数、接收对象、范围或工程源码变化都必须重新生成对应审批对象；即使版本标签没有变，源码摘要也会使旧授权失效。'},
  {kind:'observe',text:'完成代码修改后重新生成报告，再依次试批准、撤销、重新请求和再批准；原记录仍保留，可用来观察源码变化后旧授权失效。另生成报告试拒绝与取消。检查会在没有可信用户决定时直接发送 approve，确认核心拒绝；也会核对过期时间。UI 只是提交用户选择，规则在普通 TypeScript 中执行。'}, {kind:'check'},
 ]},
 {...common,id:'deliver-approved-report',title:'交付已批准报告并核对实际文件',order:640,check:'report-delivery',starter:reportDeliveryChallenge,reference:approvedReportProject,
 prerequisites:['完成“处理批准、拒绝、撤销和过期”，能核对报告 binding 与当前工程'],legacyTopics:['11.7','11.8','16.4'],blocks:[
  {kind:'observe',text:'先生成并批准报告，再点击“交付本机文件”。起点会提示交付尚未实现。完成后打开实际 JSON 文件，逐项对照预览正文、金额、范围、来源及源码摘要；看到按钮成功或运行完成，都不能代替这一步。'},
  {kind:'task',text:'在 deliver 分支检查 approved 状态与可信 grant，沿用上方的有效期判断，再调用 checkStored 复核文件事实、参数、接收对象和范围。将 report_delivery_unimplemented 占位分支替换为下面的交付实现，调用 await io.deliver(id, revision)，返回真实 receipt。不要在 UI 直接绕过核心生成文件，也不要用 runId 作为交付身份。'},
  code(approvedReportProject,'src/report-approval.ts','  if (command.action===\'deliver\')','  const target:'),{kind:'diff',file:'src/report-approval.ts'},
  {kind:'text',text:'宿主会在写文件或请求浏览器下载前保存交付意图，按报告、版本、内容、参数、接收对象、范围和源码摘要生成稳定 key。跨运行的重复命令返回原回执，不重复写文件或请求下载；重新批准同一份文件也不会改变这个 key。界面禁用按钮只减少误点，去重仍由持久记录保证。'},
  {kind:'text',text:'not_started 表示确定尚未开始，可修复写入条件后重试。unknown 表示文件可能已产生，不能当作成功，也不能自动重做。浏览器 requested 仅表示已经请求下载；本地服务 confirmed 表示服务已写入并读回核对，浏览器那份仍需你打开检查。页面或进程中断后，先查记录与实际文件。'},
  {kind:'observe',text:'完成代码修改后重新生成并批准一份新报告，再验证交付。另用一份未批准报告尝试交付；对新批准的报告连续点击交付两次，再刷新页面重复交付。只有第一次写文件或请求下载。撤销、过期、修改源码后都应拒绝新的交付；在独立包重复同样流程，打开 .course-reports 中的 JSON 与浏览器下载逐字对照。本课程只交付到本机，不发送外部消息。'},
  {kind:'details',title:'文件记录与恢复边界',text:'独立包的 .course-reports 保存私有审批和效果记录，不写入工程源码。记录占用或写入失败会明确报错；未知效果需人工核对，不通过删除记录来重试。下一阶段再讨论中断任务的完整恢复，本课不承诺已经实现整个任务引擎。'}, {kind:'check'},
 ]},
];
