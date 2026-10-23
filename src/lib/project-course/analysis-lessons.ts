import type { GuideBlock, ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { analysisStarter, analysisWiredProject, analysisProject } from './analysis-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{
  const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0;
  const end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
  if(start<0||end<=start)throw new Error('失效的分析课程引用');
  return{kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const input='分析2026-10华东线上销售额，生成JSON产物';
const sample={answer:'已执行受限分析，产物事实与允许记录一致。',facts:[{kind:'regions',status:'found',amountCents:120000,rowCount:1,quantity:12,groups:[{region:'华东',amountCents:120000,rowCount:1,quantity:12,rowIds:['s5']}],rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S7',version:'2',checksVersion:'2',status:'published' as const,mcp:true,mcpHttp:true,streaming:true,input,sampleOutput:sample,sampleResult:sample};
export const analysisLessons:ProjectLesson[]=[
  {...common,id:'bounded-analysis-contract',title:'把受限分析接到原工具循环',order:1000,check:'analysis-contract',starter:analysisStarter,reference:analysisWiredProject,
    prerequisites:['完成「修复跨范围的工具结果」，能沿同一个查询入口保留会话、偏好、报告、任务与 MCP；能区分金额、记录条数和商品件数'],legacyTopics:['2.2','2.4','9.1','9.2','9.3','10.1'],blocks:[
      {kind:'observe',text:'先用当前个人工程查询 2026-10 华东线上销售额，应得到 s5 的 120000 分。再运行本课参考：轨迹新增 analyze_sales、实际分析片段和可下载的 sales-analysis.json。默认模拟只提供模型的工具请求与代码，片段仍在独立 QuickJS runtime 中真实执行。'},
      {kind:'text',text:'本课继续前一阶段自己的 MCP 工程。隔离运行器由课程提供；普通 TypeScript 核心负责工具描述、参数规则、取数范围、注册和回执。会话、偏好、报告和可恢复任务继续使用原入口，分析是同一个 Agent 可以选择的新工具。'},
      {kind:'task',text:'点击“补入本课提供的文件”，新增 analysis-contract.ts、analysis-tool.ts 和 analysis-history.ts。它们已提供输入、结果类型、第一版处理函数及历史来源校验；当前只检查产物字段，下一课补独立金额和来源核对。补文件不会覆盖旧文件，也不会自动接通入口。'},
      code(analysisWiredProject,'src/analysis-contract.ts'),
      {kind:'task',text:'在已有 agent.ts 把 salesTools 的 import 改为从 analysis-contract 导入 analysisTools as salesTools，把 dispatch 的 import 指向 analysis-tool。保留原循环、预算、完整模型输出和 call_id 配对。新 dispatch 遇到其它工具时委托原 tools.dispatch，已有查询和比较不用重写。'},
      {kind:'diff',file:'src/agent.ts'},code(analysisWiredProject,'src/analysis-tool.ts','export async function dispatch'),
      {kind:'task',text:'在 queries.ts 导入 registerAnalysis 与 analysisTool，进入 withQueries 后注册分析工具，并在 local 和 MCP 两个分支传给回调的工具数组末尾加入 analysisTool。保留 MCP 实际发现的 query_sales 描述、个人输入守卫与原 runAgent；main 不需增加另一条分析分流。prompt 保留个人规则，补充参考里的分析任务说明。contracts 的单参数 handler 类型仍可接收可选的第二参数，AnalysisContext 明确标注它的 analyze 能力。'},
      code(analysisWiredProject,'src/queries.ts'),{kind:'diff',file:'src/queries.ts'},{kind:'diff',file:'src/prompt.ts'},
      {kind:'task',text:'接通已有的上下文精简：context-compact.ts 从 analysis-history 导入 analysisCallIds，先找出本轮分析调用，再完整保留对应的成功与失败回执。原销售回执继续原来的精简。artifact 是下一次模型请求要读取的实际产物信息，不能只留下 ok 与 fact。'},
      {kind:'diff',file:'src/context-compact.ts'},
      {kind:'task',text:'按 context-summary.ts 的差异接入已提供的分析来源 helper：证据增加可选 analysis 字段，分析调用交给 checkAnalysisEvidence；从完整轮提取分析证据时保留范围、产物标识和 SHA-256，再与原销售证据合并。最新成功范围可以帮助理解追问，但仍标记 historical、needsRequery。摘要不复制片段代码，完整轮和当次运行轨迹保留排错证据。补文件不会改这两个旧模块；保留自己已有的预算值和来源检查。'},
      {kind:'diff',file:'src/context-summary.ts'},
      {kind:'text',text:'analysis-history 还提供下一阶段修复回执的配对校验，本课先使用成功分析分支；本课没有注册 repair_analysis。后续受控修复课再观察原失败、最小补丁与新产物如何对应。'},
      {kind:'observe',text:'运行“分析2026-10华东线上销售额，生成JSON产物”。点开片段，核对只有 data.rows 中的 s5；文件中 amountCents 为 120000，rowCount 为 1，quantity 为 12。invalid-args 场景提供非法月份与额外路径，参数应在真正执行工具前被拒绝。'},
      {kind:'check'},
    ]},
  {...common,id:'bounded-analysis-artifact',title:'独立核对实际 JSON 产物',order:1010,check:'analysis-artifact',starter:analysisWiredProject,reference:analysisProject,
    prerequisites:['完成「把受限分析接到原工具循环」，能找到实际片段、JSON 产物和原调用回执'],legacyTopics:['2.7','9.4','9.5','12.3'],blocks:[
      {kind:'observe',text:'先选“金额错误”运行。第一版的结构检查能接受一个类型正确却算错的金额；下载 JSON 就能看到这项偏差。回到正常场景，对照同一范围的销售记录，不能因为文件已生成就认定结论正确。'},
      {kind:'text',text:'分析先筛选月份、地区和渠道，再按地区累计整数分、记录条数、商品件数和来源。groups 按金额降序，同金额按地区名称排序。空集金额为 null，条数和件数为 0，groups 与 rowIds 为空；有记录且金额为 0 仍是 found。'},
      {kind:'task',text:'在个人 analysis-tool.ts 的 regionFactSchema 成功后，用既有 factKey 比较 parsed.data 与 salesByRegion 独立计算的 expected。失败返回 analysis_validation，保留本次 analysisId 与字段信息，不能把产物改成正确答案后假装原代码通过。已有 sales-query.ts 的安全整数和数据规则继续复用。'},
      code(analysisProject,'src/analysis-tool.ts','export function registerAnalysis','export async function dispatch'),{kind:'diff',file:'src/analysis-tool.ts'},
      {kind:'observe',text:'依次试金额错误、件数错误、来源错误、缺少字段，再运行正常场景。前四种仍有真实产物，但业务回执必须 ok:false，终答 facts 为空。正常回执含 fact、文件名、产物 id 与 SHA-256，并沿原 call_id 发给下一次模型请求。'},
      {kind:'task',text:'改查全部地区线上，再换一批金额、来源 ID 和件数，删掉一个地区。核对排名随数据改变，不能把 rowCount 当 quantity。下载实际 JSON 并用文本编辑器读取；网页和独立包都用同一可编辑 TS 核心，浏览器下载确认和程序生成完成是两件事。'},
      {kind:'check'},
    ]},
  {...common,id:'bounded-analysis-errors',title:'区分编译、运行异常与普通日志',order:1020,check:'analysis-errors',starter:analysisProject,reference:analysisProject,
    prerequisites:['完成「独立核对实际 JSON 产物」，能区分执行结果与业务核对结果'],legacyTopics:['9.6','12.5','12.11'],blocks:[
      {kind:'observe',text:'先分别选择编译错误、运行异常和普通 error 日志。编译错误不会进入 analyze；运行异常在第 2 行抛错；console.error 只是受输出预算约束的日志，正常返回仍可产生有效产物。'},
      {kind:'text',text:'片段契约是 export function analyze(data)，也可返回 Promise。编译阶段把 TypeScript 语法转换为 JavaScript 并检查允许的模块，不替代完整的 TypeScript 语义检查。宿主运行器固定只加载本次 analysis.ts，导入 node:fs、其它工程文件或 zod 都会失败。'},
      {kind:'task',text:'打开“定位分析片段”，核对文件、行、列与本次 sourceDigest。这是运行时捕获的只读代码，不是当前工程文件。随后修改个人工程或切换场景，旧错误仍应指向原片段；不要据当前编辑器内容猜位置。保留这份源码、错误和数据范围，下一阶段的受控修复课会使用它们。'},
      code(analysisProject,'src/analysis-contract.ts','export interface AnalysisExecution','export const analysisReceiptSchema'),
      {kind:'text',text:'业务 analysis_validation 与运行器的 compile/runtime/resource/cancel 分开。失败回执保留原调用关系，模型可以说明失败，不能把部分日志写成成功结论。本阶段不自动修复代码，也不会修改仓库文件。'},
      {kind:'check'},
    ]},
  {...common,id:'bounded-analysis-resources',title:'验证分析能用的数据与资源',order:1030,check:'analysis-resources',starter:analysisProject,reference:analysisProject,
    prerequisites:['完成「区分编译、运行异常与普通日志」，能从实际片段快照辨认失败位置'],legacyTopics:['9.3','9.7','9.9','10.5','10.6','10.7','10.8'],blocks:[
      {kind:'observe',text:'先运行死循环、大量输出和内存增长场景，再试文件读取、网络请求和测试凭据读取。前三项应达到资源上限；后三项因没有相应模块或全局能力而失败。每次都应看到实际尝试的片段，不能仅凭一条“已拦截”日志判定边界有效。'},
      {kind:'text',text:'任务最多提供 64 条、8000 UTF-8 字节的只读记录，只含明确允许的销售字段。代码最多 4096 UTF-8 字节，产物文件名只能是受限的 JSON 基名。冻结数据不能被写回；分析没有 adapters、process、require、fetch、WebSocket，也拿不到模型密钥。文件名只用于浏览器下载，不是任意宿主路径。'},
      {kind:'text',text:'每次分析最多 1 秒，且不能超过父运行剩余时间；同一父运行最多尝试 2 次、同时只运行 1 次。子 QuickJS 堆最多 8 MiB，且不超过父额度的一半，启动前先给父 runtime 预留剩余堆。日志、返回值和产物继续消耗父输出额度；子返回文本另限最多 8000 字符。资源耗尽会终止父运行，捕获错误后也不能重新领取额度。'},
      {kind:'task',text:'读 analysis-tool.ts 的取数段：复用销售查询规则得到允许 rowIds，再只复制契约内字段。不要把整个 adapters、任意原始对象、凭据或文件路径传给片段。保留同样的独立结果核对，限制权限不保证计算一定正确。'},
      code(analysisProject,'src/analysis-tool.ts','export function registerAnalysis','export async function dispatch'),
      {kind:'text',text:'这里验证的是 QuickJS 能力隔离、分配器内存上限和外层 Worker/子进程清理，不是操作系统级容器隔离。内存数字不等于浏览器或 Node 的总 RSS；宿主编译器、Wasm、IPC 和界面也会占用内存。生产沙箱的进程权限、容器、网络策略与审计属于选修，课程没有声称这些已完成部署验证。'},
      {kind:'check'},
    ]},
  {...common,id:'bounded-analysis-stop',title:'停止分析后重新运行',order:1040,check:'analysis-stop',starter:analysisProject,reference:analysisProject,
    prerequisites:['完成「验证分析能用的数据与资源」，能区分取消、超限与执行失败'],legacyTopics:['9.8','9.9','10.8'],blocks:[
      {kind:'observe',text:'选择“等待后停止”，分析开始后点击停止。界面保留当次片段与已有日志，不能再出现迟到产物或最终回答。随后选正常场景重新运行，结果应恢复；停止一轮不能让下一轮继承旧错误。'},
      {kind:'text',text:'子分析与父运行共用取消信号。网页的执行 Worker、本地隔离执行子进程和内部 QuickJS runtime 各自由所属执行器清理；下载使用的临时 Blob URL 在使用后释放。已下载到磁盘的文件属于用户，不会随停止删除。'},
      {kind:'task',text:'对照“停止”和“资源超限”的终态，再查看已生成但业务核对失败的 JSON。停止未完成任务不会补造产物，完成的错误产物则保留为排错证据。本课只改变运行场景，不要求额外重写业务循环。'},
      {kind:'observe',text:'检查计划中的主动停止只取消那一项，下一项验证清理后重跑；点击整个检查的停止按钮则结束整批，剩余行不能算通过。阅读、参考使用与检查通过仍是独立记录。'},
      {kind:'check'},
    ]},
  {...common,id:'bounded-analysis-challenge',title:'完成受限销售分析挑战',order:1050,check:'analysis-challenge',starter:analysisWiredProject,reference:analysisProject,
    prerequisites:['完成前五课，能接入分析、独立核对产物、定位失败并验证取消清理'],legacyTopics:['2.7','9.1','9.4','9.5','9.6','9.7','9.8','12.3','16.2'],blocks:[
      {kind:'observe',text:'继续个人工程，先用新数据跑检查。参考起点故意省去独立事实比较，只保留结构校验；需要练习时先保留个人版本再使用起点。不要为了匹配参考文件名覆盖已有有效实现。'},
      {kind:'task',text:'让模型提出受限 TS 分析，实际按月份与渠道筛选、分组汇总、排序，再核对金额、条数、件数、来源和空集。错误产物不能进入 facts；正确产物必须真实可读，并沿原 call_id 反馈给同一个 Agent。保留既有 MCP 查询、两月比较、会话追问、偏好、报告与任务入口，以及个人提示和输入守卫。先查十月线上，再问“那上个月也分析”，随后问“同月线下也分析”；每次都应实际执行新片段，不能复用历史金额。'},
      {kind:'diff',file:'src/analysis-tool.ts'},
      {kind:'task',text:'完成全部检查后导出个人工程，在新的目录安装并运行。用相同问题和数据核对网页与本地 JSON 文件；再观察编译错误、运行异常、资源上限和主动停止，最后正常重跑。备份学习记录可保留旧源码与轨迹，对照修复前后的证据。'},
      {kind:'text',text:'默认检查验证固定模型输出下的程序行为，不证明真实模型总能写对分析代码。真实模式使用供应商当次返回的片段并走同一隔离与核对边界；失败保持失败，不会自动换成模拟答案。'},
      {kind:'check'},
    ]},
];
