import type {GuideBlock,ProjectLesson} from './guide';
import type {ProjectSource} from '../execution/types';
import {queryCacheProvided,queryCacheProject,queryTtlProject,queryVersionProject,queryPoolStarter,queryPoolProject,querySingleflightProject,queryCancelProject,queryCacheChallenge} from './query-cache-projects';
const code=(project:ProjectSource,file:string,from?:string,to?:string):GuideBlock=>{
 const lines=project.files[file].trimEnd().split('\n');const start=from?lines.findIndex(line=>line.includes(from)):0;
 const end=to?lines.findIndex((line,index)=>index>=start&&line.includes(to)):lines.length-1;
 if(start<0||end<start)throw new Error('Invalid cache lesson reference: '+file+'/'+from);
 return {kind:'code',version:'reference',file,startLine:start+1,endLine:end+1};
};
const sample={answer:'已根据查询事实组织说明，金额单位为分。',facts:[{status:'found',amountCents:180000,rowIds:['s5','s6'],filters:{month:'2026-10',region:'华东'},dataset:'course-sales-v1',unit:'分'}],errors:[]};
const common={stage:'S8',version:'2',checksVersion:'3',mcp:true,mcpHttp:true,streaming:true,status:'published' as const,queryCache:true,input:'2026-10 华东销售额',sampleOutput:sample,sampleResult:sample};
const repeat='实验 {"queries":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"}]}';
export const queryCacheLessons:ProjectLesson[]=[
 {...common,id:'cache-read-queries',title:'复用已经完成的只读查询',order:1300,check:'cache-key',starter:queryCacheProvided,reference:queryCacheProject,prerequisites:['完成「重建环境后不重开失败链」，能保留任务账本并找到 withQueries 的实际查询接线'],legacyTopics:['14.8'],blocks:[
  {kind:'observe',text:'先在自己的重试工程运行普通销售查询，核对华东180000分与s5/s6，并确认已有 MCP 查询事件。再运行参考并把输入换成下方观察脚本：两个请求都得到事实，但“实际读取”只有一次，另一次明确显示复用。读取前的短延迟是教学观察设施，等待真实发生；未命中后仍调用当前选择的 MCP 课程服务。本地模式也使用同一个缓存入口，两者都没有连接生产数据库；观察本地模式后，恢复MCP模式再运行本课检查。'},
  {kind:'text',text:repeat},
  {kind:'text',text:'缓存只保存已成功完成的只读查询。本课缓存活在一次run里，下一次运行会新建；不能用重开工程后缓存为空证明失效。观察脚本带“实验 ”前缀，直接调用同一个query_sales派发函数，不请求模型；普通销售问题仍经过原Agent循环。'},
  {kind:'task',text:'在自己的工程补入本课缺少的文件。query-read.ts和cache-lab.ts是已提供的读取接线与观察设施；query-cache.ts起点直接读取。本课在它里面实现completed Map和完整键，命中时复用成功凭据，未命中才执行query_sales_read。模型继续看到原query_sales描述，内部query_sales_read只用来记录实际读取。query-read会核对本次冻结输入；观察脚本改了数据对象，也不能替换宿主已经捕获的MCP数据。'},
  code(queryCacheProject,'src/query-cache.ts','const completed','return receipt.value;'),
  {kind:'text',text:'键包含月份、地区、渠道、数据集、数据版本及授权身份/版本/范围。省略地区或渠道有自己的含义，不能把它们改成固定值。先校验参数和授权，再查缓存；撤销授权后，即使旧结果还在也不能返回。当前默认来源与授权已提供，后两课再改变它们。'},
  {kind:'task',text:'已有文件不会被“补入”覆盖：在contracts.ts保留原ResourceAdapter，增加toolReceipt、reuseToolResult，并为registerTool回调补上callId/operationId和已提供的AnalysisContext；在tools.ts为已有的异步queryExecutor补上callId参数，把注册回调中的原callId传下去；保留querySchema、queryFactSchema和本轮事实Map。mcp-errors.ts的错误白名单增加query_permission、cache_version_conflict、cache_source_changed和query_cancelled，保留原协议错误；各自的触发条件在后续几课展开。'},
  code(queryCacheProject,'src/contracts.ts','toolReceipt(','reuseToolResult('),code(queryCacheProject,'src/contracts.ts','registerTool<','registerTool<'),code(queryCacheProject,'src/tools.ts','export function registerSales','  });'),code(queryCacheProject,'src/tools.ts','} catch (error)','} catch (error)'),{kind:'diff',file:'src/tools.ts'},
  {kind:'task',text:'在queries.ts的withQueries里建立一次来源与缓存，并注册底层读取：local分支使用冻结的本地数据，MCP分支把queryMcp交给registerQueryRead。registerSales改接缓存函数；回调增加cache观察上下文，原调用者仍可只接active/tools。main只补“实验 ”入口，调用同一withQueries和runCacheLab。保留普通字符串、任务、报告、偏好命令及个人守卫，conversation和分析修复也继续沿用原路径。'},
  code(queryCacheProject,'src/queries.ts'),{kind:'diff',file:'src/queries.ts'},{kind:'diff',file:'src/main.ts'},{kind:'diff',file:'src/mcp-errors.ts'},
  {kind:'text',text:'toolReceipt返回实际成功操作的标识和值；reuseToolResult只能引用本次已完成的成功操作，并记录新callId与来源operationId。宿主不替你选择缓存键或有效期。伪造标识和失败操作无法复用；打印“命中”也不能增加可信复用次数。'},
  {kind:'observe',text:'运行重复查询，再把第二项改成华南或线上渠道。读取次数应增加，条件和来源随请求改变；普通问答仍保留模型请求、工具回执与最终事实。'}, {kind:'check'},
 ]},
 {...common,id:'expire-read-cache',title:'让缓存按完成时间过期',order:1310,check:'cache-ttl',starter:queryCacheProject,reference:queryTtlProject,prerequisites:['完成「复用已经完成的只读查询」，能区分实际读取与复用'],legacyTopics:['14.8'],blocks:[
  {kind:'observe',text:'输入下面的实验：同一缓存先命中，再等待1200ms后查询。起点没有有效期，会继续复用。参考把有效期设为1000ms，第三次会重新读取；这两个时间用于容纳实际MCP读取并观察过期，不是生产缓存建议。'},
  {kind:'text',text:'实验 {"steps":[{"query":{"month":"2026-10","region":"华东"}},{"query":{"month":"2026-10","region":"华东"}},{"waitMs":1200},{"query":{"month":"2026-10","region":"华东"}}]}'},
  {kind:'task',text:'给成功条目加expires，按读取完成后的Date.now()加1000ms保存。查到条目时先判断是否仍有效；到期就删掉，再执行读取。失败不能写入completed。'},
  code(queryTtlProject,'src/query-cache.ts','const completed','return receipt.value;'),{kind:'diff',file:'src/query-cache.ts'},
  {kind:'text',text:'wait由可信适配器执行真实等待，沿用本次总截止时间和停止信号。等待使用完整请求时长，超出剩余总预算则失败。有效期判断属于你的代码；浏览器和本地包都使用同一实现。'},
  {kind:'observe',text:'核对先命中的复用事件，以及到期后新出现的底层读取。查看每次等待的请求时长与实测时长；并发等待可能重叠，不能把它们相加当作整次运行耗时。'}, {kind:'check'},
 ]},
 {...common,id:'bind-cache-data-version',title:'把缓存绑定到数据与授权版本',order:1320,check:'cache-version',starter:queryTtlProject,reference:queryVersionProject,prerequisites:['完成「让缓存按完成时间过期」，能在同一run中观察命中与重新读取'],legacyTopics:['14.8'],blocks:[
  {kind:'observe',text:'先连续查询两次，再在同一实验中用source步骤改变数据版本或授权身份，第三次必须实际读取。本次数据仍是运行开始时捕获的同一份记录；source中的版本和授权用于观察缓存键，不是生产账户或权限服务。'},
  {kind:'text',text:'实验 {"steps":[{"query":{"month":"2026-10","region":"华东"}},{"query":{"month":"2026-10","region":"华东"}},{"source":{"version":"2"}},{"query":{"month":"2026-10","region":"华东"}},{"source":{"scope":{"regions":["华南"]}}},{"query":{"month":"2026-10","region":"华东"}}]}'},
  {kind:'task',text:'同一数据集与版本应指向同一批记录。在query-cache.ts建立versions Map，用规范化后的dataset与rows绑定版本；同版本出现不同记录时抛cache_version_conflict。检查在命中和排队前完成。不要把读取故障开关当成数据内容版本。'},
  code(queryVersionProject,'src/query-cache.ts','function canonical','export function createQueryCache'),code(queryVersionProject,'src/query-cache.ts','const versionKey','versions.set('),{kind:'diff',file:'src/query-cache.ts'},
  {kind:'text',text:'版本由数据提供方更新，缓存不能替它猜。观察脚本可提出source.data变化，但不能更新宿主冻结快照：同版本改记录先报cache_version_conflict，换版本后底层读取仍报cache_source_changed。真正更换金额时，先在自己的sales-data.ts修改记录，再开始新运行并核对实际MCP回执；通过API显式提供data时，同样要发送新请求。授权身份、授权版本或允许范围变化也影响键，撤权会在查缓存前拒绝。'},
  {kind:'observe',text:'展开返回对象：observations保留每次观察的版本、授权和原回执；facts只列当前来源与授权下的事实。撤权或改数据未升版本时，不得拿旧金额作为当前结论。'}, {kind:'check'},
 ]},
 {...common,id:'bound-query-concurrency',title:'给独立查询设置并发上限',order:1330,check:'cache-pool',starter:queryPoolStarter,reference:queryPoolProject,prerequisites:['完成「把缓存绑定到数据与授权版本」，能识别哪些查询彼此独立'],legacyTopics:['14.2'],blocks:[
  {kind:'observe',text:'输入下面四个查询。起点会同时直接读取；参考最多两项在途，其余进入队列。等待是实际定时器，底层继续执行当前选择的MCP查询；最大并发由工具开始与结束事件配对得到。'},
  {kind:'text',text:'实验 {"parallel":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华南"},{"month":"2026-10"},{"month":"2026-09"}]}'},
  {kind:'task',text:'补入query-pool.ts起点，实现队列和active计数。只有active小于上限才取下一项；工作成功或失败都在finally释放名额并继续派发。在缓存未命中分支通过pool.run启动读取，命中条目不占读取名额。'},
  code(queryPoolProject,'src/query-pool.ts'),code(queryPoolProject,'src/query-cache.ts','const pool','const completed'),code(queryPoolProject,'src/query-cache.ts','const receipt = await pool.run','return receipt.value;'),{kind:'diff',file:'src/query-cache.ts'},
  {kind:'task',text:'原Agent逐项await，接上队列后仍不会自动并发。按下方改agent.ts：仅当本批全部是独立query_sales时先预留次数，再Promise.all执行，并按原顺序写回完整回执。包含比较等依赖操作的批次继续原串行路径；保留上下文、完整输出和有限循环检查。任务仍使用此前已提供的串行保存队列；两个回执同时返回时也逐次取得最新revision，不会相互覆盖或误报来源失败。'},
  code(queryPoolProject,'src/agent.ts','const batch: Receipt[]','      history.push({ type:'),{kind:'diff',file:'src/agent.ts'},
  {kind:'observe',text:'用普通问题查询华东和华南，确认仍经过模型，读取可以重叠且最大在途不超过2。再让华南读取失败，华东事实保留，队列中的后续工作仍能得到名额。每次模型工具请求照常消耗调用预算，缓存不会让尝试次数无限增长。'}, {kind:'check'},
 ]},
 {...common,id:'share-inflight-queries',title:'合并同一个键的在途查询',order:1340,check:'cache-singleflight',starter:queryPoolProject,reference:querySingleflightProject,prerequisites:['完成「给独立查询设置并发上限」，能区分排队与正在执行'],legacyTopics:['14.2'],blocks:[
  {kind:'observe',text:'把三个相同查询放进parallel。起点查缓存时都没有完成值，于是重复读取三次。参考只有一次实际读取，其余调用等同一Promise，再分别记录复用；三个callId仍然各自获得回执。'},
  {kind:'text',text:'实验 {"parallel":[{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"},{"month":"2026-10","region":"华东"}]}'},
  {kind:'task',text:'增加按完整键索引的pending Map。把准备排队的Promise先放进去，再await；遇到同键请求时等待它，成功后以自己的callId复用结果。完成值与在途Promise分开保存，无论成功或失败，都在finally删除pending项。'},
  code(querySingleflightProject,'src/query-cache.ts','const running','} finally { pending.delete'),{kind:'diff',file:'src/query-cache.ts'},
  {kind:'text',text:'这叫single-flight：同键请求共享一次正在进行的工作。它不合并不同范围、版本或授权，也不合并报告交付等写操作。共享失败仍给每个调用一个失败回执，失败Promise必须移除，后续请求才能真正重试。'},
  {kind:'observe',text:'核对实际读取1次、复用2次及三个不同callId。再用普通销售问题，选择“同条件的三个查询”场景：模拟模型提出三个独立callId，实际查询与复用仍由当前工程完成。检查还会让三个同键请求共同失败，再以相同冻结输入请求一次：它仍失败，但必须出现新的实际读取，证明失败Promise已经移除。恢复来源后开始新运行，才能获得新的成功事实。'}, {kind:'check'},
 ]},
 {...common,id:'cancel-queued-queries',title:'取消等待中的查询并保留成果',order:1350,check:'cache-cancel',starter:querySingleflightProject,reference:queryCancelProject,prerequisites:['完成「合并同一个键的在途查询」，能清理成功与失败的Promise'],legacyTopics:['14.2'],blocks:[
  {kind:'observe',text:'运行下面的完整计划：同一个run先完成华东线上查询，再启动其它查询。cancelAfterMs让观察脚本在真实等待20ms后请求取消排队项。参考只拒绝尚未开始的工作，正在读取的两项可以完成；点击页面“停止运行”则结束整次任务，包括在途等待。'},
  {kind:'text',text:'实验 {"steps":[{"query":{"month":"2026-10","region":"华东","channel":"online"}},{"parallel":[{"month":"2026-10","region":"华南"},{"month":"2026-09"},{"month":"2026-10"},{"month":"2026-09","region":"华东"}],"cancelAfterMs":20},{"query":{"month":"2026-10","region":"华东","channel":"online"}}]}'},
  {kind:'task',text:'队列项保存start与reject。cancelQueued先移除全部排队项，再逐项用query_cancelled拒绝Promise；不要只清空数组，让调用者永远等待。活动任务继续通过原finally释放名额，completed缓存保持原样。'},
  code(queryCancelProject,'src/query-pool.ts'),{kind:'diff',file:'src/query-pool.ts'},
  {kind:'task',text:'从缓存函数暴露cancelQueued，在queries.ts的观察上下文接入它；mcp-errors.ts继续保留query_cancelled错误代码。观察脚本已经提供调用动作，不负责你的队列规则。单飞表仍通过finally清理，取消过的键随后可以重新排队。'},
  code(queryCancelProject,'src/query-cache.ts','return Object.assign','return Object.assign'),{kind:'diff',file:'src/queries.ts'},{kind:'diff',file:'src/mcp-errors.ts'},
  {kind:'observe',text:'先预热的查询在取消其它排队项后仍能命中；完成事实保留，取消项没有底层读取事件。再在实际运行中点击停止，等待片刻确认没有新读取或最终回答，之后正常运行可恢复。'},
  {kind:'text',text:'“取消排队”与“停止整个任务”范围不同。前者由你的队列处理，活动读取仍可完成；后者由可信总信号和执行边界结束。本课没有跨run保存缓存，停止后留下的是事实与执行证据，不是可恢复的Promise。'}, {kind:'check'},
 ]},
 {...common,id:'query-cache-challenge',title:'修复跨渠道复用并验证取消',order:1360,check:'cache-challenge',starter:queryCacheChallenge,reference:queryCancelProject,prerequisites:['完成「取消等待中的查询并保留成果」，能用实际事件核对缓存和队列'],legacyTopics:['14.8','14.2'],blocks:[
  {kind:'observe',text:'挑战起点能回答普通问题，也能减少重复读取，但缓存键漏了一项。先查同月同地区的线上，再查线下；查看请求、返回filters和来源，找出错误复用。不要只看总调用数下降。'},
  {kind:'task',text:'恢复完整查询键，保留授权检查、版本绑定、TTL、并发限制和失败清理。换一批记录验证线上/线下、数据版本、撤权、空集与零金额；然后复验同键并发及排队取消。'},
  code(queryCancelProject,'src/query-cache.ts','const key =','const key ='),{kind:'diff',file:'src/query-cache.ts'},
  {kind:'task',text:'下载当前个人工程，独立安装启动，在相同数据和观察计划下核对实际读取数、复用来源、最大在途和返回事实。停止后确认没有迟到结果，再重跑。修改导入的查询函数应改变行为，不能依靠导出包内固定答案。'},
  {kind:'text',text:'网页与本地包共享你的缓存和队列代码，也共享可信等待及操作凭据边界。这里只验证课程数据上的只读查询，未验证生产数据库或分布式缓存；MCP沿用前面已接通的课程服务，不要求先配置真实模型Key。'}, {kind:'check'},
 ]},
];
