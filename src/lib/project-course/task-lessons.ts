import type {GuideBlock,ProjectLesson} from './guide';
import type {ProjectSource} from '../execution/types';
import {taskSequenceStarter,taskSequenceProject,taskSerializableStarter,taskSerializableProject,taskCheckpointStarter,taskCheckpointProject,taskRecoveryStarter,taskRecoveryProject,taskApprovalStarter,taskApprovalProject,taskRecoveryChallenge,durableTaskProject} from './task-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0,end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;if(start<0||end<=start)throw new Error('失效的任务恢复引用');return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};};
const sample={report:{title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}]}};
const common={stage:'S5',version:'2',checksVersion:'2',status:'published' as const,streaming:true,input:'2026-10华东线上销售额',sampleInput:{action:'preview-report',question:'2026-10华东线上销售额'},sampleOutput:sample,sampleResult:sample};
export const taskLessons:ProjectLesson[]=[
 {...common,id:'sequence-report-task',title:'按执行位置推进查询与报告',order:700,check:'task-order',starter:taskSequenceStarter,reference:taskSequenceProject,prerequisites:['完成“关联旧值并保存偏好纠正”和报告生成与审批；能找到 answerQuestion、composeReport 与 runReportCommand'],legacyTopics:['1.2','3.1','5.1','5.2','5.3'],blocks:[
  {kind:'observe',text:'先点“生成报告预览”，观察查询、工具回执、报告请求的先后。普通“运行”继续用于聊天、追问与偏好命令。接好本课 task 命令后点“开始任务”：起点的循环只走一轮，停在 report，已有查询事实但还没有正文。完成后最多走两轮，停在 approval；本课只保留本次返回值，刷新后还不能恢复。'},
  {kind:'text',text:'Agent 循环让模型决定调用哪些工具；这里的任务流程由程序规定下一阶段。query 取得事实，report 使用已有事实写正文，approval 等人决定。查询失败或比较缺一期时进入 blocked，不能拿缺失的依据继续生成。已有查询是报告的前置条件；受限分析在后续 S7 展开，通用 DAG 调度属于选修，本组不依赖工作流框架。'},
  {kind:'task',text:'补入 task-progress.ts、task-run.ts 和已提供的 task-context.ts。前一阶段的 report.ts 已导出 composeReport(question, facts, adapters)：恢复时直接传入保存的事实，不重新查询。保留自己的 parseReport、报告提示、预算与流式 helper，无需再次拆分报告函数。task-context 复用已学过的来源摘要，在开始任务时记住原问题的历史范围；本课只实现执行位置的有限循环。'},
  code(taskSequenceProject,'src/report.ts','export async function composeReport'),
  {kind:'task',text:'main 导入 runTaskCommand，在原报告命令之前识别 action 以 task- 开头的对象。保留普通字符串、偏好命令、preview-report 与原审批命令；task-start.question 也经过自己的问题守卫，查询继续使用个人 prompt。每个需要查询的入口注册一次 registerSales。contracts 本课保持原样，task-run 只在内存中组织进度。'},
  code(taskSequenceProject,'src/main.ts'),{kind:'diff',file:'src/main.ts'},
  {kind:'task',text:'advanceProgress 已把前课的 answerQuestion 与 composeReport 接到两个分支；本课完成 runProgress 的有限循环。每轮先检查位置，只有 query 或 report 才继续，最多两轮。不要把 report 放到 query 前，也不要在 approval 或 blocked 中反复调用模型。'},
  code(taskSequenceProject,'src/task-progress.ts'),{kind:'diff',file:'src/task-progress.ts'},
  {kind:'observe',text:'检查分别运行正常查询和工具失败。前者实际先出现 query_sales，再出现 compose-report；后者停在 blocked，没有报告请求。界面上的读取和继续按钮会在后面的保存课接通，当前返回 approval 不代表已经登记审批或持久保存。'}, {kind:'check'},
 ]},
 {...common,id:'serialize-task-state',title:'只把可恢复的数据写进 JSON',order:710,check:'task-json',starter:taskSerializableStarter,reference:taskSerializableProject,prerequisites:['能按 query、report、approval、blocked 说明任务的下一步'],legacyTopics:['5.4','5.7','13.2'],blocks:[
  {kind:'observe',text:'开始一次任务，展开返回的 json。它应包含 schema、任务 ID、原问题、queryContext、工程版本与源码摘要、原运行模式、事实、位置和报告。queryContext 只保留开始任务时的来源摘要，旧金额标记为历史，执行 query 时仍须重新查询。它仍是返回的 JSON，不是已写入存储的检查点。'},
  {kind:'text',text:'AbortSignal、Worker、连接、计时器和当前请求 ID 属于临时资源，下一次运行重新建立。配置只保留非秘密的 provider/model 身份；Key、整个配置对象及运行资源不能放进任务状态。长期偏好、完整对话历史、学习代码检查点使用各自的记录。任务只携带解释原问题所需的历史摘要，不复制整段对话，也不在恢复时借用刚切换的新会话。'},
  {kind:'task',text:'补入 task-contract.ts 和 task-snapshot.ts；task-context.ts 继续提供摘要读取与校验。在 contracts 中导入 TaskAdapter 并增加可选 task 字段；本课只用 context 读取宿主捕获的工程身份、时间与非秘密运行信息。lock/load/save/list 已作为存储接口提供，下一课再使用。'},
  code(taskSerializableProject,'src/task-contract.ts'),{kind:'diff',file:'src/contracts.ts'},
  {kind:'task',text:'把 task-run 的内存入口接到 createTaskState 与 readTaskState：先逐字段构造初始记录，再合入 runProgress 的结果，校验后 JSON.stringify。保留 main 的个人问题守卫；本课新增 task-validate 仅用于检查 JSON 解码与字段规则，不执行任务。'},
  code(taskSerializableProject,'src/task-run.ts'),{kind:'diff',file:'src/task-run.ts'},
  {kind:'task',text:'起点的 readTaskState 只是类型断言。改用 taskSchema.safeParse，并在读取指定任务时核对 id。严格拒绝未知结构版本、缺字段、额外密钥/资源、丢失来源的 queryContext，以及 query 却已有报告、report 却没有事实等矛盾。报告仍调用已有 parseReport 对照保存的事实，不能只判断 JSON 能解析。'},
  code(taskSerializableProject,'src/task-snapshot.ts'),{kind:'diff',file:'src/task-snapshot.ts'},
  {kind:'observe',text:'检查将合法输出、坏 JSON、旧 schema、错位置、额外 apiKey 和金额不同的报告分别送回同一入口。失败后不会清空记录或把 unknown 强转成可恢复状态；当前 schema 通过也不表示它适合另一份源码，源码与配置复核在恢复课展开。'}, {kind:'check'},
 ]},
 {...common,id:'save-task-checkpoint',title:'保存下一步并从新运行读回',order:720,check:'task-checkpoint',starter:taskCheckpointStarter,reference:taskCheckpointProject,prerequisites:['完成任务 JSON 校验，能区分业务状态与临时资源'],legacyTopics:['5.5','5.6','5.12','16.4'],blocks:[
  {kind:'observe',text:'点“开始任务”，先保存位置 query；点一次“继续一个阶段”得到事实并保存 report。起点的续写分支只更新返回对象，没有实际调用 save。再次读取时仍会看到旧位置，不能据此宣称已经保存查询成果。'},
  {kind:'text',text:'预置存储只负责工程/任务作用域、尺寸、revision 与运行锁。网页使用独立的任务存储键，本地使用 .course-tasks/records.json。lock 在本次运行结束后释放；它不是业务检查点，也不保存模型连接。下一次 Worker 或 Node 进程会重新获取锁和适配器。'},
  {kind:'task',text:'将已有 task-run 的临时 task-start/task-validate 入口改成 task-start、task-inspect、task-resume。已有 main 和 TaskAdapter 接线保留。先 lock 指定任务，再 load；start 用 revision 0 保存初始状态，inspect 校验后只读，resume 只推进允许的阶段。task-snapshot 与 task-progress 继续复用，不重写查询或模型正文。源码与模式校验先提供，本课只接实际保存，下一课拆解这些校验。'},
  code(taskCheckpointProject,'src/task-run.ts'),{kind:'diff',file:'src/task-run.ts'},
  {kind:'task',text:'在每次阶段完成后 await io.save(id, envelope.revision, state)，并使用实际返回的 revision。查询完成后保存事实及 report 位置；报告完成后保存正文及 approval 位置。只有 save 成功才返回 persisted: true。不要只增加局部 revision，或在写入完成前宣布可恢复。'},
  {kind:'observe',text:'先用普通聊天查询“2026-10华东线上销售额”，再以“那上个月呢”开始任务。切换到另一会话查线下数据，然后恢复原任务，应仍查询 9 月线上；查询不会追加到新会话。查询保存后刷新，读取同一任务，再继续一次。新运行应只有报告请求，没有 query_sales。检查会在恢复时注入另一批金额，报告仍使用此前已保存的 1000 分及 a/b 来源；需要重新查询时应明确开始新任务。'},
  {kind:'text',text:'如果只读查询已经返回、检查点保存却失败，程序不能保证下次不重做这次查询。界面必须显示失败并保留旧检查点。报告交付的稳定效果记录在后两课单独处理；不能把文件操作当作可随意重复的查询。'}, {kind:'check'},
 ]},
 {...common,id:'validate-task-resume',title:'核对源码与配置后再恢复',order:730,check:'task-resume',starter:taskRecoveryStarter,reference:taskRecoveryProject,prerequisites:['能刷新后读回 query/report 检查点，并解释 revision 的作用'],legacyTopics:['4.14','5.7','12.8','16.4'],blocks:[
  {kind:'observe',text:'先保存一个查询完成的任务，再修改一处 prompt 或其它源文件。故障起点跳过源码和模式检查，会试图继续旧任务。修复后应明确要求回到对应工程检查点，或开始新任务；任务恢复不会替你回滚代码。'},
  {kind:'task',text:'在 readTaskState 之后比较宿主 context 的 projectId、version 与 sourceDigest。版本标签没变也要核对实际源码摘要。错误结构、缺字段和位置矛盾仍由上一课的状态校验函数拒绝；原记录保持不动，不在 catch 里返回一个空任务。'},
  code(taskRecoveryProject,'src/task-run.ts',' if(!envelope)',' for(let step'),{kind:'diff',file:'src/task-run.ts'},
  {kind:'task',text:'每次需要模型的 query/report 阶段先调用 requireModel：原模式、provider/model 身份必须与当前有效配置一致。真实任务刷新后没有 Key 时，task-inspect 仍可查看旧事实；继续报告必须重新配置，不能跟着界面默认值悄悄变成模拟。Key 从当前宿主重新获取，不从 JSON 恢复。'},
  {kind:'observe',text:'检查会替换 schema、ID、源码摘要和原模式，并核对失败时模型请求为零、保存次数为零。另一次存储写入失败不能返回可恢复成功。若自己的上一版已保留这些校验，直接用变化源码和缺配置场景复验，不必删除正确实现来制造故障。'},
  {kind:'text',text:'完成代码修改后，先保存这份工程代码，再创建业务任务。后续还要编辑源码时，记住任务绑定旧摘要；在未实现显式迁移前，只能恢复完全对应的代码或重新开始。读取状态和执行下一步是两个不同操作。'}, {kind:'check'},
 ]},
 {...common,id:'resume-report-approval',title:'恢复待审批报告并复核当前决定',order:740,check:'task-approval',starter:taskApprovalStarter,reference:taskApprovalProject,prerequisites:['完成恢复前校验；完成“交付已批准报告并核对实际文件”，能核对批准、撤销与幂等交付'],legacyTopics:['11.3','11.4','11.5','11.6','11.7','13.2'],blocks:[
  {kind:'observe',text:'将任务推进到 approval，已有查询和模型正文，但尚未登记审批。完成接线后再继续一次，程序会把同一正文登记到原报告账本。刷新或重启后读取，应保留 reportId、requestId、版本和原有效期，不重新查询或重写正文。'},
  {kind:'task',text:'补入 task-approval.ts。在已有 report-approval.ts 将 checkStored 改为 export，供任务恢复复用。task-run 导入 approvalSnapshot、ensureTaskReport、readTaskReport 和 runReportCommand，再接 approval/delivery 分支以及 task-request 命令。main 仍只分发任务命令，contracts 继续使用已有 TaskAdapter/ReportAdapter。补文件不会替你修改这些旧文件。'},
  code(taskApprovalProject,'src/task-approval.ts'),{kind:'diff',file:'src/report-approval.ts'},
  {kind:'task',text:'实现 ensureTaskReport 的占位函数：先找任务对应的原报告，核对正文、facts、参数与源码；没有记录时用已保存报告建立具体 subject。报告内容先保存在任务检查点，审批账本保存失败后重试也不重新调用模型。审批元数据写回任务，但可信用户决定始终从报告账本重新读取。'},
  {kind:'text',text:'界面批准的是报告账本中的完整文件预览。恢复后调用原 runReportCommand 同步批准、拒绝、撤销或取消，不能只信任务 JSON 的 approved 字样。delivery 前继续核对当前绑定与有效期；过期需要新的 requestId 和新的明确批准。'},
  code(taskApprovalProject,'src/task-run.ts',' if(command.action===\'task-request\')'),{kind:'diff',file:'src/task-run.ts'},
  {kind:'observe',text:'检查依次验证拒绝、撤销、取消、过期和重新审批；这些分支不产生交付。合法批准后生成本机文件，恢复时复用原回执。撤销不能抹掉已经发生的交付，但会阻止尚未发生的动作。'}, {kind:'check'},
 ]},
 {...common,id:'recover-task-without-replay',title:'重建运行环境并核对未知交付',order:750,check:'task-challenge',starter:taskRecoveryChallenge,reference:durableTaskProject,prerequisites:['能从待审批任务恢复到交付，且会核对实际文件与稳定回执'],legacyTopics:['5.8','5.9','5.12','11.6','11.7','16.13'],blocks:[
  {kind:'observe',text:'故障起点没有采用已有的效果记录。文件可能没有重复生成，因为宿主仍有幂等保护，但核心又走进交付分支。查看恢复的执行位置和交付调用次数，区分“复用记录”与“重新尝试一次”。'},
  {kind:'task',text:'修复 task-run 中对 confirmed、requested、unknown 的分支。confirmed 保留已确认回执；浏览器 requested 与确认丢失的 unknown 都停在 needs-review，提示人工打开文件比对。恢复这些记录时不调用交付端，也不能通过重新审批清除不确定性。明确 not_started 才允许在原授权仍有效时重试。'},
  {kind:'diff',file:'src/task-run.ts'},code(durableTaskProject,'src/task-run.ts',' for(let step'),
  {kind:'observe',text:'先在网页保存查询或待审批报告，真正刷新后继续；再下载自己的当前工程，在独立目录建立任务，真正停止并启动新 Node 进程后继续。分别核对已有事实、正文、审批期限、模型/工具次数和实际文件。这里是在两种环境分别恢复各自任务；代码包不携带私人任务，批准不跨宿主继承。'},
  {kind:'task',text:'在交付已发生但确认记录丢失的场景中，保留 unknown 与人工核对提示。检查会确认重复恢复没有再次调用交付端。并发继续同一任务时，运行锁只能允许一个推进；新运行重新获取锁，不把旧 Worker、Signal 或计时器塞进检查点。'},
  {kind:'details',title:'进程硬退出后如何处理锁',text:'本地锁记录 PID 与随机 token。已确认旧进程死亡时，宿主复核当前 owner 后回收；活进程锁不会被删除。短暂未写完整的 owner 会有界等待；持续损坏或无法确认所有者时保留锁并报出路径。先停止该目录所有服务，保留锁文件备份，再按提示移走锁后启动，不能盲删仍在运行的锁。'},
  {kind:'text',text:'本组继续使用已有查询与报告解释依赖和恢复，不要求先实现受限分析、生产数据库或工作流框架。模拟只验证请求、事实、状态与效果边界；模型正文仍由用户审读。报告继续使用当前有效的表达偏好；已保存的正文恢复时不重新生成。若之后纠正了偏好并希望改变报告，应明确开始新任务，重新预览和审批。'}, {kind:'check'},
 ]},
];
