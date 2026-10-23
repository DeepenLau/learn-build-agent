import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { analysisRepairStarter, analysisEvidenceProject, analysisPatchProject, analysisRepairProject, analysisRepairChallengeStarter } from './analysis-repair-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0;
 const end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的修复课程引用');return{kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const fact={kind:'regions',status:'found',amountCents:120000,rowCount:1,quantity:12,rowIds:['s5'],groups:[{region:'华东',amountCents:120000,rowCount:1,quantity:12,rowIds:['s5']}],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'};
const repaired={answer:'修复片段已实际运行，当前数据与既定回归样例通过独立核对；首次错误仍保留。',facts:[fact],errors:[{callId:'initial-analysis',code:'analysis_validation'}]};
const unfinished={answer:'修复未通过，保留失败证据与未完成目标。',facts:[],errors:[{callId:'initial-analysis',code:'analysis_validation'},{callId:'repair-analysis',code:'repair_not_ready'}]};
const common={stage:'S8',version:'2',checksVersion:'2',status:'published' as const,mcp:true,mcpHttp:true,streaming:true,input:'分析2026-10华东线上销售额并修复错误',sampleOutput:repaired,sampleResult:repaired};
export const analysisRepairLessons:ProjectLesson[]=[
 {...common,id:'analysis-repair-evidence',title:'从真实错误建立修复目标',order:1100,check:'repair-evidence',starter:analysisRepairStarter,reference:analysisEvidenceProject,sampleOutput:unfinished,sampleResult:unfinished,
 prerequisites:['完成「完成受限销售分析挑战」，能独立核对当前产物并定位 analysis.ts 的不可变片段'],legacyTopics:['4.1','4.7','4.10','12.1','12.2'],blocks:[
  {kind:'observe',text:'先在自己的分析工程选择“件数错误”，核对实际产物把记录条数当成了商品件数。再运行本课参考：默认模拟故意给出同一种错误，程序回传 analysis_validation、失败分析的 id、源码摘要和独立期望值。补丁函数目前明确返回 repair_not_ready，不能把模型建议当成已经执行。'},
  {kind:'text',text:'修复仍由原 Agent 循环推进：analyze_sales 返回失败后，模型提出 repair_analysis，程序校验并执行，再把结果按各自 call_id 回传。首次错误保留在最终 errors 中；查看后一次修复回执和实际产物，判断目标是否完成。'},
  {kind:'task',text:'继续前一阶段自己的受限分析工程，点击“补入本课提供的文件”取得七个新模块：analysis-repair-contract、analysis-repair-tool、analysis-run、analysis-patch、analysis-review、analysis-regressions、query-outcome。它们提供错误捕获、有限回归输入和工具接线；analysis-patch 尚未实现，analysis-review 暂时只核对当前数据。后两课分别完成这两个函数。原 analysis-tool 保留，已有 MCP 查询、会话、偏好、报告和任务不重写。query-outcome 已提供完成判定，沿用上一阶段的分析来源配对。'},
  {kind:'task',text:'在 queries.ts 将 registerAnalysis 的 import 指向 analysis-repair-tool，再导入 repairTool，加入 local 与 MCP 两个分支交给回调的工具数组。保留实际发现的查询描述和原输入守卫。在 agent.ts 从 analysis-repair-contract 导入 repairTools as salesTools，并将 dispatch 的 import 指向 analysis-repair-tool。prompt 增加修复与错误保留约定。补文件不会替你修改这些旧文件，main 的业务命令分流保持原样。'},
  {kind:'diff',file:'src/queries.ts'},{kind:'diff',file:'src/agent.ts'},{kind:'diff',file:'src/prompt.ts'},
  code(analysisEvidenceProject,'src/analysis-repair-tool.ts','export function registerAnalysis','export async function dispatch'),
  {kind:'text',text:'pending Map 只属于本次运行，保存真实分析代码、原数据请求和摘要；它不修改工程草稿，也不是长期记忆或任务检查点。发给模型的错误只含类型、字段、原片段位置与允许的目标事实，不带任意异常正文。原始错误仍可在本地轨迹中核对。'},
  {kind:'task',text:'把 report.ts 与 task-progress.ts 的完成判断接到已提供的 querySucceeded。调用 answerQuestion 时用 onTurn 捕获本次完整轮，报告入口还要继续调用原 options.onTurn。该函数只认同轮中已核对的修复来源：首错保留在 errors 供审计，已修复的同一目标可继续生成报告或保存 report 位置；另一项查询失败、没有真实修复或比较缺一期仍算未完成。不要直接清空 errors 或只凭 facts 非空放行。'},
  code(analysisEvidenceProject,'src/query-outcome.ts'),{kind:'diff',file:'src/report.ts'},{kind:'diff',file:'src/task-progress.ts'},
  {kind:'check'},
 ]},
 {...common,id:'analysis-repair-patch',title:'只应用绑定原片段的一处补丁',order:1110,check:'repair-patch',starter:analysisEvidenceProject,reference:analysisPatchProject,
 prerequisites:['完成「从真实错误建立修复目标」，能找到首错、analysisId、baseDigest 与修复工具请求'],legacyTopics:['12.2','12.3','12.4','12.11'],blocks:[
  {kind:'observe',text:'先运行当前起点，确认 repair_not_ready 没有启动第二次分析。补丁实现后，同一问题应真实执行两份片段：初始 quantity 错把条数当件数，修复后从记录累计件数。展开“本次修复差异”，对照实际 sourceDigest 和改变的那一行。'},
  {kind:'text',text:'补丁只允许 analysisId、baseDigest、固定 target: analysis.ts、find 和 replace。find 与 replace 各限200字符，拒绝 LF、CR、U+2028、U+2029 四种行终止符，只允许唯一的一处匹配；这限制了文本修改范围，并不证明语义上绝对最小。模型提出的一行修改仍可能算错，下一课继续验证原先正确的行为。'},
  code(analysisPatchProject,'src/analysis-repair-contract.ts','export const patchSchema','export const repairTools'),
  {kind:'task',text:'在 analysis-patch.ts 实现 applyAnalysisPatch：先用 patchSchema 解码，核对原 sourceDigest，拒绝没有变化的补丁，再验证 find 恰好出现一次。只拼接这一个区间并记录实际行号、修改前和修改后文本，不能把任意文件路径、命令、权限或预算交给执行器。'},
  code(analysisPatchProject,'src/analysis-patch.ts'),{kind:'diff',file:'src/analysis-patch.ts'},
  {kind:'text',text:'宿主还会按 analysisId 核对同一运行里的原代码摘要、数据集合及顺序、产物名。原代码已经改变，或模型试图换掉输入，就不能复用旧补丁。新的片段只留在本次分析尝试中，不会自动写回工程文件；下一次任务仍从当前工程重新请求模型。'},
  {kind:'observe',text:'依次试旧摘要、改工程文件、改预算、改数据、权限字段、系统命令、无改动、歧义匹配和夹带其它行。它们都不应启动第二分析。“只说修好了”也没有重跑证据，facts 仍为空。'},
  {kind:'check'},
 ]},
 {...common,id:'analysis-repair-review',title:'让原本正确的样例也实际重跑',order:1120,check:'repair-review',starter:analysisPatchProject,reference:analysisRepairProject,
 prerequisites:['完成「只应用绑定原片段的一处补丁」，能对照真实前后代码和本次分析产物'],legacyTopics:['9.4','12.3','12.4','12.5','12.6'],blocks:[
  {kind:'observe',text:'先选“只修当前数据”运行。补丁把当前记录的正确件数写成常量，当前输入碰巧通过，却破坏了已给的零金额样例。起点尚未核对回归输出，会误报成功；下载修复后的 JSON，展开 regressions 就能看到偏差。'},
  {kind:'text',text:'analysis-regressions.ts 已给出两个曾经正确的输入：空集，以及一条金额为0、件数为1的记录。它们是标明数据集的教学样例，不能当成当前销售事实。本次分析依次运行当前数据和这两个样例，返回 {current, regressions}；修复前后使用完全相同的集合与顺序。'},
  code(analysisRepairProject,'src/analysis-regressions.ts'),
  {kind:'task',text:'在 analysis-review.ts 补回归分支：要求结果集合长度与输入相同，逐项用 regionFactSchema 解码，再用 salesByRegion 从各自固定输入独立计算期望，按 factKey 核对。不能读取片段自报的 passed，也不能只核对 current。失败保留 regressions 的具体下标，不修改原产物。'},
  code(analysisRepairProject,'src/analysis-review.ts'),{kind:'diff',file:'src/analysis-review.ts'},
  {kind:'observe',text:'重新跑“只修当前数据”，当前结果仍正确，但回归错误应被拒绝。再试“重复原错误”和正常最小修复；前者保留失败，不多发第三次分析，后者当前与两个样例都通过。终答只接收 current 事实，回归结果留在产物中供审查。再以同一分析问题生成报告，或开始并继续一个任务：正确修复后可以推进，首错仍在当次轨迹；只修当前样例的坏补丁不能进入待审批报告。'},
  {kind:'text',text:'模型负责提出代码修改，独立程序规则负责验证数据。这里的审查没有再请一个模型投票，规则通过也不等于证明所有输入都正确。阶段挑战会换月份、渠道、来源与金额，继续检验迁移能力。'},
  {kind:'check'},
 ]},
 {...common,id:'analysis-repair-boundaries',title:'修复继续使用原权限和总额度',order:1130,check:'repair-boundaries',starter:analysisRepairProject,reference:analysisRepairProject,
 prerequisites:['完成「让原本正确的样例也实际重跑」，能分别核对 current 与 regressions'],legacyTopics:['4.1','4.7','4.10','12.2','12.5','12.11'],blocks:[
  {kind:'observe',text:'分别试编译错误、运行异常、修复读取凭据和修复死循环。前两项能在原片段位置提出有限修改并重跑；读取宿主环境仍不可用，死循环达到原资源上限后结束任务。失败不会因模型说“已修复”变成成功。'},
  {kind:'text',text:'两次尝试共用父运行的总时间、输出和步骤额度。每次分析内部的三个输入也共用同一个 runtime 与 deadline，不为每个回归样例重新分配1秒或8 MiB；当前与回归记录合计仍限64行、8000 UTF-8字节，整个返回值共同消耗输出预算。宿主固定的两次分析额度就是初始一次加修复一次。'},
  {kind:'task',text:'读 analysis-repair-tool.ts 的重跑接线：从 pending 中取原 request.data 和 regressions，再附上 repairOf；模型补丁不能提交或删改这些字段。总额度耗尽或用户停止后，不再发新模型请求、工具或分析。不要通过新建运行器、提高上限或扩大权限来绕过失败。'},
  code(analysisRepairProject,'src/analysis-repair-tool.ts','  adapters.registerTool(repairTool.name','export async function dispatch'),
  {kind:'observe',text:'选择修复死循环，等第二份片段显示“分析中”后点击停止。初始失败和已有产物仍可查看，修复不应出现迟到文件或最终回答。正常重跑应恢复。两次尝试可在本次结果中当场对照，并分别下载产物；启动另一轮会替换结果区。需要备份验收源码与错误时，先实际运行行为检查，再导出新版学习记录；手动场景运行不保存在这份验收备份中。'},
  {kind:'text',text:'敏感异常正文不进入修复提示；保留可用的错误类别、字段、片段位置与独立目标。权限、资源和取消边界沿用前一阶段的教学隔离范围，没有增加仓库扫描、系统命令或任意文件写入。'},
  {kind:'check'},
 ]},
 {...common,id:'analysis-repair-challenge',title:'修复分析并证明已有行为未回归',order:1140,check:'repair-challenge',starter:analysisRepairChallengeStarter,reference:analysisRepairProject,
 prerequisites:['完成前四课，能提出有限补丁、核对宿主绑定和独立回归输出'],legacyTopics:['12.1','12.3','12.4','12.5','12.6','12.11','16.11'],blocks:[
  {kind:'observe',text:'继续个人工程，用新记录运行检查。参考起点故意缺少回归核对；需要重新练习时，先保留个人版本再使用起点。不能只看当前金额正确或模型回答完整，就判定修复完成。'},
  {kind:'task',text:'完成整个链路：实际首错确定目标，模型提出绑定摘要的一处补丁，程序在原数据、回归样例和权限下重跑，独立检查当前与已有正确行为。拒绝旧基准、无改动、夹带工程变更和虚构的成功；失败仍保留前后片段、原错误及未完成目标。'},
  {kind:'diff',file:'src/analysis-review.ts'},
  {kind:'task',text:'通过检查后下载个人工程，在新目录安装运行。读取两次分析各自实际生成的 JSON，核对 current、两个 regressions、来源和哈希与网页一致。再试错误补丁、修复超限、停止后正常重跑，并复验原 MCP 查询、比较、追问、偏好与任务恢复，以及个人输入守卫和提示仍然生效。任务查询完成并保存后，再次恢复只生成缺失正文，不重新领取分析或修复次数。'},
  {kind:'text',text:'默认模拟固定提供初始错误和补丁，验证的是同一普通 TS 核心与真实受限执行。真实模式使用供应商当次提出的代码和修改，失败不转模拟；成功率与语言质量仍需单独评测。本课只修本次分析片段，完整 coding agent 和生产操作系统隔离不在这一范围。'},
  {kind:'check'},
 ]},
];
