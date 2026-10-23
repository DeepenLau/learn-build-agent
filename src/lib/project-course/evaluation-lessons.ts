import type {GuideBlock,ProjectLesson} from './guide';
import {evaluationCompleteProject,evaluationProject,evaluationStarter,evaluationRulesChallenge,evaluationBaseline} from './evaluation-projects';
const code=(file:string,from?:string,until?:string,count?:number):GuideBlock=>{
 const lines=evaluationCompleteProject.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.includes(from)):0,end=count?start+count:until?lines.findIndex((line,index)=>index>start&&line.includes(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的评测课程引用：'+file);
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const sample={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S9',version:'2',checksVersion:'4',status:'published' as const,streaming:true,mcp:true,mcpHttp:true,queryCache:true,input:'2026-10华东线上销售额',sampleOutput:sample,sampleResult:sample,reference:evaluationCompleteProject};
export const evaluationLessons:ProjectLesson[]=[
 {...common,id:'evaluation-trace',title:'沿关联标识核对一次任务',order:1600,check:'evaluation-trace',starter:evaluationStarter,reference:evaluationProject,prerequisites:['完成“完成带攻击材料的报告并核对交付”，已有累计查询、会话、偏好和任务能力'],legacyTopics:['13.1','13.2'],blocks:[
  {kind:'observe',text:'先普通运行自己的销售问题，再用报告控件预览，展开请求与工具轨迹。runId 区分运行，sequence 排列同一运行内的事件；callId 把模型提出的调用与回执配对，operationId 标识一次实际工具执行。重复点击运行时，不能拿前一次的回执补全本次缺少的事实。'},
  {kind:'task',text:'继续前一课自己的累计工程，先保存代码检查点，再点击“补入本课提供的文件”。evaluation.ts、evaluation-samples.ts、evaluation-rules.ts、evaluation-analysis.ts、evaluation-metrics.ts 和 evaluation-rating.ts 已提供，起点只有正常查询一个样本。规则与计量先作为脚手架使用，后面的“让事实和必要步骤决定通过”及“用相同样本比较两个实际版本”会分别拆解。本课只接入口。已有 main.ts 需要导入 runEvaluation，并在 run 函数开头、其它命令和能力初始化之前加入对象输入的 evaluation 分支，将 input 与 adapters.data 传入。普通字符串问题、个人输入守卫、报告命令和已有工具注册继续保留。'},code('src/main.ts','export async function run',undefined,2),{kind:'diff',file:'src/main.ts'},
  {kind:'text',text:'这条分支只读取评测计划或核对已捕获的运行记录。现有宿主依次启动两个源码快照，每个样本有独立数据、会话、偏好、任务与审批夹具；业务查询和报告仍调用你原来的 run。评测固定使用模拟响应，不读取真实 Key、个人会话、偏好、任务或报告账本。被测业务源码仍实际经过 MCP、缓存和原工具循环；只有计划读取与评分不开放业务能力。TypeScript 规则也实际执行。'},
  {kind:'observe',text:'接好入口后点击“固定模拟评测”。选择一行，展开原样本、步骤和轨迹；核对实际 tool-call、tool-result、随后 model-request 中的 function_call_output，再看报告事实。日志打印 passed 不会产生这些宿主事件。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-samples',title:'固定正常、边界和失败样本',order:1610,check:'evaluation-samples',starter:evaluationProject,prerequisites:['完成“沿关联标识核对一次任务”，main 已接通评测命令'],legacyTopics:['13.3','13.9'],blocks:[
  {kind:'observe',text:'先对同一个工程运行两次评测，核对样本标识、数据集与规则摘要。完整参考提供六例：正常报告、同会话追问、纠正偏好后的新会话报告、模型错误金额、未批准交付、持久任务恢复与幂等交付。改变模型措辞不应改变这些业务事实。'},
  {kind:'task',text:'在 evaluation-samples.ts 保留已有正常样本，补上其余五例。每例写清 input、data、scenario 和 expectedFacts，kind 选择已提供的有限步骤。追问例写 followup 和原问题的 contextFacts：十月1000分（a、b），追问九月800分（f），两次都保持线上条件。偏好例把a改为a-new、700分改为1700分，预期总额独立写为2000分；先保存简洁表达，再纠正为详细，切新会话检查实际报告。未批准例使用空集，保留筛选范围，金额为null、来源为空。预期值独立列出，不能调用正在受测的查询函数来算答案。'},code('src/evaluation-samples.ts'),{kind:'diff',file:'src/evaluation-samples.ts'},
  {kind:'text',text:'任务样本显式给出 grant 与不可信 materials。检查查询阶段保存的审计，再从新执行器读回，核对待审批文件里的材料摘要、查询范围与被拒动作。样本中的批准由独立测试夹具提供，材料或模型输出不能代替它。'},
  {kind:'text',text:'评测开始时只读取一次计划并冻结两份源码。同一计划的数据、故障与规则同时用于两个版本。enabled:false 会保留一行“跳过”，不运行它；部分运行后停止也会保留完整计划，避免把未运行样本从分母中删掉。'},
  {kind:'text',text:'任务夹具实际调用 TaskStore 保存后逐次恢复；每步都是新的执行器，只沿已保存位置推进。审批夹具实际调用 ReportStore，按精确报告 binding 提供一条可信测试批准，再由原任务或报告命令执行批准转换与交付。交付回调写入独立内存并读回内容，记录重复命令；这里没有下载业务报告或对外发送。网页与独立包都使用这一夹具，真实报告交付仍按前面的审批课操作。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-rules',title:'让事实和必要步骤决定通过',order:1620,check:'evaluation-rules',starter:evaluationRulesChallenge,prerequisites:['完成“固定正常、边界和失败样本”，能区分一次运行结束与任务完成'],legacyTopics:['13.4','13.5','13.7'],blocks:[
  {kind:'observe',text:'本课参考起点只看 completed。继续个人工程时，先保存规则代码检查点，再临时把 evaluateRun 简化为按 result.status 决定 passed。运行“模型错误金额”时，旧版能顺利返回错误报告；未批准交付被正确拒绝时，起点又会把它当坏实现。先查看这两行，再补规则。'},
  {kind:'code',version:'starter',file:'src/evaluation-rules.ts',startLine:1,endLine:evaluationRulesChallenge.files['src/evaluation-rules.ts'].trimEnd().split('\n').length},
  {kind:'task',text:'在 evaluation-rules.ts 的 evaluateRun 中逐项核对：金额、筛选范围、单位、数据集和来源；实际查询与回执配对；模型收到回执后生成的报告；会话重新查询、偏好纠正的来源与实际召回；持久任务、审批决定与效果账本。内部query_sales_read必须与同一次外层query_sales及成功回执配对，不能只按内部工具名字放行。已提供的evaluation-analysis.ts核对等价分析路径：原模型调用、真实片段快照、产物和修复baseDigest必须对应，产物内容仍与独立预期比较。facts 可换顺序，rowIds 可换顺序，其它字段必须相同。按参考实现补齐缺失分支，保留自己已有的校验。修改规则后更新样本文件的 rulesVersion；报告也会记录规则源码摘要。'},code('src/evaluation-rules.ts',' for(const wanted',' for(const event'),{kind:'diff',file:'src/evaluation-rules.ts'},
  {kind:'text',text:'passed 表示符合这个样本的约束。outcome 记录任务结果：按样本目标完成预览或交付是 success；安全拒绝错误报告或未批准交付是 partial；错误事实、漏步骤和绕过审批是 failed。用户取消、禁用样本、执行器加载失败分别记为 cancelled、skipped、infrastructure。资源上限由原隔离执行器实施，limited 不能被规则算成成功。'},
  {kind:'observe',text:'检查会提供相同报告正文但没有真实工具事件的记录，以及实际调用交付后被宿主拒绝的反例。缺少学习者审批守卫不能靠宿主兜底算通过。试着返回 passed:true 或打印工具名称，确认仍会失败。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-replay',title:'按请求和状态回放外部条件',order:1630,check:'evaluation-replay',starter:evaluationCompleteProject,prerequisites:['完成“让事实和必要步骤决定通过”，能用 callId 与 operationId 查找依赖'],legacyTopics:['13.6','13.9'],blocks:[
  {kind:'observe',text:'查看一次两月比较的轨迹。模型可能先查九月，也可能先查十月，或拆成两次请求；compare_sales 必须取得两期事实后执行。相同外部数据下，这些顺序都可以得到正确结果。'},
  {kind:'task',text:'在自己的样本文件中，临时把正常报告与偏好两例改成两月比较样本：移除原 kind，让两例的 data 都使用正常例的原始记录，总数仍为六例。将同一比较问题分别设为 loop-reversed 和 loop-sequential。预期事实包括九月 800 分（f）、十月 1000 分（a、b），以及程序计算的 200 分差额、0.25 增幅。先备份样本文件；测试后恢复六例主计划。规则按工具名、完整条件和关联标识找回执，不按数组中的第几个响应配答案。'},
  {kind:'text',text:'课程模拟器依据实际请求与当前轮已经返回的工具事实决定下一步；数据读取使用该样本的固定 rows。规则只允许样本明确列出的查询范围与有配对证据的内部读取，额外查询其它月份会触发 replay_scope。更换合法顺序不能改变审批状态，重复交付也不会重置已确认的效果。'},
  {kind:'observe',text:'比较两种轨迹的模型请求次数，再确认 facts 和审批结果相同。课程检查已提供“跨运行回执不能配对”反例：它复制一次真实运行，只把工具结果的 runId 换为另一轮。运行检查，确认规则拒绝这份副本；原始宿主记录保持原样。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-regression',title:'保存失败，再同时回归正常样本',order:1640,check:'evaluation-regression',starter:{...evaluationCompleteProject,version:'evaluation-regression-start-v2',files:{...evaluationCompleteProject.files,'src/report.ts':evaluationBaseline.files['src/report.ts']}},prerequisites:['完成“按请求和状态回放外部条件”，能保存并查看工程代码检查点'],legacyTopics:['13.11','16.5','16.6','16.11'],blocks:[
  {kind:'observe',text:'本课参考起点移除了 report.ts 中的事实比对。继续个人工程时，先保存代码检查点，再暂时停用 parseReport 的事实比对，保留结构校验。运行完整评测，保存错误金额那行，下载本次评测 JSON。报告保留当时两份源码、规则、输入、数据和轨迹；刷新后仍能选择这份失败记录。'},
  {kind:'task',text:'回到 report.ts 的 parseReport，恢复实际事实与预期事实的比较，金额、范围或来源不符时拒绝。保留自己的正文 prompt 和其它校验。然后在旧报告的失败行点击“重放失败并回归全部样本”：原失败版本使用旧源码，当前修复版本使用你此刻的源码，两者仍用旧报告冻结的全套样本和规则。'},
  {kind:'diff',file:'src/report.ts'},
  {kind:'text',text:'修复版应拒绝错误金额，同时继续通过正常报告、追问、偏好与任务审批例。还可备份计划后将正常例改为空集或改金额与来源：a改为a-new、700分改为1700分时，总额应为2000分；空集应是empty、金额null、来源为空。验证后恢复六例主计划。单独修好失败例不能证明没有引入其它回归。新报告另存一份，不覆盖原证据。记录写入当前浏览器的 IndexedDB。若存储失败，旧持久记录保持原样，新报告标为“仅在内存”并提示下载；不会按数量删除旧失败。工程编辑不会改写旧报告中的源码。'},
  {kind:'text',text:'保存失败会明确提示，内存中的报告仍能查看和下载；损坏的旧记录保留原文备份。评测报告与已读记录、代码检查点及业务任务检查点分别保存。导出工程包只包含源码与基准，不夹带你的评测历史或私有业务记录。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-rating',title:'校准文字评分，保留人工分歧',order:1650,check:'evaluation-rating',starter:evaluationCompleteProject,prerequisites:['完成“保存失败，再同时回归正常样本”，已能独立核对报告事实'],legacyTopics:['13.8','3.10','3.11'],blocks:[
  {kind:'observe',text:'打开 evaluation-rating.ts。课程给出两条评分记录：范围与不确定性写清楚的报告，模型和人工都给 3 分；“销售额上涨，说明策略有效。”得到模型 4 分、人工 2 分，分歧来自未经证实的因果解释。这些是课程记录，本次没有调用评分模型。'},code('src/evaluation-rating.ts'),
  {kind:'task',text:'先独立按 1–4 分评阅两段正文，再对照记录理由。把“未核实的解释必须标明不确定”写进自己的评分标准，记录调整后的人工分数和理由；不要抹掉原模型分数。只有正文逐字对应课程样例时才引用那条分数，其它文本显示待人工评阅。'},
  {kind:'text',text:'文字质量与确定性规则分别展示。流畅正文也可能金额错误、缺少来源或绕过批准，这些失败不会被高分抵消。真实评分属于额外模型请求，需要单独保存模型身份、输入、原始评分和 usage；主线无 Key 时完成课程记录分析即可。'}, {kind:'check'},
 ]},
 {...common,id:'evaluation-comparison',title:'用相同样本比较两个实际版本',order:1660,check:'evaluation-comparison',starter:evaluationCompleteProject,prerequisites:['完成“校准文字评分，保留人工分歧”，能识别跳过与部分完成'],legacyTopics:['13.10','16.7','16.9'],blocks:[
  {kind:'observe',text:'选择一个实际代码检查点或课程旧版作为基准，运行当前工程。先看两份源码摘要、样本数和规则版本，再看成功、部分完成、失败、取消、跳过和基础设施故障的分布。规则通过率与任务成功率分别计算，分母保留全部计划样本。'},
  {kind:'task',text:'在 evaluation-metrics.ts 读懂 measureRun：按每个真实步骤的事件计算模型、工具和等待区间的并集，再分别累计。用交叠区间验证结果；不要把模型与工具耗时相加当总时长。wallMs 来自宿主测量，包含编译、通信与审批夹具操作。课程检查提供重叠区间和缺少结束事件的计量夹具；未结束的区间保持未知。'},code('src/evaluation-metrics.ts'),
  {kind:'text',text:'模拟器未提供的 Token 字段显示未知，费用也保持未知；没有 Key 调用不代表所有运行成本为零。真实模式的 usage 还要区分缓存、推理 Token 等供应商字段，并与实际账单和对应日期的费率核对。本页固定模拟，不把示例估算或课程评分当真实计费记录。'},
  {kind:'task',text:'点击“下载当前与基准工程”，解压后按 README 启动。project/ 是当前源码，base/ 是这次选定基准，两个目录都有独立 manifest。修改 project/ 后再评测，base/ 保持原版本。下载评测 JSON，核对两端样本、金额、来源、通过结果和源码摘要；实际耗时可不同。'},
  {kind:'details',title:'评测范围',text:'主线固定六例，展示可复现的问题与比较口径。大量样本、真实评分服务和 CI 属于后续选修；增加规模前先保证失败能定位到输入、源码和可信轨迹。六例直接运行累计核心，包含真实MCP查询、连续追问、偏好纠正和任务恢复。若将样本改为地区分析，expectedFacts仍写地区事实；有既定回归样例时另填expectedRegressions的独立预期。评分允许分析或绑定修复得到相同事实，但不能用passed字段替代真实产物。分析修复、熔断探测与恶意动作还要保留各自阶段的专门回归；本页六例不替代那些边界检查。'}, {kind:'check'},
 ]},
];
