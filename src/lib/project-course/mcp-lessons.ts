import type { GuideBlock,ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import {mcpStarter,mcpInitializeProject,mcpDiscoveryProject,mcpQueryProject,mcpValidatedProject,mcpChallengeStarter} from './mcp-projects';
const code=(project:ProjectSource,file:string):GuideBlock=>({kind:'code',version:'reference',file,startLine:1,endLine:project.files[file].trimEnd().split('\n').length});
const answer={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:180000,rowIds:['s5','s6'],filters:{month:'2026-10',region:'华东'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S6',version:'1',checksVersion:'1',status:'published' as const,mcp:true,streaming:true,input:'2026-10 华东销售额',sampleOutput:answer,sampleResult:answer};
export const mcpLessons:ProjectLesson[]=[
  {...common,id:'initialize-mcp',title:'建立 MCP 连接并协商能力',order:800,check:'mcp-initialize',starter:mcpStarter,reference:mcpInitializeProject,
    prerequisites:['完成「修复多发一次的循环并核对中断」，能读懂查询参数、事实与完整工具回执'],legacyTopics:['6.1','6.2','6.3','6.4','6.5','10.1','10.3','10.5','10.6'],blocks:[
      {kind:'observe',text:'先运行当前工程，记录华东 180000 分及 s5/s6 来源，再运行本课参考版本。答案暂时相同；参考轨迹多了 initialize 请求、同 id 的响应和没有 id 的 notifications/initialized。查询仍走本地函数。本课先把连接建立与业务查询分开观察。'},
      {kind:'text',text:'MCP 规定客户端如何发现和调用外部能力。助理程序是客户端；课程服务声明工具并执行你的查询函数。模型仍只提出工具请求，问答循环负责派发和反馈。这里使用内存销售夹具，不需要数据库，也无需真实模型配置。参考工程已带筛选、汇总和比较模块；若你从有限循环课直接进入，这些模块作为已提供代码使用，计算过程在销售查询小课展开。本课只迁移 query_sales，其它工具继续本地执行。'},
      {kind:'text',text:'网页使用官方 SDK 的 InMemoryTransport，在同一 Worker 内运行两端，属于协议模拟。下载工程使用 Node SDK 的 StdioClientTransport 启动独立服务进程，通过标准输入输出传消息。两者都调用你当前源码中的查询函数。模型是否模拟与 MCP 是否真实 stdio 是两个独立维度。'},
      {kind:'task',text:'延续自己的工程时，先补入本课提供的 mcp-client.ts、mcp-service.ts、mcp-result.ts、mcp-mode.ts。它们是已提供的客户端适配、服务注册、结果解码和选择文件，后四课逐步展开。补文件不会修改你已有的 contracts、tools、agent、main；下面这些接线必须在自己的文件中完成。'},
      {kind:'task',text:'在 Adapters 增加 mcp(request: unknown): Promise<unknown>。按本课 tools.ts 的导出保留实际 querySales、querySchema、queryTool、queryFactSchema 和 salesTools，不能重写另一份查询。registerSales 暂时仍调用原函数，可选 queryExecutor 接点在第三课加入；若你已做聚合与比较，保留原事实 Map 的写入和其它工具。保留自己的 prompt、输入清理及数据夹具。'},
      code(mcpInitializeProject,'src/contracts.ts'),code(mcpInitializeProject,'src/tools.ts'),
      {kind:'text',text:'如果你仍使用有限循环课的 tool-contract.ts，原 factSchema 就是查询事实 Schema：从 tools.ts 重新导出 factSchema as queryFactSchema、querySchema、queryTool 和 querySales，再导出 const salesTools = [queryTool] 即可。本课不要求把自己的基础查询换成汇总版本；已经完成渠道与比较课时，则直接导出已有 queryFactSchema 和 salesTools。'},
      {kind:'text',text:'main 现在用 try/finally 包住一次运行：先 initializeMcp，再注册本地查询并等待 runAgent，最后 closeMcp。await 很重要，否则 finally 会在问答结束前关连接。强制停止可能让学习者 finally 来不及执行，宿主仍负责终止服务和隔离查询进程。'},
      code(mcpInitializeProject,'src/main.ts'),{kind:'diff',file:'src/main.ts'},code(mcpInitializeProject,'src/mcp-client.ts'),
      {kind:'text',text:'adapters.mcp 是已提供的窄代理；QuickJS 中没有 Node SDK import，也不能传任意命令、URL 或环境变量。展开下方“预置 MCP SDK 两端代码”可读实际 Client.connect、Server 和 stdio 启动代码。SDK 完成协议版本协商；initializeMcp 还检查 tools 能力，能力不足就停止，不能把连接成功当作工具可用。'},
      {kind:'observe',text:'展开 MCP 消息，按 id 配对 initialize 的请求和响应。notifications/initialized 没有 id，不等待对应结果。再选择“服务未声明工具能力”，应在模型请求前失败。切回正常场景完成检查。'}, {kind:'check'},
    ]},
  {...common,id:'discover-mcp-tools',title:'发现允许的工具，再交给模型',order:810,check:'mcp-discovery',starter:mcpInitializeProject,reference:mcpDiscoveryProject,
    prerequisites:['完成「建立 MCP 连接并协商能力」，能按 JSON-RPC id 配对请求和响应'],legacyTopics:['2.2','2.3','6.3','6.4','6.5','6.8'],blocks:[
      {kind:'observe',text:'运行起点，先看 initialize 和本地查询。运行参考版本后，初始化与模型请求之间多出 tools/list。展开响应中的 query_sales 描述和 inputSchema，再与本次 model-request.tools 对照；模型看到的是实际发现内容。'},
      code(mcpDiscoveryProject,'src/mcp-client.ts'),
      {kind:'text',text:'discoverMcp 只接收 query_sales。SDK 宿主也有同一允许范围，即使服务额外声明了工具，学习者代码也不能越过宿主限制去调用。发现结果还要有有效名称、描述和对象 Schema；未初始化、尚未发现或发现不到唯一允许工具，都不能执行查询。工具 Schema 描述可接收的输入，调用时仍用自己的 querySchema 做运行时校验。'},
      {kind:'task',text:'在 main 的 initializeMcp 后调用 discoverMcp，用发现结果替换 salesTools 中的 query_sales，保留其它本地工具，再把合并数组传入 runAgent 第四参数的 tools。在 agent.ts 的现有可选 context 对象中加入 tools?: unknown[]，把 buildRequest 的工具数组改为 context?.tools ?? salesTools；如果你的旧版本只有 queryTool，默认仍可用 [queryTool]。保留已有会话 items/onTurn，不覆盖整个 context 对象或循环。'},
      code(mcpDiscoveryProject,'src/agent.ts'),{kind:'diff',file:'src/agent.ts'},code(mcpDiscoveryProject,'src/main.ts'),{kind:'diff',file:'src/main.ts'},
      {kind:'task',text:'在 mcp-service.ts 给 queryTool.description 后追加一句自己的查询说明，再运行。核对 tools/list 响应和实际模型请求都带这句话。金额计算还走原函数；本课没有把业务结果藏进工具描述。'},
      {kind:'observe',text:'请求 id 是协议消息关联；模型 function_call 的 call_id 是问答回执关联。它们属于不同一层，不能互相替代。检查会分别读取实际协议、模型请求与业务事实。'}, {kind:'check'},
    ]},
  {...common,id:'register-mcp-query',title:'把自己的查询注册到课程服务',order:820,check:'mcp-query',starter:mcpDiscoveryProject,reference:mcpQueryProject,
    prerequisites:['完成「发现允许的工具，再交给模型」，能把发现结果传入原问答循环'],legacyTopics:['2.1','2.4','2.5','2.12','6.6','6.7','6.8','6.10','10.5'],blocks:[
      {kind:'observe',text:'运行起点时，tools/list 已经存在，但没有 tools/call。运行参考版本后，查询会经过 MCP。展开 tools/call 的 arguments 和返回的 structuredContent，核对金额仍为 180000 分、范围仍是 2026-10 华东、来源仍是 s5/s6。'},
      code(mcpQueryProject,'src/mcp-service.ts'),
      {kind:'text',text:'createMcpTools 注册的是你已有的 querySales。名称、描述、参数 Schema 和事实校验都从实际 tools 导出读取；execute 只传入当前数据和经过校验的原参数。宿主 SDK Server 提供协议外壳，在隔离 QuickJS 中加载此注册模块，描述阶段不执行查询，调用阶段才运行 execute。下载后源码也不会被 native import 到带宿主权限的 Node。'},
      {kind:'task',text:'在 registerSales 的 query_sales handler 使用可选 queryExecutor；存在时 await 它，再经过原 queryFactSchema，继续写入已有事实 Map。不存在时照常 querySales。其它工具与 dispatch 的 call_id 配对保持原逻辑。参考工具模块展示这一接点；不要为 MCP 复制筛选、汇总或来源计算。'},
      code(mcpQueryProject,'src/tools.ts'),{kind:'diff',file:'src/tools.ts'},
      {kind:'task',text:'在自己的 main 引入 queryMcp 与 queryTransport。MCP 分支先初始化、发现，再用 args => queryMcp(adapters, args) 注册查询；把原 salesTools 中的 query_sales 替换成发现描述，其它工具保留。继续调用同一个 runAgent，并在 finally 关闭连接。保留你已有的输入守卫、prompt 和会话上下文参数。'},
      code(mcpQueryProject,'src/main.ts'),{kind:'diff',file:'src/main.ts'},
      {kind:'observe',text:'把 mcp-mode.ts 改为 local，重跑相同输入，应得到相同事实且没有 MCP 消息；改回 mcp 再运行本课检查。模式只改变查询适配，runAgent 的决策、次数限制和反馈循环不需要两份实现。'},
      {kind:'text',text:'工具执行失败会以 isError 返回；它与 JSON-RPC error 不同。前者表示请求到达了工具但查询失败，JSON-RPC error 是协议层返回的错误；连接中断可能收不到响应，下一组 MCP 课程会分别处理。当前 dispatch 把查询不可用反馈给模型，保留已经取得的其它事实；错误不能伪装成 empty 或零金额。'}, {kind:'check'},
    ]},
  {...common,id:'validate-mcp-results',title:'核对工具文本与结构化事实',order:830,check:'mcp-result',starter:mcpQueryProject,reference:mcpValidatedProject,
    prerequisites:['完成「把自己的查询注册到课程服务」，能跟踪一次真实工具调用与反馈'],legacyTopics:['2.12','6.7','6.8','6.10','6.11'],blocks:[
      {kind:'observe',text:'先用正常场景运行，再选择“只返回 JSON 文本”。起点要求 structuredContent，会拒绝文本结果；参考版本能把文本解码成同一事实。再选择“文本与结构化单位矛盾”，参考必须拒绝，不把其中一份随意当作可信结果。'},
      code(mcpValidatedProject,'src/mcp-result.ts'),{kind:'diff',file:'src/mcp-result.ts'},
      {kind:'task',text:'在已有 parseMcpResult 中先检查 isError。正常结果需要一段 JSON 文本，JSON.parse 后交给同一个 queryFactSchema。缺少 structuredContent 时返回校验后的文本事实；两者都有时分别校验，再比较规范化对象。金额、单位、筛选条件或来源有任何矛盾都返回 invalid_result。'},
      {kind:'text',text:'文本内容本身不等于可靠事实。坏 JSON、字符串金额、错误单位、缺少来源都不能进入模型上下文。工具执行失败保持 data_unavailable；响应结构或事实格式不对保持 invalid_result。MCP 结果校验发生在原 dispatch 生成成功回执之前。'},
      {kind:'task',text:'在 dispatch 的 catch 中只为明确的 invalid_result 错误保留该分类，其它读取或连接失败仍是 data_unavailable。参考 tools 模块已提供这个小分支。不要删掉原来的参数验证、事实校验或按 call_id 反馈。'},code(mcpValidatedProject,'src/tools.ts'),
      {kind:'text',text:'这些下拉场景只在模拟模型模式中启用：它们修改 SDK 服务的返回表示，用来验证你的解码路径；查询金额仍来自同一函数。正常场景才是实际课程服务的返回契约。规则通过不证明任意外部服务的数据真实。'}, {kind:'check'},
    ]},
  {...common,id:'mcp-query-challenge',title:'修复参数转发，再下载运行服务',order:840,check:'mcp-challenge',starter:mcpChallengeStarter,reference:mcpValidatedProject,
    prerequisites:['完成「核对工具文本与结构化事实」，能分清协议错误、工具失败和非法结果'],legacyTopics:['6.6','6.7','6.11','10.1','10.6'],blocks:[
      {kind:'observe',text:'挑战起点仍能运行，但服务注册转发时丢了地区。先查华东，再展开 tools/call 与返回的 filters：请求带华东，返回却是整月。连接成功、JSON 合法和数字看似合理，都不能证明完成了同一查询。'},
      {kind:'task',text:'定位 mcp-service.ts 的 execute，保留完整 querySchema.parse(args) 后传入同一 querySales，不能仅重组 month。保留你自定义的描述、数据和查询实现。分别用不同地区、空集和零金额通过检查，再比较 local 与 mcp 模式的同一组事实。'},code(mcpValidatedProject,'src/mcp-service.ts'),{kind:'diff',file:'src/mcp-service.ts'},
      {kind:'task',text:'保持 mcp 模式，下载当前工程。在解压目录执行 pnpm install，再执行 pnpm start；打开地址输入同一个问题。运行结果应标为“实际 MCP stdio 服务”，并能在协议消息中看到 initialize、tools/list、tools/call。修改 project/src/ 中的查询或数据后重跑，核对结果确实随当前源码变化。'},
      {kind:'text',text:'下载包提供固定的 mcp-server.mjs 与 SDK 客户端脚手架；可读源码在 scaffold/mcp/，启动与关闭方法写在 README。服务仅对本机这次运行开放课程查询，命令和路径由宿主固定。SDK stdio 继承自己的安全默认环境（包括 HOME/PATH），不会继承模型 Key；查询进程使用 env:{} 启动，平台仍可能补入系统变量。学习者 QuickJS 看不到这些宿主环境。'},
      {kind:'observe',text:'本地运行结束会关闭 SDK 连接并清理源码快照；停止和超时也会终止实际查询进程。终端 Ctrl+C 关闭本地网页服务。网页协议模拟通过、下载服务运行通过、真实模型回答正确是三项不同证据；本课主线只要求前两项。'}, {kind:'check'},
    ]},
];
