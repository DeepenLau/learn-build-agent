import type { ProjectSource } from '../execution/types';
import type { GuideBlock,ProjectLesson } from './guide';
import { preferenceWriteStarter,preferenceWriteProject,preferenceObservationStarter,preferenceObservationProject,preferenceRecallStarter,preferenceRecallProject,preferenceContextStarter,preferenceContextProject,preferenceCorrectionStarter,correctedPreferenceProject,preferenceChallengeStarter } from './preference-projects';
const code=(project:ProjectSource,file:string,from?:string,until?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n'),start=from?lines.findIndex(line=>line.startsWith(from)):0,end=until?lines.findIndex((line,index)=>index>start&&line.startsWith(until)):lines.length;
 if(start<0||end<=start)throw new Error('失效的偏好课程引用');return {kind:'code',version:'reference',file,startLine:start+1,endLine:end};
};
const sample={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:120000,rowIds:['s5'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S3',version:'1',checksVersion:'1',status:'published' as const,streaming:true,input:'2026-10华东线上销售额',sampleOutput:sample,sampleResult:sample};
export const preferenceLessons:ProjectLesson[]=[
 {...common,id:'choose-persistent-preferences',title:'只保存明确值得复用的偏好',order:500,check:'preference-write',starter:preferenceWriteStarter,reference:preferenceWriteProject,
 prerequisites:['完成连续追问，能保留自己的 main 输入校验和完整会话读写'],legacyTopics:['3.1','8.1','8.2'],blocks:[
  {kind:'observe',text:'先普通运行一次查询：会话可以保留完整轮，偏好存储仍为空。接好本课入口后，在“跨会话偏好”中选择报告长度为简短，勾选明确复用并保存，再点“读取全部记忆”。换到新会话后再读，应得到同一条偏好与原来源。'},
  {kind:'text',text:'当前问题与运行中的计数属于工作记忆；上次查询的发生时点和事实是情景记忆；“以后报告简短”是可复用的语义记忆。本课只接受明确选择的表达偏好。任务执行到哪一步、是否已交付文件属于任务检查点，不放进偏好条目。'},
  {kind:'text',text:'存储脚手架已经提供：preference.context 返回时间与捕获的会话身份，load 读取版本，save 用 revision 防止旧写入覆盖新记录。网页保存到当前浏览器，本地保存到独立目录的 .course-preferences.json；它们与会话、报告审批分开。存储原语不替你选择值得记住的内容。'},
  {kind:'task',text:'点击“补入本课提供的文件”取得 memory-contract.ts 和 memory.ts。在已有 contracts.ts 导入 PreferenceAdapter，并给 Adapters 增加可选 preference 字段。main 输入改为 unknown，把命令对象交给 runMemoryCommand；字符串仍沿用自己的输入守卫、prompt、查询和会话保存。补文件不会改这两份旧文件。'},
  {kind:'diff',file:'src/contracts.ts'},code(preferenceWriteProject,'src/main.ts'),
  {kind:'task',text:'起点的 candidateSchema 把 explicit 与 reusable 当作任意布尔值。将两者改成 z.literal(true)，并保留 strict、键值选项和凭据模式检查。缺少明确意愿、没有未来用途、整段 transcript、额外 source 原文或凭据都应在 save 前拒绝。写入时逐字段构造 entry，不能直接保存整个 input。'},
  code(preferenceWriteProject,'src/memory.ts','const candidateSchema','export async function readMemory'),code(preferenceWriteProject,'src/memory.ts','export async function runMemoryCommand'),{kind:'diff',file:'src/memory.ts'},
  {kind:'text',text:'来源只记录 kind、sessionId、actionId 和时间，不保存原问题、原对话或自由备注。id、关键词及来源标识也有边界检查，不能把密钥挪到元数据里。来源/有效期结构已提供，下一课会拆解并增加显式的历史观察。'},
  {kind:'text',text:'参考工程沿用上一组的窗口与摘要模块。若从连续追问直接继续，可以保留原 context-session 与 budget 接线；补入的上下文模块只是可对照的预置代码，不要求本课重写摘要。完整窗口计费与摘要在前面的上下文课程展开。'},
  {kind:'check'},
 ]},
 {...common,id:'record-memory-provenance',title:'给记忆保留来源与有效期',order:510,check:'preference-source',starter:preferenceObservationStarter,reference:preferenceObservationProject,
 prerequisites:['完成“只保存明确值得复用的偏好”，能从真实存储读回一条 entry'],legacyTopics:['8.3','8.9'],blocks:[
  {kind:'observe',text:'先读取上课保存的条目，查看 source、createdAt 和 expiresAt。有效期结束并不等于删除记录；下一课会把过期条目排除在默认召回之外。本课再显式保存一次历史查询观察，用它区分“当时查到的值”与“当前数据”。'},
  {kind:'task',text:'补入 memory-observation.ts，在 main 增加 remember-observation 分支：先 registerSales 一次，再调用 rememberObservation，传入现有查询指令。如果自己已有问题守卫，也对命令的 question 应用同一校验。这个分支直接返回；普通问答仍走原有注册与会话保存，不能重复注册。'},
  {kind:'diff',file:'src/main.ts'},
  {kind:'task',text:'把 rememberObservation 的占位函数替换为实际实现。命令必须明确、可复用且有有效 TTL；随后调用原 runAgent，只接受无错误的一份 queryFact。保存过滤条件、整数分、来源 ID 和数据集，key 由 queryKey 生成。source 标为 tool-observation，时间来自宿主；不要保存提问文本或模型解释。'},
  code(preferenceObservationProject,'src/memory-observation.ts'),{kind:'diff',file:'src/memory-observation.ts'},
  {kind:'text',text:'MemoryEntry 区分 preference 与 observation。偏好值来自受限选项；观察值使用已有 queryFactSchema。条目必须有来源，有效期晚于创建时间。缺少字段、错误来源、坏纠正关系属于错误记录，读取失败时保留原记录，不清空后假装恢复。supersedes、supersededBy 和纠正链检查已经提供，会在“关联旧值并保存偏好纠正”一课展开。'},
  code(preferenceObservationProject,'src/memory-contract.ts','const entryFields','export interface PreferenceAdapter'),
  {kind:'observe',text:'输入“2026-10 华东线上销售额”，勾选明确复用，再点“查询并保留历史观察”。核对实际 query_sales 结果和保存的 value。默认记录是 s5 的 120000 分。以后数据变化，这条记录仍是过去的观察；需要当前事实时必须重查。'},
  {kind:'check'},
 ]},
 {...common,id:'recall-relevant-memories',title:'按关键词召回并筛选记忆',order:520,check:'preference-recall',starter:preferenceRecallStarter,reference:preferenceRecallProject,
 prerequisites:['能核对条目的类型、来源、创建时间和有效期'],legacyTopics:['8.4','8.6','8.8'],blocks:[
  {kind:'observe',text:'保存多个带不同关键词的偏好，再按“销售报告”召回。起点的 recallMemory 总返回 no_match。实现后，命中“销售”和“报告”的条目应优先于只命中“报告”的条目；“库存盘点”应没有匹配。关键词检索不理解所有同义表达，向量相似度留在选修。'},
  {kind:'task',text:'补入 memory-recall.ts，并在 main 的通用记忆命令之前增加 recall-memory 分支，返回 {memory: await recallMemory(...)}。在新模块中调用 readMemory 和 preference.context，按当前时间排除过期条目；已被纠正的旧条目也不参与默认召回。'},
  {kind:'diff',file:'src/main.ts'},code(preferenceRecallProject,'src/memory-recall.ts'),
  {kind:'task',text:'把问题与关键词做 NFKC 和小写规范化，统计不同关键词的命中数。按命中数、来源优先级、创建时间倒序，再按 id 固定顺序排序。纠正来源优先于普通明确偏好，历史观察排在同等相关性的偏好之后；时间较新不会让旧销售观察变成当前事实。'},
  {kind:'text',text:'同一 memoryGroup 出现不同值时，记录 conflict 并排除这些冲突条目，不靠最新时间猜一个值。没有关键词命中是 no_match，只有过期命中是 expired；IO 或条目格式失败返回 error。其它不冲突的相关条目仍可使用，冲突键必须等用户澄清。'},
  {kind:'observe',text:'试无匹配词、过期时间、两个相反的报告长度，以及存储读取失败。检查会核对这些状态是否分开，并确认错误读取没有覆盖原记录。普通问答自动使用召回的接线在下一课完成。'},
  {kind:'check'},
 ]},
 {...common,id:'budget-retrieved-memory',title:'给可选记忆留出有限空间',order:530,check:'preference-context',starter:preferenceContextStarter,reference:preferenceContextProject,
 prerequisites:['完成关键词召回；能找到 agent 每轮调用的 buildRequest'],legacyTopics:['8.7','16.3'],blocks:[
  {kind:'observe',text:'先保存简短偏好和一份历史销售观察，再普通查询同一范围的新数据。起点仍未把召回结果交给模型。完成后，在实际模型请求中找到 retrieved_memory，核对 id、来源与有效期；instructions 中不应出现这些条目的内容。'},
  {kind:'text',text:'memoryItems 与固定的 memoryInstructions 已提供。前者生成一条 assistant 数据消息，后者只说明数据的用途与可信范围。不要把用户记忆拼成系统指令，也不要把这条数据消息写回对话轮。'},
  {kind:'task',text:'补入 memory-context.ts 和 memory-budget.ts。在已有 main 中先调用 recallMemory，记录召回状态，再把 memoryItems(memory) 放在 historyFor(session) 前。保留原 onTurn 回调与 appendTurn/save：agent 按 previous.length 截取本轮，记忆前缀不会保存进 session。保留原输入守卫和个人 prompt，只追加固定使用规则。'},
  code(preferenceContextProject,'src/memory-context.ts'),{kind:'diff',file:'src/main.ts'},
  {kind:'task',text:'把 agent.ts 的 buildRequest import 指向 memory-budget。在新预算模块先调用原 budget.buildRequest，得到不带可选记忆的 baseline；随后从至多三条开始尝试。只要挤掉 baseline 能保留的问题/历史/工具事实，或缩小 baseline 的 max_output_tokens，就减少最低相关条目。不能只检查输入相同而忽略输出预留。'},
  code(preferenceContextProject,'src/memory-budget.ts'),{kind:'diff',file:'src/agent.ts'},
  {kind:'text',text:'这里复用已有计费函数，不另造 token 估算器。它可以是原输入预算，也可以是前面窗口与摘要课的 buildRequest；相关实现已作为预置代码提供。每一轮工具回执变大时都会重新试算，记忆只能使用保住任务依据和输出额度后的余量。实际纳入的条目以当次模型请求为准，控制台列出的 candidateIds 只是召回候选。'},
  {kind:'observe',text:'检查会把记忆中的旧销售额 1000 分与新工具事实 5000 分并列，要求回答使用新来源。再检查保存的 session：应保留完整调用与回执，但没有 retrieved_memory。存储出错时要显示 memory 错误，仍可用新工具事实完成查询，不能冒认读取成功。'},
  {kind:'check'},
 ]},
 {...common,id:'correct-persistent-preferences',title:'关联旧值并保存偏好纠正',order:540,check:'preference-correction',starter:preferenceCorrectionStarter,reference:correctedPreferenceProject,
 prerequisites:['能在实际模型 input 中核对召回条目，并区分偏好存储与 session'],legacyTopics:['8.8','8.10'],blocks:[
  {kind:'observe',text:'先保存简短，再保存详细，两条互相矛盾的偏好应成为 conflict。读取全部记忆后选择“详细”，执行纠正。起点没有实现 correctMemory；完成后，新会话默认只召回新值，旧值仍能在读取全部记忆时追溯。'},
  {kind:'task',text:'补入 memory-correct.ts，在 main 的通用记忆命令之前增加 correct-memory 分支。实现 correctionSchema、旧条目检查和 CAS 保存：oldIds 必须存在、同 kind/key、尚未被替换，并覆盖当前所有冲突旧值。陈旧或遗漏的请求返回 memory_conflict，让用户重新读取。'},
  {kind:'diff',file:'src/main.ts'},code(correctedPreferenceProject,'src/memory-correct.ts'),
  {kind:'task',text:'新条目用 user-correction 来源，supersedes 关联旧 ID；对应旧条目写入 supersededBy。不要删旧值，也不能让新值出现在另一个偏好键下。memoryStateSchema 在读回时同样检查双向关系、同组和纠正来源，不能只相信正常写入函数。'},
  code(correctedPreferenceProject,'src/memory-contract.ts','export const memoryStateSchema','export interface PreferenceAdapter'),
  {kind:'observe',text:'换会话、刷新，再读取和召回。核对新值、原值、来源会话与时间；在独立包停止服务后重新启动，也应读到同一条纠正链。模型后续怎么表达要从实际请求与模型返回判断，不能只看一个 preference getter。'},
  {kind:'text',text:'本组已经把纠正后的数据交给模型。报告阶段会生成实际正文，最终组合挑战再核对新报告采用新偏好、旧值不再生效且事实来源不变；本课不另建模板报告。'},
  {kind:'check'},
 ]},
 {...common,id:'persistent-preference-challenge',title:'换会话与重启后复验记忆',order:550,check:'preference-challenge',starter:preferenceChallengeStarter,reference:correctedPreferenceProject,
 prerequisites:['完成写入、来源、关键词召回、预算与纠正；能读实际请求和本地文件'],legacyTopics:['8.10','8.9','16.3'],blocks:[
  {kind:'observe',text:'用起点保存简短偏好，再在新会话纠正为详细，最后重新召回。检查会发现旧值又参与匹配，使正确的新值被当作冲突排除。查看保存记录与实际请求，区分“纠正没有保存”和“召回又读回了旧值”。'},
  {kind:'task',text:'修复 memory-recall.ts，使已经 superseded 的条目不参与默认检索，保留读取全部记忆时的追溯能力。不要删除历史来让检查通过，也不要把 conflict 改成 matched。用来源、时间和纠正关联说明为什么选择新值。'},
  {kind:'diff',file:'src/memory-recall.ts'},code(correctedPreferenceProject,'src/memory-recall.ts'),
  {kind:'observe',text:'再换一批销售数据，核对旧观察和新工具事实的金额、范围、rowIds 与 dataset。保存行为必须有明确意愿，value、关键词、来源和纠正关联都不能夹带凭据。缩小上下文后检查实际 max_output_tokens；可选记忆不能挤掉输出预留。'},
  {kind:'task',text:'下载自己的当前工程，逐份核对 TypeScript 文件。网页新建会话并刷新，本地真正停止再启动进程，分别写入、纠正和读取。工程包只带源码与脚手架，不携带浏览器记忆、模型配置、会话或报告记录；本地需重新明确保存要用的信息。模块可按正常 import 重命名，可信存储能力不会因文件名变化而消失。'},
  {kind:'details',title:'实际持久化和模拟的边界',text:'课程模拟验证模型请求、工具事实和存取流程，不证明模型在所有问题上正确采用偏好。关键词检索不等于 Embedding。读取错误不会自动清空原文件；先备份并核对格式。完整任务恢复与已批准交付使用各自的记录，不依赖本课的偏好条目。'},
  {kind:'check'},
 ]},
];
