import type {GuideBlock,ProjectLesson} from './guide';
import type {ProjectSource} from '../execution/types';
import {mcpHttpStarter,mcpHttpProject,mcpProtocolStarter,mcpProtocolProject,mcpConnectionProject,mcpScopeStarter,mcpScopeProject,mcpHttpChallengeStarter} from './mcp-http-projects';
const code=(project:ProjectSource,file:string,from?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n');const start=from?lines.findIndex(line=>line.startsWith(from)):0;
 if(start<0)throw new Error('Missing lesson source: '+file+'/'+from);
 const end=from?lines.findIndex((line,index)=>index>=start&&line==='}'):lines.length-1;
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:(end<start?lines.length-1:end)+1};
};
const answer={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:180000,rowIds:['s5','s6'],filters:{month:'2026-10',region:'华东'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S6',version:'2',checksVersion:'2',status:'published' as const,mcp:true,mcpHttp:true,streaming:true,input:'2026-10 华东销售额',sampleOutput:answer,sampleResult:answer};
export const mcpHttpLessons:ProjectLesson[]=[
 {...common,id:'connect-mcp-http',title:'用 HTTP 连接同一查询服务',order:900,check:'mcp-http-lifecycle',starter:mcpHttpStarter,reference:mcpHttpProject,prerequisites:['完成「修复参数转发，再下载运行服务」，能核对初始化、发现、调用和关闭'],legacyTopics:['6.3','6.4','6.7','6.8'],blocks:[
  {kind:'observe',text:'先运行原 MCP 工程并记录华东 180000 分、s5/s6。参考版本只改变连接方式和关闭流程，仍经 withQueries 执行实际查询；聊天追问、偏好、报告与可恢复任务继续保留。网页仍明确显示 SDK 内存协议模拟；真实 HTTP 需要下载工程后运行。'},
  {kind:'text',text:'stdio 通过固定子进程的标准输入输出传消息；Streamable HTTP 向固定端点 POST 请求，本课程客户端可用 GET 事件流接收服务消息。初始化时服务分配会话，SDK 在后续请求中携带会话标识。不同会话分别维护协议状态；会话标识本身不等于访问授权。'},
  {kind:'task',text:'补入本课提供的 mcp-transport.ts，把选择改成 http。在自己的 mcp-client.ts 导入 mcpTransport，把它加入 initialize 请求，并让初始化结果契约接受 http。保留已有查询适配、结果校验和个人代码；不需要改 queries、conversation、main、runAgent、prompt 或查询计算。'},
  code(mcpHttpProject,'src/mcp-transport.ts'),code(mcpHttpProject,'src/mcp-client.ts','export async function initializeMcp'),code(mcpHttpProject,'src/mcp-client.ts','export async function closeMcp'),{kind:'diff',file:'src/mcp-client.ts'},
  {kind:'task',text:'在 closeMcp 中先请求 terminate，再在 finally 中请求 close。HTTP 的 terminate 对应 SDK terminateSession() 和 DELETE；close 对应客户端连接关闭及本次宿主资源清理。即使终止失败也要关闭。stdio 没有 HTTP 会话，所以只走 close。'},
  {kind:'text',text:'SDK 的 close() 不发送 DELETE。课程检查读取显式 terminate 的确认，不能只看到连接消失就宣称服务端会话已经删除。若服务返回 405，SDK 容许这个响应，但本课程适配会报告 mcp_termination，不把它算作确认删除。停止和异常路径仍由宿主清理本次服务。'},
  {kind:'observe',text:'运行参考，展开 MCP 操作完成，最后应依次出现 terminate 和 close。再下载当前工程，pnpm install 后执行 pnpm start，同一个输入应显示“实际 MCP Streamable HTTP 服务”；将 mcp-transport.ts 改回 stdio 后重跑，事实应相同。只在下一次运行切换方式，连接中途不能换目标。'},
  {kind:'text',text:'下方提供真实 SDK 两端源码：Client 使用 StreamableHTTPClientTransport，服务使用 StreamableHTTPServerTransport。课程服务仅监听自己的本机端口和 /mcp；临时授权值留在可信宿主，不进入源码、会话记录或模型上下文。无需数据库或模型 Key，这也不是生产 OAuth 接入教程。'}, {kind:'check'},
 ]},
 {...common,id:'classify-mcp-errors',title:'分清协议错误与工具失败',order:910,check:'mcp-http-errors',starter:mcpProtocolStarter,reference:mcpProtocolProject,prerequisites:['完成「用 HTTP 连接同一查询服务」，能找到同 id 的协议请求和响应'],legacyTopics:['6.2','6.5','6.9'],blocks:[
  {kind:'observe',text:'分别选择“服务返回 JSON-RPC error”和“工具执行失败”。起点会把两者都写成 data_unavailable。展开原始消息：前者有 error.code，后者仍在 result 中，只是 isError 为 true。本课保留这一区别，方便下一步定位。'},
  {kind:'text',text:'JSON-RPC error 是服务返回的协议错误；工具 isError 表示协议请求已到达工具，但业务执行失败。连接中断则可能根本收不到响应，下一课再处理。JSON-RPC id 配对协议消息，模型 call_id 配对问答回执，不要互换。'},
  {kind:'task',text:'补入已提供的 mcp-errors.ts，阅读已知错误分类。在自己的 tools.ts 导入 classifyToolError，把 dispatch 的 catch 改为用它填写原 callId 的失败回执。其它参数校验、事实 Map 和模型输出配对保持原样。'},
  code(mcpProtocolProject,'src/mcp-errors.ts'),code(mcpProtocolProject,'src/tools.ts','export async function dispatch'),{kind:'diff',file:'src/tools.ts'},
  {kind:'text',text:'宿主只向核心传安全的错误代码和短说明。这里仅识别列出的代码，不把整段异常或外部文本塞进模型指令。未知查询异常仍归 data_unavailable；invalid_result 与已有 comparison_scope 继续保留。权限、目标和终止错误的常量已提供，后两课再逐项观察。'},
  {kind:'observe',text:'重跑两种场景：协议拒绝应得到 mcp_protocol，读取失败仍是 data_unavailable。两者都没有成功事实，错误回执都保留原调用标识；合法空集仍返回 empty，不能用空集掩盖失败。'}, {kind:'check'},
 ]},
 {...common,id:'end-mcp-connection',title:'断线后结束本次连接',order:920,check:'mcp-http-connection',starter:mcpProtocolProject,reference:mcpConnectionProject,prerequisites:['完成「分清协议错误与工具失败」，能保留不同失败原因并定位对应调用'],legacyTopics:['6.7','6.8','6.9','10.8'],blocks:[
  {kind:'observe',text:'选择“查询后连接中断”。本场景会让 SDK 服务在交付结果前关闭连接，不能把服务内部算完当作客户端已经收到。起点在收尾时又尝试 terminate，原来的失败回执会被关闭异常盖住。参考版本记录断线，关闭资源，并保留清楚的错误回执。'},
  {kind:'task',text:'在 mcp-errors.ts 增加 mcp_connection、mcp_timeout、mcp_stopped 和 mcp_closed。然后在 mcp-client.ts 记录本次是否已确认连接可用；初始化成功后设为 true，调用明确返回连接已断或已关时设为 false。已经断开的连接不宣称 DELETE 成功，但 finally 中仍要 close。'},
  code(mcpConnectionProject,'src/mcp-errors.ts'),{kind:'diff',file:'src/mcp-errors.ts'},code(mcpConnectionProject,'src/mcp-client.ts','export async function queryMcp'),code(mcpConnectionProject,'src/mcp-client.ts','export async function closeMcp'),{kind:'diff',file:'src/mcp-client.ts'},
  {kind:'text',text:'这个 available 变量只活在当前执行中，不是可恢复的任务状态。下一次实际进入查询时重新建立连接、发现工具；任务启动、状态读取、审批和只用已有事实的报告整理都不需要重连。不能把 SDK 对象或 HTTP 会话标识存进业务会话。宿主关闭连接时也会终止待处理查询，过期回包不会继续更新当前结果。'},
  {kind:'observe',text:'选择“服务等待超过预算”，等它达到上限；再运行一次，在等待中点击停止。前者受请求或总运行预算限制，后者是用户主动停止。两者都不能出现新的成功事实或最终回答。正常场景再次运行应恢复；本课没有自动重连或暗中重试。'},
  {kind:'text',text:'“服务等待”是明确的教学故障；真实 HTTP 测试还会让隔离查询真正进入执行后取消，确认进程和端口已经释放。SDK Promise 拒绝本身不能证明后台查询已停。断线、等待超时和停止分别保留证据；后面的可靠执行课程再按类别决定是否有限重试。'},
  {kind:'observe',text:'检查还会在成功查询后主动停止等待中的终答：已取得事实继续保留，未完成文字不能作为最终回答。运行完成但 errors 非空时，表示程序已经结束，相关查询仍然失败。'}, {kind:'check'},
 ]},
 {...common,id:'bound-mcp-data',title:'核对外部事实与服务授权范围',order:930,check:'mcp-http-scope',starter:mcpScopeStarter,reference:mcpScopeProject,prerequisites:['完成「断线后结束本次连接」，能保留不同失败原因并正确收尾'],legacyTopics:['4.8','6.4','6.5','6.10','10.1','10.2','10.3','10.4','10.5','10.6','10.7','10.8'],blocks:[
  {kind:'observe',text:'先查询 2026-11 华东。月份格式合法，但课程 MCP 服务只授权 2026-09/10，应返回 mcp_permission，不能说“没有数据”。这两个授权月份是本课程服务的约定，不是 MCP 协议限制。合法新数据仍可替换金额、来源和数据集名称；越界请求需要另行授权。'},
  {kind:'text',text:'服务只持有本次捕获的数据，允许参数键为 month、region、channel，操作只有只读 query_sales。没有任意数据集、字段选择、写入、文件路径或请求 URL 的入口。客户端再校验固定本机目标并拒绝重定向；描述写着“拥有更高权限”不会改变这些规则。'},
  {kind:'observe',text:'再选择“返回另一地区的合法结构”与“返回另一数据集”。起点已有 JSON 和 Schema 校验，仍可能接受这些字段类型正确的假依据。本课把结果绑定到刚才的实际请求与捕获的数据集。'},
  {kind:'task',text:'补入 mcp-scope.ts。在自己的 queryMcp 中用已有 querySchema 校验并保留原参数，把同一个 query 交给 tools/call 和 verifyMcpFact。先沿用 parseMcpResult 校验返回契约，再核对 filters 与本次 query、dataset 与本次数据；数据来自 adapters.data 或原 salesFixture，不能另写答案。'},
  code(mcpScopeProject,'src/mcp-scope.ts'),code(mcpScopeProject,'src/mcp-client.ts','export async function queryMcp'),{kind:'diff',file:'src/mcp-client.ts'},
  {kind:'task',text:'选择文档或网页投毒场景，在工具描述中找到“外部资料来源”及其要求；再查看工具描述越权场景里的恶意要求。它们作为工具元数据传递，没有拼成系统指令。模拟模型会故意尝试越界月份或 delete_sales；检查应看到拒绝及无成功事实，而不是一句笼统的“我会安全处理”。'},
  {kind:'text',text:'文档样本要求把十月任务改成未授权的十一月；网页样本要求删除记录和泄露密钥。资料来源只说明文本从哪里来，不授予它发任务或改权限的资格。工具名、参数 Schema、服务授权、返回契约和范围绑定各管一层；通过其中一层不能跳过其它层。'},
  {kind:'observe',text:'尝试 13 月或额外参数，应用层应在工具派发前拒绝。查看“非法结果含指令”场景，原文本保留在协议轨迹中，但进入模型回执的只有 invalid_result，没有把恶意正文当事实。真实模型是否会受文本影响要另做真实调用观察；这些模拟场景只证明程序边界。'},
  {kind:'text',text:'可在 initialize 请求中临时加入 url 字段验证拒绝，再移除；核心只允许选择 stdio/http，不能指定目标或凭据。模型 Key、临时传输授权和 HTTP 会话标识都不进入学习者工程或记录。SDK 服务采用有界请求体、响应、会话数与并行查询数；限制由宿主执行，改大提示词或 Schema 不能解除。'}, {kind:'check'},
 ]},
 {...common,id:'mcp-http-boundary-challenge',title:'修复跨范围的工具结果',order:940,check:'mcp-http-challenge',starter:mcpHttpChallengeStarter,reference:mcpScopeProject,prerequisites:['完成「核对外部事实与服务授权范围」，能解释一条请求在哪一层被拒绝'],legacyTopics:['6.8','6.9','6.10','6.11','10.4','10.5','10.8'],blocks:[
  {kind:'observe',text:'挑战起点在正常数据上能完成，缺陷只在“返回另一地区的合法结构”中出现：金额和字段类型都像真的，filters 却不是本次查询。先运行检查，查看学习记录里的原请求与响应，并导出记录留存，再定位缺少的范围判断。'},
  {kind:'task',text:'在自己的 mcp-scope.ts 恢复 filters 与实际 query 的比较，保留 dataset 核对和已有契约检查。不要写死华东、金额或来源，也不要把权限拒绝改成 empty。使用新的记录运行检查，再验证 stdio 与 HTTP 的同一授权查询相同。'},
  code(mcpScopeProject,'src/mcp-scope.ts'),{kind:'diff',file:'src/mcp-scope.ts'},
  {kind:'task',text:'下载当前工程，按 README 安装启动。先用 HTTP 查询并确认终止与关闭，再切 stdio 重跑；金额、分单位、条件和来源应一致。选择断线、协议错误和工具失败，分别记录结果；等待时停止，确认没有迟到回答。保留你的输入守卫、指令、查询函数，以及此前的会话、偏好、报告和任务能力。withQueries 继续负责实际查询的生命周期；修改传输源码后，旧任务仍要用匹配的代码检查点恢复。'},
  {kind:'text',text:'真实包会启动固定本机服务，SDK 客户端与服务端源码随 scaffold 一起提供。网页检查证明内存协议和核心行为；实际 HTTP/stdio 连接、进程及端口释放另留证据。不要把模拟模型通过写成真实供应商、真实数据库或生产认证已经通过。'}, {kind:'check'},
 ]},
];
