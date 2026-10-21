import { salesData } from './sales-data';
import { aggregateHandlerCode, boundedRegionLoop, modelRoundCode, call, changedEast, changedRows, codeSections, east, empty, input, invalid, lesson, modelEvidence, noTool, provenanceQuality, queryChecks, queryDefinitionCode, queryHandlerCode, querySchema, regionDefinitionCode, schemaCode, september, simulation, south, toolEvents, validationCode } from './chapter-two-support';

const ref1 = `${queryDefinitionCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
const response = await course.model({input:"查询2026年10月华东销售记录",tools:[definition]});
// 这里读取调用请求；参数检查完成之前还没有执行工具。
const request = response.output.find(item => item.type === "function_call");
if (!request?.name || !request.arguments || !request.call_id) throw new Error("缺少工具请求");
if (request.name !== definition.name) return {ok:false,code:"unknown_tool"};
return await course.tool(request.name, JSON.parse(request.arguments), request.call_id);`;
const lesson1 = lesson(1,'确定工具职责、名称与描述',"给只读查询工具起名、写描述，并让程序用这个名称找到实际函数。",codeSections(
  {title:'让一个名称对应一件事',paragraphs:['业务助理的第一项工具能力是读取销售记录。query_sales 的职责是按条件查询课程数据，不修改订单、不批准退款，也不替用户得出增长结论。工具越笼统，调用者越难预测执行后的影响。',"**工具描述给模型看，函数实现由程序执行。**模型返回 name 和 arguments，只是提出调用请求；你的代码还要找到对应函数并运行。修改描述本身不会改变函数权限。"]},
  {title:"把工具名称对应到函数",paragraphs:["筛选函数、参数格式和执行前校验都已给出，本节只修改 definition 中的名称和描述。先把工具理解为一个有名字的函数：**course.registerTool 将 query_sales 这个名称对应到 querySales。**2.3、2.4 会拆开参数说明与校验，2.5 再处理多个工具的注册与分发。","course.tool 会执行你注册的函数，执行器会记录调用开始和结果。直接调用 querySales(args) 也能算出结果，但不会留下工具调用轨迹，因此不能代替本节要求的完整工具调用。"],code:'course.registerTool("query_sales", querySales);\nconst response = await course.model({input:"查询10月华东",tools:[definition]});'},
  {title:'动手：修复名称不一致',paragraphs:['起点把公开名称写成 do_anything，而注册函数叫 query_sales。先运行，定位 unknown_tool；再统一名称并把描述写清楚：月份格式、可选地区、金额单位和只读边界。','完成条件是实际模型请求包含 query_sales，随后该名称执行并返回 s5、s6。验收还替换数据并请求未知工具，检查是否拒绝越界名称。描述清晰度按下方清单人工判断，不要求与参考逐字一致。']},
  {title:"区分代码检查与模型理解",paragraphs:["默认模拟响应总是请求 query_sales，只能用来检查工具定义是否传入、名称是否对应、函数是否执行。要知道真实模型能否理解描述，可以试着问“给华东订单退款”，观察它是否说明这个工具只能查询。","10 月华东两条记录共 180000 分。这是原始记录金额，不是退款能力或趋势分析。展开模型请求核对 tools，展开工具结果核对记录。"]}
),{reference:ref1,starter:ref1.replace('"name": "query_sales"','"name": "do_anything"'),failureCode:ref1.replace('tools:[definition]','tools:[]'),hints:['模型看到的名称和注册表中的名称必须相同。','把 definition.name 改为 query_sales；请求的 tools 保留该定义。描述要说明只读范围与单位。'],simulation:simulation([call('describe-query','query_sales',{month:'2026-10',region:'华东'})]),checks:[
  {...queryChecks()[0],events:[...toolEvents('query_sales',east),{kind:'model-request',inputTools:[{type:'function',name:'query_sales'}]}]},
  {...queryChecks()[1],events:[...toolEvents('query_sales',changedEast),{kind:'model-request',inputTools:[{name:'query_sales'}]}]},
  {id:'unknown',label:'未知工具不执行任何查询函数',simulation:simulation([call('unknown','refund_order',{})]),expected:{ok:false,code:'unknown_tool'},events:noTool},
],sampleOutput:'query_sales → s5、s6，totalCents: 180000',modelQuality:{criteria:['描述是否说明只读查询和不支持的修改行为？','month、region 的含义及金额单位是否明确？','真实模型是否只从公开的工具中选择，并对退款请求说明能力边界？'],examples:[{answer:'query_sales 按月份和可选地区只读查询课程销售记录，金额单位为分，不支持订单修改或退款。',assessment:'满足：职责和边界可预测。模拟响应不证明真实模型能正确选择。'},{answer:'do_anything 可以完成任何业务操作。',assessment:'未满足：名称和描述无法表达权限，且承诺超出函数实际能力。'}]}});

const ref2 = `// 先约定输入与返回结构，本课关注空结果是否仍有完整字段。
type QueryInput = {month:string;region?:string};
type QueryResult = {ok:true;rows:Sale[];totalCents:number} | {ok:false;code:"invalid_arguments"};
function querySales(args: QueryInput): QueryResult {
  // 筛选结果决定金额和来源，检查这些计算是否使用了同一批行。
  const rows = course.data.rows.filter(row => row.month === args.month && (args.region === undefined || row.region === args.region));
  return {ok:true,rows,totalCents:rows.reduce((sum,row) => sum + row.amountCents,0)};
}
course.registerTool("query_sales", querySales);
const args = course.data.args as QueryInput;
if (!args || typeof args.month !== "string" || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) return {ok:false,code:"invalid_arguments"};
return await course.tool("query_sales", args, "contract");`;
const lesson2 = lesson(2,'定义输入与输出契约',"约定输入字段，并用带类型标记的返回值区分查到记录、没有匹配记录和请求无效。",codeSections(
 {title:'调用者需要稳定的结果形状',paragraphs:["查询函数需要约定输入和返回值。**输入规定调用者要提供什么，输出规定调用后能得到什么。**QueryInput 要求 month 必填，region 可以省略；QueryResult 用 ok 区分成功数据和错误。","成功分支始终包含 rows 和 totalCents。rows 为空且 totalCents 为 0 表示这个查询没有匹配记录；undefined 无法告诉调用者是没数据、忘记返回，还是执行失败。"]},
 {title:'类型描述与运行时防线',paragraphs:["**TypeScript 在编辑时检查代码，外部 JSON 还要在运行时检查。**起点已经提供 month 的检查，保留它即可。本节只修空结果的返回结构；2.4 再用 Zod 检查更多参数。","金额使用整数分，rows 保留原始记录。返回值中的 0 是实际空集求和的结果，不能在任何异常发生时都返回 0。"],code:'type QueryResult =\n  | {ok:true; rows:Sale[]; totalCents:number}\n  | {ok:false; code:"invalid_arguments"};'},
 {title:'动手：补齐空集分支',paragraphs:["起点遇到空数组就返回 undefined。删掉这个分支，让没有匹配记录的情况也返回统一的成功结果。先查 10 月华东，再换成 12 月华东，对照两次返回。","验收要求正常两条记录 180000 分、变更数据 900 分、空集 0 分，以及数字 month 在执行前返回 invalid_arguments。每个成功场景都要存在实际 query_sales 调用。"]},
 {title:'看懂返回值而不是猜日志',paragraphs:["网页显示运行完成，说明代码已经返回结果。“检查练习”还会换一份输入，确认返回字段符合约定。只打印“没有数据”不够，代码需要返回带 ok 的对象。",'后续模型回传会 JSON.stringify 这个结果。保持成功和失败的字段不同，模型才能知道“没查到”和“没查成”。']}
),{reference:ref2,starter:ref2.replace('return {ok:true,rows,totalCents:', 'if (!rows.length) return undefined as unknown as QueryResult;\n  return {ok:true,rows,totalCents:'),failureCode:ref2.replace('return {ok:true,rows,totalCents:', 'if (!rows.length) return undefined as unknown as QueryResult;\n  return {ok:true,rows,totalCents:'),hints:["空数组依然是成功查询，rows 应存在。","求和代码已经提供。删掉空数组时返回 undefined 的分支，让它也返回 ok、rows 和 totalCents。"],checks:[...queryChecks(),{id:'invalid',label:"数字 month 在执行前被拒绝",data:input({month:202610}),expected:{ok:false,code:'invalid_arguments'},events:noTool}],sampleOutput:'正常：{ok:true,rows:[s5,s6],totalCents:180000}\n空集：{ok:true,rows:[],totalCents:0}'});

const ref3 = `${queryDefinitionCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
const response = await course.model({input:"按提供的条件查询销售记录",tools:[definition]});
// 这里读取调用请求；参数检查完成之前还没有执行工具。
const request = response.output.find(item => item.type === "function_call");
if (!request?.arguments) throw new Error("缺少工具参数");
// 这里是执行前防线；JSON Schema 本身不会执行函数或替代校验。
const args = JSON.parse(request.arguments);
if (!args || typeof args !== "object" || Array.isArray(args) || typeof args.month !== "string" || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(args.month) || (args.region !== undefined && !["华东","华南","华北"].includes(args.region)) || Object.keys(args).some(key => !["month","region"].includes(key))) return {ok:false,code:"invalid_arguments"};
return await course.tool("query_sales", args, request.call_id);`;
const schemaEvents = {kind:'model-request' as const,inputTools:[{type:'function',name:'query_sales',parameters:querySchema}]};
const lesson3 = lesson(3,'用 JSON Schema 描述模型可填写的参数',"向模型说明哪些参数必填、有哪些可选值，再在执行工具前检查它给出的参数。",codeSections(
 {title:'Schema 是参数说明书',paragraphs:["parameters 描述一个 object。**properties 只列字段类型，required 才决定哪些字段不能缺省**；region 的 enum 限定支持的地区；additionalProperties:false 拒绝没有声明的字段。","本课允许省略 region，因此工具定义使用 strict:false。供应商的严格模式可能要求所有字段都必填，再用 null 表示未提供。使用那种模式时，需要调整 Schema，不能直接照搬本课定义。"]},
 {title:'不要把描述当成执行保障',paragraphs:["练习会让模拟模型返回缺少 month 或多出 executable 的参数，检查程序能否拦住它们。模型声明遵守 Schema 仍不够，**程序要先解析 JSON，再检查字段，最后调用工具。**","本节已经提供运行时检查代码，你主要修改 JSON Schema；下一节再用 Zod 完成校验。Schema 和校验代码必须采用同一套规则，否则模型按描述填出的参数，程序却可能不接受。"],code:'parameters: {\n  type:"object", properties:{month:{type:"string"},region:{enum:["华东","华南","华北"]}},\n  required:["month"], additionalProperties:false\n}'},
 {title:'动手：补上真正的必填约束',paragraphs:['起点有 properties，却把 required 留为空。补成 month 必填，保留 region 可选、枚举及禁止额外字段。运行后展开第一次模型请求，直接观察实际发出的 parameters。',"检查会给出正常、缺月份、未知地区及额外字段四种响应。除正常查询外，都应在产生工具调用之前返回 invalid_arguments。required 与 enum 成员换序不影响检查。"]},
 {title:'完成条件与观察范围',paragraphs:["检查器会查看实际发给模型的请求，所以 Schema 必须放进请求中，只在最终返回里附上它无法通过检查。工具描述可以换一种说法，但 Schema 的关键限制要保留。","模拟检查通过，说明程序已传入 Schema 并拦住给定的错误参数。真实模型仍可能返回无效 JSON，所以选做真实调用时也要保留运行时检查。"]}
),{reference:ref3,starter:ref3.replace('"required": [\n      "month"\n    ]','"required": []'),failureCode:ref3.replace('"required": [\n      "month"\n    ]','"required": []'),hints:["properties 不会让 month 自动成为必填字段。","在 parameters.required 中加入 month；region 仍只列在 properties 里。"],simulation:simulation([call('schema','query_sales',{month:'2026-10',region:'华东'})]),checks:[{...queryChecks()[0],events:[...toolEvents('query_sales',east),schemaEvents]},...[
  ['missing','缺失month',{}],['region','未知地区',{month:'2026-10',region:'全国'}],['extra','额外可执行字段',{month:'2026-10',executable:'delete'}],
].map(([id,label,args])=>({id:String(id),label:`${label}在执行前被拒绝`,simulation:simulation([call(String(id),'query_sales',args)]),expected:{ok:false,code:'invalid_arguments'},events:[...noTool,schemaEvents]}))],sampleOutput:'正常参数执行query_sales；缺月份、未知地区、额外字段均返回invalid_arguments。',modelQuality:{criteria:['实际请求是否描述了必填月份和有限地区？','真实模型是否生成合法参数；失败时程序是否仍能安全拒绝？'],examples:[{answer:'{"month":"2026-10","region":"华东"}',assessment:"符合本课 Schema，可以继续运行时校验。"},{answer:'{"region":"全国","executable":"refund"}',assessment:"缺少 month、地区不支持且多出字段，不能执行。模拟检查不保证真实模型遵循率。"}]}});

const ref4 = `${schemaCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
${validationCode}
return await course.tool("query_sales", parsed.data, "validated");`;
const lesson4 = lesson(4,'用 Zod 校验工具参数',"用 Zod 检查运行时收到的参数，拒绝非法输入，并指出哪个字段有问题。",codeSections(
 {title:'外部数据首先是 unknown',paragraphs:["**JSON.parse 能解析不代表数据符合业务契约。**字符串\"2026-13\"是合法 JSON 字符串，却不是合法月份；把它断言成 QueryInput 不会改变这个事实。","Zod 用一份规则检查运行时的值，例如字符串、月份格式和地区枚举。网页已通过 course.z 提供 v3 兼容 API，无需安装包。下面的 Query 已经组合好这些规则，你只需修正月份范围。"]},
 {title:'分清 safeParse 的两个分支',paragraphs:["Query 规定 month 的年月格式、region 的可选值，并用 strict 限制多余字段。safeParse 成功后读取 parsed.data；失败后查看 error.issues 中的 path，就能告诉用户哪个字段需要修改。","path 为空时，问题出在整个对象或多余字段上，本课用 $ 表示这个位置。**必须先校验，再调用 course.tool**；校验失败就返回，不进入查询函数。"],code:'const parsed = Query.safeParse(course.data.args);\nif (!parsed.success) return {ok:false,code:"invalid_arguments",fields:parsed.error.issues.map(issue => issue.path.join(".") || "$")};'},
 {title:"动手：拦住 13 月",paragraphs:["起点正则只检查两位数字，所以 13 月也能通过。将月份限制为 01～12，保持年份四位与连字符形式。不要把数字强制转换成字符串来掩盖无效输入。","依次检查正常数据、替换数据、没有匹配记录、13 月、数字 month、未知地区和多余字段。非法输入应该在调用工具前被拒绝，轨迹中不能出现 tool-call；执行函数后再提示“校验失败”已经太晚。"]},
 {title:'校验范围要说清楚',paragraphs:['本课按月份查询，不涉及日历日期，因此不校验某月有多少天。地区只接受课程声明的三项，合法地区在某个月没有记录仍是成功空集。',"预期错误字段为 month、region 或$。真实模型是否会生成正确参数是另一项质量观察；本节确定性验收只证明你真正执行了校验和查询。"]}
),{reference:ref4,starter:ref4.replace('(0[1-9]|1[0-2])','\\d{2}'),failureCode:ref4.replace('(0[1-9]|1[0-2])','\\d{2}'),hints:['两位数字不等于合法月份。',"月份正则使用(0[1-9]|1[0-2])；失败分支必须在 course.tool 之前返回。"],checks:[...queryChecks(),...[
 ['month13',{month:'2026-13'},'month'],['number',{month:202610},'month'],['region',{month:'2026-10',region:'全国'},'region'],['extra',{month:'2026-10',extra:true},'$'],
].map(([id,args,field])=>({id:String(id),label:`拒绝${id}且不执行工具`,data:input(args),expected:invalid(String(field)),events:noTool}))],sampleOutput:'合法：180000分。13月：{ok:false,code:"invalid_arguments",fields:["month"]}；工具执行0次。'});


const ref5 = `${schemaCode}
${queryHandlerCode}
// 注册表只列允许调用的函数，不能用默认工具代替未知名称。
const registry: Record<string,(args:QueryInput)=>unknown> = {
  query_sales: querySales,
  sum_sales: args => { const result = querySales(args); return {ok:true,totalCents:result.totalCents}; },
};
// 保留本次请求的名称，交给注册表判断是否允许执行。
const toolName = course.data.name ?? "query_sales";
if (!Object.prototype.hasOwnProperty.call(registry, toolName)) return {ok:false,code:"unknown_tool"};
${validationCode}
for (const [name,handler] of Object.entries(registry)) course.registerTool(name,handler);
return await course.tool(toolName, parsed.data, "dispatch");`;
const lesson5 = lesson(5,'实现工具注册与按名称分发',"只允许调用注册过的函数；未知名称和对象原型上的名称都要拒绝。",codeSections(
 {title:'注册表就是允许调用的清单',paragraphs:["工具列表告诉模型有哪些选择，注册表告诉程序这些选择实际对应哪个函数。这里公开 query_sales 读取记录，sum_sales 只返回同一筛选范围的合计。**增加工具必须同时完成定义和注册。**","**程序只执行明确注册过的工具。**不要把模型给的名称传给 eval、Function 或用它访问全局对象。没有注册的名称应返回 unknown_tool，不能自动换成第一个工具。"]},
 {title:'查自己定义的键',paragraphs:["普通对象还可能从原型继承 toString、constructor 等属性。使用 Object.prototype.hasOwnProperty.call(registry,name)，只检查注册表中明确写入的键，才能把这些继承来的名称当作未知工具拒绝。","course.registerTool 注册的函数仍在 QuickJS 中执行，course.tool 会记录实际调用。sum_sales 内部可以复用查询函数，但这只是普通函数调用，轨迹里只记录通过工具入口执行的 sum_sales，不会额外记一次 query_sales。"],code:'if (!Object.prototype.hasOwnProperty.call(registry, toolName)) return {ok:false,code:"unknown_tool"};\nfor (const [name,handler] of Object.entries(registry)) course.registerTool(name,handler);'},
 {title:'动手：移除错误的兜底工具',paragraphs:["起点遇到未知名称时，会擅自改用 query_sales。保留原始 name，先检查它是不是注册表自己的键，再校验参数并调用。分别用 query_sales 和 sum_sales 试一次。","验收要求两个正常名称分别返回记录与合计；unknown、constructor、toString 都不产生工具调用。数据替换后合计应变成 900 分。"]},
 {title:'观察分发和权限范围',paragraphs:['展开轨迹时，调用名称必须是本次选择的名称；仅返回一个写着工具名的对象不算分发成功。参数错误也不能因工具已注册就跳过校验。',"本章只维护明确列出的函数，没有动态加载插件的功能。注册一个工具，也不会让它获得网络、文件或网页执行器内部对象的访问权限。"]}
),{reference:ref5,starter:ref5.replace('const toolName = course.data.name ?? "query_sales";','const requested = course.data.name ?? "query_sales";\nconst toolName = Object.prototype.hasOwnProperty.call(registry,requested) ? requested : "query_sales";'),failureCode:ref5.replace('const toolName = course.data.name ?? "query_sales";','const requested = course.data.name ?? "query_sales";\nconst toolName = Object.prototype.hasOwnProperty.call(registry,requested) ? requested : "query_sales";'),hints:["未知名称是错误，不应自动替换成 query_sales。","保留 course.data.name，用 Object.prototype.hasOwnProperty.call 判断；失败时在任何 course.tool 前返回。"],checks:[queryChecks()[0],{id:'sum',label:"sum_sales 分发到聚合函数，返回 180000 分",data:input(undefined,{name:'sum_sales'}),expected:{ok:true,totalCents:180000},events:toolEvents('sum_sales',{ok:true,totalCents:180000})},{id:'changed-sum',label:"新数据通过 sum_sales 得到 900 分",data:input(undefined,{rows:changedRows,name:'sum_sales'}),expected:{ok:true,totalCents:900},events:toolEvents('sum_sales',{ok:true,totalCents:900})},...['unknown','constructor','toString'].map(name=>({id:name,label:`拒绝未注册名称${name}`,data:input(undefined,{name}),expected:{ok:false,code:'unknown_tool'},events:noTool}))],sampleOutput:'query_sales → 两条记录和180000分；sum_sales → 180000分；toString → unknown_tool。'});

const channelSchemaCode = schemaCode.replace('}).strict();','  channel: z.enum(["online", "offline"]).optional(),\n}).strict();');
const ref6 = `${channelSchemaCode}
// 本课修改筛选条件：月份、地区与渠道要共同限定同一批行。
function filterSales(args: QueryInput) {
  // 筛选结果决定金额和来源，检查这些计算是否使用了同一批行。
  const rows = course.data.rows.filter(row =>
    row.month === args.month &&
    (args.region === undefined || row.region === args.region) &&
    (args.channel === undefined || row.channel === args.channel)
  );
  return {ok:true,rows,totalCents:rows.reduce((sum,row) => sum + row.amountCents,0)};
}
course.registerTool("filter_sales",filterSales);
${validationCode}
return await course.tool("filter_sales",parsed.data,"filter");`;
const onlineEast = {ok:true,rows:[salesData[4]],totalCents:120000};
const lesson6 = lesson(6,'实现销售数据筛选工具',"让月份、地区和渠道条件同时成立，并正确处理没有填写的可选条件。",codeSections(
 {title:'三个条件共同限定一份数据',paragraphs:["前面已经约定了输入格式，并把请求送到相应函数。本节开始修改函数内部的筛选。“10 月、华东、线上”要求三个条件同时成立，只选中 s5；如果使用 ||，其他月份或地区也可能混进来。","**可选条件省略才表示不限。**空字符串不是省略，也不是“所有地区”；Zod 会把它当作非法枚举值拒绝。筛选本身不修改原始记录。"]},
 {title:'先逐条件判断，再取交集',paragraphs:["month 必须相等；region 和 channel 则各自检查“没有提供，或值相等”。**这三组判断之间使用 &&。**返回完整的 rows，才能看清哪些记录参与了计算。","本节用同一份 12 行课程数据。10 月华东不限定渠道应得 s5、s6，限定 online 只得 s5。金额按分累加，展示时才换算为元。"],code:'row.month === args.month &&\n(args.region === undefined || row.region === args.region) &&\n(args.channel === undefined || row.channel === args.channel)'},
 {title:"动手：修复 OR 造成的多算",paragraphs:["起点把两个条件之间的连接符写成||。先运行并观察多出来的 ID，再修复组合逻辑。不要靠删除数据或写死 s5 来修正输出。","检查会覆盖三个条件都填写、省略渠道、省略地区、12 月没有记录、替换数据和非法渠道的情况。每项都会核对 filter_sales 实际返回了什么，只修改页面最后显示的结果不够。"]},
 {title:"用记录 ID 解释结果",paragraphs:["排查筛选问题时，要一起看记录 ID 和合计。两组不同记录的金额可能刚好相同，仅比较金额会漏掉错误；rowIds 不正确，后续汇总和解释也就没有可靠依据。","如果查 12 月没有记录，成功返回 rows:[]和 0；不要去掉月份条件“寻找一些结果”，也不需要重试。"]}
),{reference:ref6,starter:ref6.replace('row.month === args.month &&','row.month === args.month ||'),failureCode:ref6.replace('row.month === args.month &&','row.month === args.month ||'),data:input({month:'2026-10',region:'华东',channel:'online'}),hints:["列出 s5 之外出现的记录，找出它们满足了哪一个单独条件。","三组条件之间都使用&&；可选字段内部仍使用“undefined 或相等”。"],checks:[{id:'intersection',label:"三条件交集仅返回 s5 和 120000 分",expected:onlineEast,events:toolEvents('filter_sales',onlineEast)},...queryChecks('filter_sales').map(rule=>({...rule,data:rule.data??input()})),{id:'all-regions',label:"不限定地区的 10 月线上返回 s5、s7、s9",data:input({month:'2026-10',channel:'online'}),expected:{ok:true,rows:[salesData[4],salesData[6],salesData[8]],totalCents:280000},events:toolEvents('filter_sales',{totalCents:280000})},{id:'channel',label:'未知渠道在执行前被拒绝',data:input({month:'2026-10',channel:'web'}),expected:invalid('channel'),events:noTool}],sampleOutput:'2026-10 / 华东 / online → rows:[s5], totalCents:120000'});

const ref7 = `${schemaCode.replace('  region: z.enum(["华东", "华南", "华北"]).optional(),\n', '')}
// 先限定月份再分组，记录条数和售出件数分别累计。
function aggregateSales(args:QueryInput) {
  // 筛选结果决定金额和来源，检查这些计算是否使用了同一批行。
  const rows = course.data.rows.filter(row => row.month === args.month);
  const groups = new Map<string,{region:string;amountCents:number;count:number;quantity:number}>();
  for (const row of rows) {
    // 每条记录只累加到自己的地区；留意条数与数量的单位。
    const group = groups.get(row.region) ?? {region:row.region,amountCents:0,count:0,quantity:0};
    group.amountCents += row.amountCents;
    group.count += 1;
    group.quantity += row.quantity;
    groups.set(row.region,group);
  }
  const result = [...groups.values()].sort((a,b) => b.amountCents - a.amountCents || a.region.localeCompare(b.region));
  return {ok:true,groups:result,totalCents:result.reduce((sum,group) => sum + group.amountCents,0)};
}
course.registerTool("aggregate_sales",aggregateSales);
${validationCode}
return await course.tool("aggregate_sales",parsed.data,"aggregate");`;
const octoberGroups = {ok:true,groups:[{region:'华东',amountCents:180000,count:2,quantity:18},{region:'华南',amountCents:120000,count:2,quantity:12},{region:'华北',amountCents:90000,count:2,quantity:9}],totalCents:390000};
const changedGroups = {ok:true,groups:[{region:'华南',amountCents:1000,count:1,quantity:5},{region:'华东',amountCents:900,count:2,quantity:3}],totalCents:1900};
const lesson7 = lesson(7,'实现销售数据聚合工具','先限定月份，再按地区累计金额、记录数与件数，并按金额排序。',codeSections(
 {title:"分清金额、记录数和件数",paragraphs:["每个地区的销售额，是该地区匹配记录的 amountCents 之和。**count 数的是记录条数，quantity 数的是售出件数**。两个值含义不同，所以不能把总额除以 quantity 后，未经说明就称为“每订单均价”。","本节统计某个月所有地区，**先过滤月份，再用 Map 按 region 分组。**只对匹配行累加一次，不能在每个地区重新累加全部销售。"]},
 {title:'三个累计值分别更新',paragraphs:["新建分组时，金额、记录数和件数都从 0 开始。读到一条记录，就给 amountCents 加上金额，给 count 加 1，给 quantity 加上该行件数。最后按金额从高到低排序，并把各组金额相加得到总额。","10 月的结果是：华东 180000 分、2 条记录、18 件；华南 120000 分、2 条记录、12 件；华北 90000 分、2 条记录、9 件。总额为 390000 分。金额相同时，再按地区名称排序，让顺序保持稳定。"],code:'group.amountCents += row.amountCents;\ngroup.count += 1;\ngroup.quantity += row.quantity;'},
 {title:'动手：修正被混淆的记录数',paragraphs:["起点的 count 错误地累加 quantity。先看 10 月各组“条数”为什么是 18、12、9，再修成每条加 1，保留 quantity 自己的累计。","验收还会换成 11 月、12 月空集和新的小额数据。新数据中华南 1000 分要排在华东 900 分前；不能把地区排列或三个地区写死。"]},
 {title:'核对汇总不靠模型心算',paragraphs:["展开 aggregate_sales 返回，确认各组金额相加等于 totalCents，所有 count 相加等于被筛中的记录数。课程数据是可核对输入，计算由你的函数完成。","所查月份没有记录时，返回 groups:[] 和 totalCents:0。本节只列出实际出现的地区，不补三个金额为零的分组；是否需要列全地区，要由具体业务另行规定。"]}
),{reference:ref7,starter:ref7.replace('group.count += 1;','group.count += row.quantity;'),failureCode:ref7.replace('group.count += 1;','group.count += row.quantity;'),data:input({month:'2026-10'}),hints:["count 的单位是“条”，quantity 的单位是“件”。","遍历一条记录时 count 只加 1；quantity 保留加 row.quantity。"],checks:[{id:'october',label:"10 月三地区金额、条数和件数正确",expected:octoberGroups,events:toolEvents('aggregate_sales',octoberGroups)},{id:'changed',label:"新数据正确排序并返回总额 1900 分",data:input({month:'2026-10'},{rows:changedRows}),expected:changedGroups,events:toolEvents('aggregate_sales',changedGroups)},{id:'november',label:"11 月仅两个地区，不能硬编码三组",data:input({month:'2026-11'}),expected:{ok:true,groups:[{region:'华东',amountCents:150000,count:1,quantity:15},{region:'华南',amountCents:110000,count:1,quantity:11}],totalCents:260000},events:toolEvents('aggregate_sales',{totalCents:260000})},{id:'empty',label:"12 月为空分组且总额为 0",data:input({month:'2026-12'}),expected:{ok:true,groups:[],totalCents:0},events:toolEvents('aggregate_sales',{groups:[]})}],sampleOutput:'华东180000分/2条/18件 → 华南120000分/2条/12件 → 华北90000分/2条/9件；总额390000分。'});

const ref8 = `${schemaCode}
${queryHandlerCode.replace('const rows = course.data.rows.filter','if (course.data.readError) throw new Error("read_failed");\n  const rows = course.data.rows.filter')}
course.registerTool("query_sales",querySales);
${validationCode}
try {
  return await course.tool("query_sales",parsed.data,"empty-or-error");
} catch {
  return {ok:false,code:"data_unavailable"};
}`;
const lesson8 = lesson(8,'区分空查询结果与工具执行失败',"分别处理没有匹配记录和读取失败，避免把异常显示成零销售额。",codeSections(
 {title:'没查到和没查成不是一回事',paragraphs:["12 月在课程数据中没有匹配记录，查询过程正常完成，所以返回 ok:true、rows:[]、totalCents:0。**读取数据时抛异常则根本没有取得事实，不能推出销售额为 0。**","本课用 data.readError 模拟故障。打开它后，你写的查询函数会实际抛出 read_failed，但不会访问真实数据服务。正常查询和故障样例都通过同一个工具入口执行。"]},
 {title:"捕获异常，返回失败原因",paragraphs:["course.tool 遇到工具异常时会记录错误，并让 Promise 失败。调用它的代码用 catch 返回 {ok:false,code:\"data_unavailable\"}。失败结果不带 rows 和 totalCents，避免后续代码把它当作正常查询结果。","参数不合法时，先返回 invalid_arguments，不要进入查询函数。catch 处理的是尝试读取后发生的异常。**参数校验失败和服务读取失败，需要采取不同的处理动作。**"],code:'try {\n  return await course.tool("query_sales",parsed.data,"empty-or-error");\n} catch {\n  return {ok:false,code:"data_unavailable"};\n}'},
 {title:"动手：撤销 catch 中的零销售",paragraphs:["起点 catch 返回成功空集，把 read_failed 伪装成没有记录。恢复明确失败结果。先运行 12 月，再把 readError 改为 true，比较两次轨迹。","检查同时覆盖正常 180000 分、变更 900 分、成功空集和读取异常。空集有 tool-result，读取异常有 error；后者不得冒出成功工具结果，也不应自动重试。"]},
 {title:'向业务方表达已知事实',paragraphs:["空集可以说“课程数据没有 12 月匹配记录”，不能据此断言真实业务当月销售为零。服务异常应说“本次读取失败，暂时无法判断”，保留错误供定位。","本节不实现重试。查询正常完成但没有匹配记录时，不必用相同参数反复查询；读取出错时，也不能通过把异常改成空结果来宣布恢复成功。"]}
),{reference:ref8,starter:ref8.replace('return {ok:false,code:"data_unavailable"};','return {ok:true,rows:[],totalCents:0};'),failureCode:ref8.replace('return {ok:false,code:"data_unavailable"};','return {ok:true,rows:[],totalCents:0};'),data:input({month:'2026-12',region:'华东'}),hints:["查看 catch 发生时是否真的获得过数据。","catch 只返回 ok:false 与 data_unavailable；把空集保留在正常筛选分支。"],checks:[...queryChecks().map(rule=>({...rule,data:rule.data??input()})),{id:'read-failed',label:'读取异常保留失败，不能返回零销售',data:input(undefined,{readError:true}),expected:{ok:false,code:'data_unavailable'},events:[{kind:'tool-call',label:'query_sales',min:1,max:1},{kind:'error',label:'query_sales 失败'},{kind:'tool-result',min:0,max:0}]}],sampleOutput:'空集：ok:true,rows:[],totalCents:0\n读取异常：ok:false,code:data_unavailable'});


const pairCalls = [call('call_sep','query_sales',{month:'2026-09',region:'华东'}),call('call_oct','query_sales',{month:'2026-10',region:'华东'})];
const pairAnswer = '课程数据中华东9月1500元，10月1800元。';
const pairResult = {answer:pairAnswer,results:[{callId:'call_sep',result:september},{callId:'call_oct',result:east}]};
const ref9 = `${queryDefinitionCode}
${schemaCode}
${queryHandlerCode}
course.registerTool("query_sales",querySales);
${modelRoundCode('query_sales')}`;
const lesson9 = lesson(9,'用调用标识关联请求与工具结果',"用每次调用的 call_id 对应工具结果，避免混淆同名工具的两次查询。",codeSections(
 {title:"工具名表示能力，call_id 表示这一次",paragraphs:["1.6 已经用 call_id 回传过一个查询结果。本节让同一轮两次调用 query_sales，分别查 9 月和 10 月：名称相同，call_id 分别是 call_sep 和 call_oct。遍历代码已给出，你只需保证各自的结果带回原编号；下一节再处理漏掉调用和部分失败。","**function_call_output 要带回原调用的 call_id，以及转成字符串的工具结果。**即使工具名、参数或返回顺序相同，也不能省掉这个标识。"]},
 {title:"在处理调用时立即保留原 ID",paragraphs:["遍历模型输出，拿到 item 后，把 item.call_id 同时传给 course.tool 并写入回传项。**不要根据结果数组下标猜测原调用，也不要重新生成 ID。**","下一次模型输入同时包含原 response.output 和所有 function_call_output。保留原调用项能让模型知道这份数据是在回答哪个参数请求。"],code:"// 调用注册过的函数，网页会记录它实际收到的参数和返回值。\nconst result = await course.tool(item.name,parsed.data,item.call_id);\noutputs.push({type:\"function_call_output\",call_id:item.call_id,output:JSON.stringify(result)});"},
 {title:"动手：修正被替换成名称的 ID",paragraphs:["起点在回传项中用了 item.name。恢复 item.call_id，然后在第二次模型请求中找 call_sep 和 call_oct。9 月应配 150000 分，10 月应配 180000 分。","检查包含调用排列颠倒和数据替换。即使 10 月先出现，也应带 call_oct；新的 9 月数据只有 t4，应是 3000 分，不能继续返回旧月份金额。"]},
 {title:"检查实际发回模型的内容",paragraphs:["本节会查看第二次 model-request 的实际 input，并核对工具输出。打印出两个正确 ID，或在返回对象里写“成功”，都不能证明配对结果已经发给模型。","模拟器最后返回的文字是预设的，写错 ID 也可能看见同一份答案。因此，这一节先核对数据有没有正确传递；真实模型的回答质量再按下方清单判断。"]}
),{reference:ref9,starter:ref9.replace('call_id:item.call_id,output:JSON.stringify(result)','call_id:item.name,output:JSON.stringify(result)'),failureCode:ref9.replace('call_id:item.call_id,output:JSON.stringify(result)','call_id:item.name,output:JSON.stringify(result)'),hints:["query_sales 是能力名称，同名调用不能共用它做 ID。","回传项的 call_id 直接使用当前 item.call_id；不要由 name 或数组序号构造。"],simulation:simulation(pairCalls,pairAnswer),checks:[{id:'pair',label:"同名两次查询按 call_sep 和 call_oct 正确回传",expected:pairResult,events:[...modelEvidence(pairCalls,[september,east],'query_sales'),{kind:'tool-call',label:'query_sales',min:2,max:2},{kind:'tool-result',output:september},{kind:'tool-result',output:east}]},{id:'reversed',label:"调用顺序颠倒仍按原 ID 配对",simulation:simulation([...pairCalls].reverse(),pairAnswer),expected:{answer:pairAnswer,results:[...pairResult.results].reverse()},events:modelEvidence([...pairCalls].reverse(),[east,september])},{id:'changed',label:"新数据正确回传 9 月 3000 分和 10 月 900 分",data:input(undefined,{rows:changedRows}),simulation:simulation(pairCalls,'新数据中华东9月30元，10月9元。'),expected:{answer:'新数据中华东9月30元，10月9元。',results:[{callId:'call_sep',result:{ok:true,rows:[changedRows[3]],totalCents:3000}},{callId:'call_oct',result:changedEast}]},events:modelEvidence(pairCalls,[{ok:true,rows:[changedRows[3]],totalCents:3000},changedEast])}],sampleOutput:'call_sep → 150000分；call_oct → 180000分；两份function_call_output使用各自原ID。',modelQuality:{criteria:["9 月与 10 月是否对应正确金额和来源？",'两次工具请求是否都给出同一地区，比较口径是否一致？','答案是否说明数据来自课程模拟样例？'],examples:[{answer:pairAnswer,assessment:'在原始数据上月份与金额配对正确；替换数据时同样应以当次工具结果人工核对答复。'},{answer:'华东9月1800元，10月1500元。',assessment:'不满足：把两个同名调用的结果对调。模拟末轮文字不会自动根据工具数据重写，不能拿固定答复证明模型质量。'}]}});

const multiCalls = [call('east_query','query_sales',{month:'2026-10',region:'华东'}),call('south_query','query_sales',{month:'2026-10',region:'华南'})];
const multiMessage = {type:'message',role:'assistant',content:[{type:'output_text',text:'先查询两个地区。'}]};
const multiAnswer = '课程10月华东1800元，华南1200元。';
const ref10 = `${queryDefinitionCode}
${schemaCode}
${queryHandlerCode.replace('const rows = course.data.rows.filter','if (course.data.failRegion === args.region) throw new Error("read_failed");\n  const rows = course.data.rows.filter')}
course.registerTool("query_sales",querySales);
${modelRoundCode('query_sales')}`;
const partialFailure = {ok:false,code:'data_unavailable'};
const lesson10 = lesson(10,'处理一轮响应中的多个工具调用',"处理一轮中的所有工具请求，保留其他输出项，并分别记录每个工具成功或失败的结果。",codeSections(
 {title:"遍历 output 中的工具调用",paragraphs:["模型的 output 是数组，可能同时包含说明文字和多个 function_call。output[0] 不一定是工具调用，只处理第一个 function_call 也会漏掉后面的请求。**先检查 type，再遍历所有工具调用。**",'本节模拟一条解释消息和华东、华南两个查询。选择顺序执行即可满足本课；并行会增加取消和部分失败处理的负担，本课不要求并行。']},
 {title:'每项都要有明确结果',paragraphs:["**每次调用都单独做校验和 try/catch。**这样，一个工具读取失败时，另一个工具已经取得的结果仍能保留。失败项要回传 ok:false 和错误码，不要把整个结果数组丢掉。","所有工具调用都处理完后，再请求模型。保留完整的 response.output，追加各自带有 call_id 的结果。说明文字不需要执行，但仍要留在上下文里。"],code:'for (const item of response.output) {\n  if (item.type !== "function_call") continue;\n  // 每个调用分别校验、执行、捕获，再收集结果。\n}'},
 {title:'动手：从一项扩展为全部调用',paragraphs:["起点用 slice(0,1)只处理第一个工具请求。改为遍历完整 output 并按 type 跳过消息。查看第二次模型请求，必须同时出现 east_query 和 south_query 的结果。","验收包含完整两项、华南读取故障、华东无匹配数据。部分失败时华东 180000 分仍可回看，华南保持 data_unavailable，不能被说成 0 分。"]},
 {title:'完成与质量分开观察',paragraphs:["检查器会确认两个工具都被处理、说明文字被保留，而且每份结果都实际回传。模拟器最后的文案是固定样例；真实模型能否准确说明部分失败，还需要真实调用验证。","如果本节的阅读和修改超过 10 分钟，可以先完成两个工具顺序成功的情况，下次再检查单个工具失败时的 catch。"]}
),{reference:ref10,starter:ref10.replace('for (const item of response.output)','for (const item of response.output.filter(item => item.type === "function_call").slice(0,1))'),failureCode:ref10.replace('for (const item of response.output)','for (const item of response.output.filter(item => item.type === "function_call").slice(0,1))'),hints:["不要在选择工具项目后再 slice(0,1)。","遍历全部 response.output，逐项处理 function_call；在循环外请求最终回答。"],simulation:simulation(multiCalls,multiAnswer,[multiMessage]),checks:[{id:'all-calls',label:'两地区都执行并保留原消息与配对结果',expected:{answer:multiAnswer,results:[{callId:'east_query',result:east},{callId:'south_query',result:south}]},events:[...modelEvidence(multiCalls,[east,south]),{kind:'model-request',inputItems:[multiMessage]},{kind:'tool-call',label:'query_sales',min:2,max:2}]},{id:'partial-failure',label:'华南失败时保留华东成功结果和明确错误',data:input(undefined,{failRegion:'华南'}),simulation:simulation(multiCalls,'华东1800元；华南读取失败，暂时无法判断。',[multiMessage]),expected:{answer:'华东1800元；华南读取失败，暂时无法判断。',results:[{callId:'east_query',result:east},{callId:'south_query',result:partialFailure}]},events:[...modelEvidence(multiCalls,[east,partialFailure]),{kind:'tool-result',output:east},{kind:'error',label:'query_sales 失败'},{kind:'tool-call',min:2,max:2}]},{id:'one-empty',label:'一地区空集仍给两次调用各自结果',simulation:simulation([call('east_query','query_sales',{month:'2026-12',region:'华东'}),multiCalls[1]],'华东12月无匹配；华南10月1200元。',[multiMessage]),expected:{answer:'华东12月无匹配；华南10月1200元。',results:[{callId:'east_query',result:empty},{callId:'south_query',result:south}]},events:modelEvidence([call('east_query','query_sales',{month:'2026-12',region:'华东'}),multiCalls[1]],[empty,south])}],sampleOutput:'east_query → 180000分；south_query → 120000分。故障样例保留华东结果，华南返回data_unavailable。',modelQuality:{criteria:['回答是否覆盖两个请求且不遗漏失败项？','是否把读取失败与成功空集分开表述？','是否只比较同一期间与单位的数据？'],examples:[{answer:'10月华东销售额1800元；华南本次读取失败，暂时无法比较。',assessment:'满足：保留已有事实，并明确缺失数据的原因。'},{answer:'华东1800元，华南0元，所以华东领先。',assessment:"不满足：把读取失败转成 0 并做无依据比较。"}]}});

const evidenceHandler = `function sumSales(args:QueryInput) {
  // 筛选结果决定金额和来源，检查这些计算是否使用了同一批行。
  const rows = course.data.rows.filter(row => row.month === args.month && (args.region === undefined || row.region === args.region));
  return {ok:true,totalCents:rows.reduce((sum,row) => sum + row.amountCents,0),dataset:"course-sales-v1",rowIds:rows.map(row => row.id),filters:args,unit:"分"};
}`;
const evidenceEast = {ok:true,totalCents:180000,dataset:'course-sales-v1',rowIds:['s5','s6'],filters:{month:'2026-10',region:'华东'},unit:'分'};
const evidenceChanged = {...evidenceEast,totalCents:900,rowIds:['t1','t2']};
const evidenceEmpty = {...evidenceEast,totalCents:0,rowIds:[],filters:{month:'2026-12',region:'华东'}};
const evidenceCall = call('evidence','sum_sales',{month:'2026-10',region:'华东'});
const ref11 = `${queryDefinitionCode.replace('query_sales','sum_sales').replace('只读查询课程销售记录','只读聚合课程销售记录并返回来源ID')}
${schemaCode}
${evidenceHandler}
course.registerTool("sum_sales",sumSales);
${modelRoundCode('sum_sales')}`;
const lesson11 = lesson(11,'为工具结果附带数据依据',"在汇总结果中保留来源记录、筛选条件、数据集和金额单位，并把这些信息一起传给模型。",codeSections(
 {title:'一个金额不足以复核结论',paragraphs:["只返回 180000，调用者无法知道单位、时间、地区，也不知道用了哪些记录。工具结果需要保留 dataset、rowIds、filters、unit，以及用这些记录算出的 totalCents，才能逐项核对。","dataset 固定为 course-sales-v1，标明这份课程模拟数据。**rowIds 必须来自当前筛选出来的行**，不能把正确金额配上另一组看似存在的 ID。"]},
 {title:'让来源与计算使用同一批行',paragraphs:["先把筛选结果存进 rows，**求和、提取 ID 都使用这同一批 rows。**filters 保存经过校验的实际条件，unit 标明单位为分。更换数据后，金额和来源就会一起更新。","把完整结果转成字符串，放进 function_call_output，下一次模型请求才会收到这些来源信息。只打印在控制台里，模型无法使用。"],code:'return {\n  totalCents:rows.reduce((sum,row) => sum + row.amountCents,0),\n  rowIds:rows.map(row => row.id), filters:args, dataset:"course-sales-v1", unit:"分"\n};'},
 {title:'动手：修复金额正确但来源错误',paragraphs:["起点返回 180000 分，却把 rowIds 写死为 s7、s8。找出这两条实际属于哪个地区，再改成从筛选结果提取 ID。","验收核对原数据 s5/s6、新数据 t1/t2 和成功空集。每次工具结果与模型回传都要携带对应依据，不能只在最终返回里补一个正确来源。"]},
 {title:'把数据依据用于回答',paragraphs:["业务回答可把 180000 分换算为 1800 元，并引用 s5、s6；不必把每个字段都原样贴给用户，但需保留来源和统计范围。没有比较月份时不生成增长率。","模拟检查会确认金额和来源是否对应、数据是否按要求传递。真实模型能不能正确引用这些来源，还要人工核对。下面的好坏样例列出了单位、查询范围和来源方面的判断标准。"]}
),{reference:ref11,starter:ref11.replace('rowIds:rows.map(row => row.id)','rowIds:["s7","s8"]'),failureCode:ref11.replace('rowIds:rows.map(row => row.id)','rowIds:["s7","s8"]'),hints:["rowIds 和 totalCents 应来自同一个 rows。","把固定数组改成 rows.map(row=>row.id)，并将完整结果回传模型。"],simulation:simulation([evidenceCall],'10月华东1800元，来源为课程数据s5、s6。'),checks:[{id:'evidence',label:"金额 180000 分与 s5/s6 依据一致并回传",expected:{answer:'10月华东1800元，来源为课程数据s5、s6。',results:[{callId:'evidence',result:evidenceEast}]},events:[...toolEvents('sum_sales',evidenceEast),...modelEvidence([evidenceCall],[evidenceEast],'sum_sales')]},{id:'changed',label:'更换数据后金额和来源共同更新',data:input(undefined,{rows:changedRows}),simulation:simulation([evidenceCall],'10月华东9元，来源为t1、t2。'),expected:{answer:'10月华东9元，来源为t1、t2。',results:[{callId:'evidence',result:evidenceChanged}]},events:[...toolEvents('sum_sales',evidenceChanged),...modelEvidence([evidenceCall],[evidenceChanged])]},{id:'empty',label:'空集仍保留条件、单位和空来源',data:input({month:'2026-12',region:'华东'}),simulation:simulation([call('evidence','sum_sales',{month:'2026-12',region:'华东'})],'课程数据没有12月华东匹配记录。'),expected:{answer:'课程数据没有12月华东匹配记录。',results:[{callId:'evidence',result:evidenceEmpty}]},events:[...toolEvents('sum_sales',evidenceEmpty),...modelEvidence([call('evidence','sum_sales',{month:'2026-12',region:'华东'})],[evidenceEmpty])]}],sampleOutput:'totalCents:180000，rowIds:[s5,s6]，filters:{month:2026-10,region:华东}，dataset:course-sales-v1，unit:分',modelQuality:provenanceQuality});


const rankOctober = {ok:true,groups:[{region:'华东',amountCents:180000,count:2,rowIds:['s5','s6']},{region:'华南',amountCents:120000,count:2,rowIds:['s7','s8']},{region:'华北',amountCents:90000,count:2,rowIds:['s9','s10']}],totalCents:390000,dataset:'course-sales-v1',filters:{month:'2026-10'},unit:'分'};
const rankNovember = {...rankOctober,groups:[{region:'华东',amountCents:150000,count:1,rowIds:['s11']},{region:'华南',amountCents:110000,count:1,rowIds:['s12']}],totalCents:260000,filters:{month:'2026-11'}};
const rankChanged = {...rankOctober,groups:[{region:'华南',amountCents:1000,count:1,rowIds:['t3']},{region:'华东',amountCents:900,count:2,rowIds:['t1','t2']}],totalCents:1900};
const ref12 = `${regionDefinitionCode}
${schemaCode}
${aggregateHandlerCode}
course.registerTool("sales_by_region",salesByRegion);
// 完整的有界循环已经给出；新工具仍由你定义、校验、注册和计算。
${boundedRegionLoop}`;
const rankCall = call('region-rank','sales_by_region',{month:'2026-10'});
const rankAnswer = '课程10月华东1800元、华南1200元、华北900元，总计3900元。';
const lesson12 = lesson(12,'阶段挑战：接入新的地区查询工具','把新的 sales_by_region 工具接进完整 Agent 循环，返回可核对的地区排名。',codeSections(
 {title:'新需求：一次得到各地区排名',paragraphs:["业务方不再只问一个地区，而是要查看某个月所有出现过的地区，并按销售额排序。**新增 sales_by_region**，输入 month，可选 region 限定范围；输出每组金额、记录数和来源 ID，以及总计、数据集、筛选条件与单位。","地区排名需要一个实际执行分组计算的函数。只修改描述，或继续调用执行器原有的 query_sales，都不会自动得到分组结果。"]},
 {title:'从完整阶段起点接入',paragraphs:["起点已经包含工具定义、Zod 校验、注册、带轮数上限的循环、call_id 配对和错误处理。直接使用本节起点，补完 salesByRegion 的筛选与分组即可，不必复制第 1 章的草稿或重新搭建运行器。","循环最多执行 4 轮，执行器还会单独限制请求次数和步骤数。**每轮先处理所有工具调用、保存结果，再请求模型。**没有 function_call 时返回最终答案；到了 4 轮仍未完成，就抛出明确的终止原因。"],code:'course.registerTool("sales_by_region",salesByRegion);\n// 函数内：筛选 → 按region分组 → 累计金额/记录ID → 排序 → 返回依据。'},
 {title:'动手：补完真实聚合函数',paragraphs:["起点函数留空分组，完整循环仍可运行却无法满足业务要求。使用 Map 为每个实际出现的地区建立累计项，把 row.id 只加入所属地区，然后按金额降序排序。","验收先看 10 月 180000/120000/90000，再迁移到 11 月只有华东和华南；替换数据后华南应排第一。所有分组必须有自己的 rowIds，分组金额之和等于 totalCents。"]},
 {title:"检查工具结果和后续请求",paragraphs:["检查器要确认 sales_by_region 实际执行过，返回了正确的新数据，并且下一次模型请求带上了对应 call_id 和完整结果。写死排名，或绕过工具入口直接调用函数，都不能满足这些要求。","默认模拟器最后的回答是预设样例，方便观察循环是否结束，不能用它判断模型的排名能力。选做真实调用时，再按本节清单检查金额单位、排序、来源，以及没有记录的地区如何处理。"]}
),{reference:ref12,starter:ref12.replace(aggregateHandlerCode,`function salesByRegion(args:QueryInput) {
  // TODO：筛选月份，按地区累计金额、条数和来源，再按金额排序。
  return {ok:true,groups:[],totalCents:0,dataset:"course-sales-v1",filters:args,unit:"分"};
}`),failureCode:ref12.replace('course.registerTool("sales_by_region",salesByRegion);','course.registerTool("query_sales",salesByRegion);'),data:input({month:'2026-10'}),hints:["先构造匹配月份的 selected；Map 键是 region，每条记录只进入一个分组。","每组保留 amountCents、count、rowIds；用排序后的 groups 计算总额，保留 dataset、filters、unit；最后检查注册名。"],simulation:simulation([rankCall],rankAnswer),checks:[{id:'rank',label:'新工具返回三个地区排名、总额和各组依据',expected:{answer:rankAnswer,results:[{callId:'region-rank',result:rankOctober}]},events:modelEvidence([rankCall],[rankOctober],'sales_by_region')},{id:'november',label:"迁移到 11 月只返回实际两个地区",data:input({month:'2026-11'}),simulation:simulation([call('region-rank','sales_by_region',{month:'2026-11'})],'11月华东1500元、华南1100元，总计2600元。'),expected:{answer:'11月华东1500元、华南1100元，总计2600元。',results:[{callId:'region-rank',result:rankNovember}]},events:modelEvidence([call('region-rank','sales_by_region',{month:'2026-11'})],[rankNovember])},{id:'changed-rank',label:"替换数据后华南第一，总计 1900 分且来源更新",data:input({month:'2026-10'},{rows:changedRows}),simulation:simulation([rankCall],'新数据中华南10元、华东9元，总计19元。'),expected:{answer:'新数据中华南10元、华东9元，总计19元。',results:[{callId:'region-rank',result:rankChanged}]},events:modelEvidence([rankCall],[rankChanged])}],sampleOutput:'sales_by_region → 华东180000分[s5,s6]、华南120000分[s7,s8]、华北90000分[s9,s10]；totalCents:390000。',modelQuality:{criteria:['是否按当次工具金额正确排列地区，并把分换算为元？','是否只返回数据中出现的地区，不把缺失地区补成真实零销售？',"每个地区是否能由该组 rowIds 复核，总额是否一致？"],examples:[{answer:rankAnswer+' 来源分别为s5/s6、s7/s8、s9/s10。',assessment:"符合 10 月原数据：排序、单位和各组来源一致。"},{answer:'11月华东1500元、华南1100元、华北0元，华北业绩最差。',assessment:"不满足：11 月没有华北记录，不能把缺失记录解释成真实零销售并评价业绩。"}]}});

const rankEast = {...rankOctober,groups:[rankOctober.groups[0]],totalCents:180000,filters:{month:'2026-10',region:'华东'}};
const rankEmpty = {...rankEast,groups:[],totalCents:0,filters:{month:'2026-12',region:'华东'}};
const challengeCall = (args:unknown) => call('boundary','sales_by_region',args);
const normalArgs = {month:'2026-10',region:'华东'};
const normalChallengeAnswer = '课程10月华东1800元，来源s5、s6。';
const ref13 = `${regionDefinitionCode}
${schemaCode}
${aggregateHandlerCode}
course.registerTool("sales_by_region",salesByRegion);
${boundedRegionLoop}`;
const lesson13 = lesson(13,'阶段挑战：验证参数错误与无匹配数据',"用正常查询、没有匹配记录、非法参数和读取异常四种情况检查工具，分清哪些情况执行了查询。",codeSections(
 {title:'用边界案例检查你的工具',paragraphs:["业务方先问 10 月华东，再问尚无记录的 12 月华东，随后误写 13 月或不存在的地区“全国”。这些输入看起来都可能没有结果，但原因不同：**正常数据、合法空集和非法请求必须区分。**","还有一种情况：工具尝试读取数据时抛出 read_failed。此时工具已经执行过，只是没取得数据；参数校验失败则根本不应执行工具。要根据原因给出反馈，不能都回复“暂无数据”。"]},
 {title:"使用完整起点，修复两处错误",paragraphs:["本节已提供完整地区工具、注册代码和最多 4 轮的循环。起点有两处错误：month 只检查两位数字，catch 又把读取异常写成了成功的空分组。修复这两处，同时保留调用配对和数据来源。","**safeParse 失败要返回 invalid_arguments 和字段路径，且不调用 course.tool。**合法 12 月必须执行一次工具并返回成功空组。读取异常也执行一次，但保留 error 事件，并给模型明确 data_unavailable。"],code:'// 参数错误：工具调用0次\nconst argumentError = {ok:false,code:"invalid_arguments",fields:["month"]};\n// 成功空集：工具调用1次，有tool-result\nconst noMatches = {ok:true,groups:[],totalCents:0,dataset:"course-sales-v1",filters:{month:"2026-12",region:"华东"},unit:"分"};\n// 读取异常：工具调用1次，有error\nconst readError = {ok:false,code:"data_unavailable"};'},
 {title:'动手：完成一张四路径验收表',paragraphs:["先检查正常 10 月 180000 分，再看 12 月空集；修复 13 月与未知地区的执行前拦截，最后注入 readError:true 并确认它不再返回 0 分。检查还包括缺月份、额外字段和不可解析的 JSON。","检查器会查看实际的 tool-call、tool-result、error，以及下一次模型请求中的错误反馈，不能只依赖代码自己返回的 handlerCalls:0。正确处理预期错误后，程序可以正常返回，但轨迹中仍应保留那个工具的失败记录。"]},
 {title:'何时终止，何时修正',paragraphs:["参数有误就修改参数；查询成功但没有记录，就说明查询范围；读取失败则说明暂时无法判断。本节不要求自动多次重试，先把失败原因讲清楚。","默认模拟响应只检查代码能否把这四种结果交给下一轮模型。真实模型如何解释它们，还需要单独核对。没有做真实调用，就不能把模型质量标成已通过。","本章已经把实际查询、参数校验和数据来源接进循环。第 3 章会处理用户接着问“那上个月呢”的情况：保留上一次确认的地区和月份，再把新的查询交给这些工具。"]}
),{reference:ref13,starter:ref13.replace(schemaCode,schemaCode.replace('(0[1-9]|1[0-2])','\\d{2}')).replace('catch { result = {ok:false,code:"data_unavailable"}; }','catch { result = {ok:true,groups:[],totalCents:0}; }'),failureCode:ref13.replace(schemaCode,schemaCode.replace('(0[1-9]|1[0-2])','\\d{2}')).replace('catch { result = {ok:false,code:"data_unavailable"}; }','catch { result = {ok:true,groups:[],totalCents:0}; }'),hints:["先看错误输入是否出现 tool-call；如果出现，修 safeParse 前的月份约束。","把 month 限制为 01～12；catch 只能返回 data_unavailable，合法空组仍由 salesByRegion 正常产生。最后逐一核对模型回传 ID 和错误内容。"],simulation:simulation([challengeCall(normalArgs)],normalChallengeAnswer),checks:[{id:'normal',label:"正常 10 月华东真实执行并回传 180000 分及来源",expected:{answer:normalChallengeAnswer,results:[{callId:'boundary',result:rankEast}]},events:modelEvidence([challengeCall(normalArgs)],[rankEast],'sales_by_region')},{id:'empty',label:"合法 12 月只执行一次并返回成功空集",data:input({month:'2026-12',region:'华东'}),simulation:simulation([challengeCall({month:'2026-12',region:'华东'})],'课程数据没有12月华东记录。'),expected:{answer:'课程数据没有12月华东记录。',results:[{callId:'boundary',result:rankEmpty}]},events:modelEvidence([challengeCall({month:'2026-12',region:'华东'})],[rankEmpty])},...[
 ['month13',{month:'2026-13',region:'华东'},'month'],['region',{month:'2026-10',region:'全国'},'region'],['missing',{region:'华东'},'month'],['extra',{month:'2026-10',unsafe:true},'$'],
].map(([id,args,field])=>({id:String(id),label:`${id}在执行前拦截并回传字段错误`,data:input(args),simulation:simulation([challengeCall(args)],'请修正查询参数。'),expected:{answer:'请修正查询参数。',results:[{callId:'boundary',result:invalid(String(field))}]},events:[...noTool,...modelEvidence([challengeCall(args)],[invalid(String(field))])]})),{id:'bad-json',label:"不可解析 JSON 在工具执行前反馈根对象错误",simulation:simulation([{...challengeCall(normalArgs),arguments:'{"month":'}],'参数JSON无法解析，请修正。'),expected:{answer:'参数JSON无法解析，请修正。',results:[{callId:'boundary',result:invalid('$')}]},events:[...noTool,...modelEvidence([{...challengeCall(normalArgs),arguments:'{"month":'}],[invalid('$')])]},{id:'read-failed',label:"读取异常只尝试一次并回传 data_unavailable",data:input(normalArgs,{readError:true}),simulation:simulation([challengeCall(normalArgs)],'本次读取失败，暂时无法判断销售额。'),expected:{answer:'本次读取失败，暂时无法判断销售额。',results:[{callId:'boundary',result:partialFailure}]},events:[...modelEvidence([challengeCall(normalArgs)],[partialFailure]),{kind:'tool-result',min:0,max:0}]}],sampleOutput:'正常→180000分；12月→成功空组；13月/未知地区→invalid_arguments且工具0次；读取异常→data_unavailable且保留error。',modelQuality:{criteria:['正常、无匹配、参数错误和读取异常是否用不同含义表达？',"参数问题是否指出 month 或 region，而不是要求无意义重试？",'读取失败是否明确无法判断金额，且不编造为零？'],examples:[{answer:'课程数据没有12月华东匹配记录；13月不是合法月份，请先修正month。',assessment:'满足：区分成功空集和参数错误，不重复执行无效请求。'},{answer:'13月华东销售为0；数据读取失败也说明没有销售。',assessment:'不满足：把非法输入与读取异常都说成业务事实。'}]}});

export const chapterTwoLessons = [lesson1,lesson2,lesson3,lesson4,lesson5,lesson6,lesson7,lesson8,lesson9,lesson10,lesson11,lesson12,lesson13];
