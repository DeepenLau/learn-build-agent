import {taskLessons} from './task-lessons';
import type {ProjectLesson,GuideBlock} from './guide';
import type {ProjectSource} from '../execution/types';
import {retryClassifyStarter,retryClassifyProject,retryBackoffProject,retryBudgetProject,retryTaskProject,retryChallengeStarter} from './retry-projects';
const code=(project:ProjectSource,file:string):GuideBlock=>({kind:'code',version:'reference',file,startLine:1,endLine:project.files[file].split('\n').length});
const common={stage:'S8',version:'2',checksVersion:'2',mcp:true,mcpHttp:true,status:'published' as const,streaming:true,input:'2026-10华东线上销售额',sampleInput:taskLessons[0].sampleInput,sampleOutput:taskLessons[0].sampleOutput,sampleResult:taskLessons[0].sampleResult};
export const retryLessons:ProjectLesson[]=[
 {...common,id:'classify-retry-failure',title:'从错误代码选择下一步',order:1200,check:'retry-classify',starter:retryClassifyStarter,reference:retryClassifyProject,prerequisites:['能恢复任务并核对未知交付','完成“修复分析并证明已有行为未回归”，能区分片段修复与权限/资源错误'],legacyTopics:['0.7','1.8','1.9','1.12','2.8','2.10','4.1','4.2','4.3','4.7','4.10','4.12','6.9','9.5','12.2'],blocks:[
 {kind:'observe',text:'先选“权限拒绝”，开始一个新任务，再继续一个阶段。起点只记 unknown，无法说明下一步。完成本课后应记录 permission 并交接，模型请求只有一次。换成正常场景不能替已经结束的自动链重新领取次数；每个独立实验使用新任务。'},
 {kind:'text',text:'输入错误要改输入，配置、认证与权限错误要检查当前配置或授权；正常空集是查询结果，不能当故障重试。暂时限流或网络错误才可能等待。编译、运行和产物校验错误沿用已有分析修复：只改当前片段，同一数据与权限下最多运行两次，核验失败仍保留原错误。'},
 {kind:'task',text:'从刚完成受控修复的个人工程继续，补入 retry-contract.ts、retry-policy.ts、retry-run.ts。contracts 导入 ResourceAdapter，并让 Adapters extends ResourceAdapter；task-contract 导入 retryStateSchema，在 taskSchema 增加必填 retry 字段；task-snapshot 导入 initialRetry，仅在 createTaskState 的新任务对象中写 retry: initialRetry()。恢复缺失字段必须拒绝，不能补成零。宿主已提供 resources 和 wait：前者只读取或收紧额度，后者受同一截止时间与取消信号约束。'},
 code(retryClassifyProject,'src/contracts.ts'),code(retryClassifyProject,'src/task-snapshot.ts'),{kind:'diff',file:'src/retry-policy.ts'},
 {kind:'task',text:'把已有 task-run 的 query/report 分支接到 retrySession：保存 running 意图，再把 session.adapters 传给 advanceProgress，成功结算，失败保存交接。保留自己的版本、模式、审批和效果复核；main 仍分发 task-*，问题守卫、输入整理和自写 prompt 继续使用。完整task-run接线和串行保存队列已提供；每次save等前次完成后再读取最新revision，保存失败不会静默重试。后面的并发课会观察多个回执同时完成，本课只实现safeFailure的白名单提取，后面分别拆解等待、累计预算和交接内容。'},
 code(retryClassifyProject,'src/task-run.ts'),code(retryClassifyProject,'src/retry-policy.ts'),
 {kind:'text',text:'本阶段保留 queries.ts 对实际 MCP 查询、分析与修复的注册，main 的普通字符串、追问、偏好及显式报告命令也保持原样。query-outcome 继续区分已经核验的修复与未完成错误；成功修复可以推进 report，retry.firstError 仍保留首错。无需再次导入分析文件或重写 Agent 循环。'},
 {kind:'text',text:'读取 error.code 与有限的 retryAfterMs/remainingMs，不解析中文报错。结构未知就记 unknown 并结束。沙箱只把已知 ModelError 的安全字段送入核心；供应商原始错误、Key 和私有路径不写进状态，也不拿来生成下一次提示。网络换一种报错措辞仍是同一个代码。'}, {kind:'check'},
 ]},
 {...common,id:'wait-within-retry-budget',title:'等待后再重试同一请求',order:1210,check:'retry-backoff',starter:retryClassifyProject,reference:retryBackoffProject,prerequisites:['能按结构化错误代码区分重试、修复与结束'],legacyTopics:['4.4','4.5','4.6','4.9','4.11','4.13','12.7','12.10'],blocks:[
 {kind:'observe',text:'上一版能识别暂时故障，但会立即交接。本课选择“每次限流建议等待 1150 ms”，开始新任务并继续。完成后轨迹应出现真实 wait-start/wait-end，等待没有截短成一秒；持续失败达到第三次时停止，没有第四次请求。'},
 {kind:'task',text:'在 nextAction 中返回 wait 与实际 ms：限流采用明确 retryAfterMs；网络或服务暂不可用采用 100、200 ms 递增等待。已经提供三次同类失败上限和八次总模型请求上限；它们统计同一任务的记录，成功或再次调用 helper 都不清零。retrySession 只接受 ready，包装后的模型和工具调用只接受 running；不能只在 task-run 外层拦截。'},
 code(retryBackoffProject,'src/retry-policy.ts'),{kind:'diff',file:'src/retry-policy.ts'},
 {kind:'text',text:'等待必须严格小于本次剩余时间，并留出结算余量。等于、超过余量或限流没有给等待时间，都交接而不派发下一次。等待期间点停止后，计时器随运行取消；晚到响应不能产生新事实。网页关闭或进程退出时可能来不及结算，下一课会检查保存的 running 意图。'},
 {kind:'task',text:'观察 retry-run 中一次完整流的读取：失败的片段仍留在原调用轨迹，只有成功流的终结响应交给 Agent，output、call_id 与 usage 保持完整。模型请求只提出建议，不执行交付，所以这里允许重试；工具调用仍由 Agent 收到完整响应后另行分发。不要把这段循环套在整个任务或报告交付外面。'},
 code(retryBackoffProject,'src/retry-run.ts'),
 {kind:'text',text:'本课保留单次宿主运行的硬上限；跨任务阶段累计资源的接线尚未完成。检查只证明分类、实际等待与三次停止，不能据此宣称恢复后的预算也已累计。模拟故障绑定请求类型，重试执行和等待真实发生，不代表真实供应商可用性。'}, {kind:'check'},
 ]},
 {...common,id:'carry-retry-allowance',title:'保存自动链已经花掉的额度',order:1220,check:'retry-budget',starter:retryBackoffProject,reference:retryBudgetProject,prerequisites:['能观察真实等待、取消和第三次失败后的停止'],legacyTopics:['4.14','5.8','12.8','12.9','12.12','14.1','14.7','16.4'],blocks:[
 {kind:'observe',text:'先正常完成查询，再读取 retry.used。起点每个阶段仍把消耗记成零，下一次运行就看不到已花掉的请求与时间。本课让查询、模型输出、工具、分析和等待使用同一累计余额；人工停留和审批等待不计为执行耗时。'},
 {kind:'task',text:'在 retrySession 启动时读取 resources，计算 retryLimits 减去已保存 used，再交给 resources 收紧。每次保存前用可信 used 的增量结算，并为最后一次 save 预扣一个步骤；模型派发前至少保留五步用于记录意图、请求、HTTP终止与连接关闭、最终保存，输出预留当前状态的序列化长度加512字符。宿主仍会对实际调用与返回值逐项计费，超出时结束。0 就是耗尽，不能用 || 回到默认值。NaN、Infinity、未知键与负数由宿主拒绝，上限只能降低。'},
 code(retryBudgetProject,'src/retry-contract.ts'),code(retryBudgetProject,'src/retry-run.ts'),{kind:'diff',file:'src/retry-run.ts'},
 {kind:'text',text:'累计上限为 12000 ms、32000 输出字符、16000 输出 Token、8 次模型请求、64 个执行步骤与 2 次分析；实际每轮还取宿主当前剩余额度的较小值。时间按执行区间的墙钟增量计算，不把并发子操作耗时重复相加。输出 Token 无真实 usage 时按宿主的保守估计扣减额度；这些值不是供应商账单。读取检查点和界面展示不属于自动业务链。'},
 {kind:'task',text:'running 必须在派发前保存。取消、超时或崩溃后若记录仍为 running，下次只保存交接信息，注明未结算的消耗，不重开请求。保存失败直接报错，不能称“可恢复”；成功保存的旧事实继续可读。正常阶段完成才能保存 ready，再用原余额推进下一阶段。'},
 code(retryBudgetProject,'src/task-run.ts'),
 {kind:'text',text:'只恢复业务 JSON，不恢复 AbortSignal、计时器、Worker、连接或密钥。这里没有实现自动续跑半次请求，也没有通用跨会话限流：未结算链结束后交给人判断。重新修改输入应明确建新任务；它不是同一失败链的自动重试。'}, {kind:'check'},
 ]},
 {...common,id:'handoff-verified-results',title:'把事实与不确定影响交给人核对',order:1230,check:'retry-handoff',starter:retryBudgetProject,reference:retryTaskProject,prerequisites:['能保存累计额度并拒绝自动恢复未结算链'],legacyTopics:['1.9','5.8','11.7','12.10','12.12','14.9','16.11'],blocks:[
 {kind:'observe',text:'选择“有查询事实后断线”，开始新任务并继续。起点虽停止了请求，交接没有记录前面查询的事实。本课完成后，retry.facts 应保留 120000 分、2026-10 华东线上、s5 与 course-sales-v1；正文生成失败不抹去已经核验的工具成果。'},
 {kind:'task',text:'在包装后的 tool 返回处先记录 toolAttempts：调用名、callId、成功或安全错误代码；分析失败再保留原 analysisId。firstError 只记录最早的错误，不能被后续 unfinished 覆盖。然后校验 factSchema，按 factKey 去重，把事实与这次工具尝试在同一次保存中提交，再把原值返回原 dispatch。模型成功先记在本次内存账本，随后随工具结果、下一次派发意图或阶段结束一同保存；每次模型派发前仍须先保存 pending。普通查询返回事实对象，分析工具返回 ok/fact；两种都沿用现有事实契约。不要从模型叙述、console.log 或失败产物中补造事实。'},
 code(retryTaskProject,'src/retry-run.ts'),{kind:'diff',file:'src/retry-run.ts'},
 {kind:'text',text:'交接记录保留原任务、全部尝试、第一次安全错误、最后执行位置、未完成项以及已发生或无法确认的影响。各次失败的错误代码仍保留，不因后来修复成功而删除首错。这里的文件交付只发生在本机，课程不会向外部收件人发送。'},
 {kind:'task',text:'继续复用已有 task-approval 与报告账本：confirmed 读取原回执；requested/unknown 保存 needs-review 和人工交接，不再次调用 deliver。只有明确 not_started 且当前批准、参数和有效期仍匹配时，才有资格重试同一稳定文件身份。认证、权限或过期不能借退避绕过。'},
 code(retryTaskProject,'src/task-run.ts'),
 {kind:'observe',text:'核对未知交付时的实际文件与原预览；重复继续不应出现新的交付调用或文件。若确认记录丢失，保留 unknown，不把“没看到成功”推断成“肯定没发生”。人工核对完成后的迁移或重新授权需要明确决定，本课不会自动清空未知记录。'}, {kind:'check'},
 ]},
 {...common,id:'retry-handoff-challenge',title:'重建环境后不重开失败链',order:1240,check:'retry-challenge',starter:retryChallengeStarter,reference:retryTaskProject,prerequisites:['能保存带事实和影响范围的交接记录，并复核幂等交付'],legacyTopics:['4.14','5.8','12.7','12.8','12.9','12.10','12.12','16.4','16.11'],blocks:[
 {kind:'observe',text:'故障起点在读取 handoff 或 running 后清空次数与余额。先让网络连续失败，再刷新读取并继续：旧失败链可能重新请求。修复后，即使换正常场景、换错误文案或重建运行环境，也不能重新领取这条链的次数。'},
 {kind:'task',text:'删除清空 retry 状态的分支，保留已保存尝试、消耗与成果；handoff 直接返回，running 只生成注明不确定消耗的交接。检查会在实际等待时停止，随后从新沙箱恢复，并核对没有新的模型、工具或等待事件。'},
 {kind:'diff',file:'src/task-run.ts'},code(retryTaskProject,'src/task-run.ts'),
 {kind:'task',text:'使用自己的工程完成两组独立实验：网页创建任务、查询后故障、真实刷新再读；下载当前代码，在独立目录创建任务、故障后真正退出 Node，再启动新进程读同一记录。分别核对原问题、事实、首错、次数及没有重复效果。导出包不含任务私密记录，批准不跨宿主继承。'},
 {kind:'text',text:'再用变化数据和正常空集验证查询与报告仍由现有核心执行。分析失败只能进入原片段修复，权限与资源上限保持不变；有效修复可以继续生成报告，原首错仍留在账本。两次分析后继续失败就留下证据。当前小样例能在原额度内完成，较长片段、数据与状态仍可能达到真实上限；此时保留已保存的事实并交接，不保证所有最大字段组合都能一次跑完。等待、分析、模型和输出共用当前运行限制，不能在 catch 中新建一轮执行器绕过。'}, {kind:'check'},
 ]},
];
