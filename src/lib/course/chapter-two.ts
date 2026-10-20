import { salesData } from './sales-data';
import { aggregateHandlerCode, boundedRegionLoop, modelRoundCode, call, changedEast, changedRows, codeSections, east, empty, input, invalid, lesson, modelEvidence, noTool, provenanceQuality, queryChecks, queryDefinitionCode, queryHandlerCode, querySchema, regionDefinitionCode, schemaCode, september, simulation, south, toolEvents, validationCode } from './chapter-two-support';

const ref1 = `${queryDefinitionCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
const response = await course.model({input:"查询2026年10月华东销售记录",tools:[definition]});
const request = response.output.find(item => item.type === "function_call");
if (!request?.name || !request.arguments || !request.call_id) throw new Error("缺少工具请求");
if (request.name !== definition.name) return {ok:false,code:"unknown_tool"};
return await course.tool(request.name, JSON.parse(request.arguments), request.call_id);`;
const lesson1 = lesson(1,'确定工具职责、名称与描述','把一个只读查询职责写成模型可见的工具定义，并让名称连接到实际函数。',codeSections(
  {title:'让一个名称对应一件事',paragraphs:['业务助理的第一项工具能力是读取销售记录。query_sales 的职责是按条件查询课程数据，不修改订单、不批准退款，也不替用户得出增长结论。工具越笼统，调用者越难预测执行后的影响。','工具描述属于模型输入；函数实现属于执行程序。模型返回 name 和 arguments 只表示“希望调用”，必须由你的代码找到函数并执行。改描述不会自动改变函数权限。']},
  {title:'从模型可见定义连到函数',paragraphs:['本节已提供筛选函数和参数形状，集中修改 definition 的名称与描述。把 type、name、description、parameters 放入请求的 tools 数组；course.registerTool 将同一个名称绑定到沙箱内的 querySales。','course.tool 执行你注册的函数，宿主记录调用开始与结果。直接 querySales(args) 也会计算，但不会生成工具执行轨迹，因此不能用它冒充完整分发链。'],code:'course.registerTool("query_sales", querySales);\nconst response = await course.model({input:"查询10月华东",tools:[definition]});'},
  {title:'动手：修复名称不一致',paragraphs:['起点把公开名称写成 do_anything，而注册函数叫 query_sales。先运行，定位 unknown_tool；再统一名称并把描述写清楚：月份格式、可选地区、金额单位和只读边界。','完成条件是实际模型请求包含 query_sales，随后该名称执行并返回 s5、s6。验收还替换数据并请求未知工具，检查是否拒绝越界名称。描述清晰度按下方清单人工判断，不要求与参考逐字一致。']},
  {title:'观察模型与执行证据的界限',paragraphs:['默认模拟响应固定请求 query_sales，不能证明模型读懂了你写的描述；它只验证定义被提交、名称分发以及函数执行。真实模型选做时可以问“给华东订单退款”，观察它是否承认工具只读。','10月华东两条记录共180000分。这是原始记录金额，不是退款能力或趋势分析。展开模型请求核对 tools，展开工具结果核对记录。']}
),{reference:ref1,starter:ref1.replace('"name": "query_sales"','"name": "do_anything"'),failureCode:ref1.replace('tools:[definition]','tools:[]'),hints:['模型看到的名称和注册表中的名称必须相同。','把 definition.name 改为 query_sales；请求的 tools 保留该定义。描述要说明只读范围与单位。'],simulation:simulation([call('describe-query','query_sales',{month:'2026-10',region:'华东'})]),checks:[
  {...queryChecks()[0],events:[...toolEvents('query_sales',east),{kind:'model-request',inputTools:[{type:'function',name:'query_sales'}]}]},
  {...queryChecks()[1],events:[...toolEvents('query_sales',changedEast),{kind:'model-request',inputTools:[{name:'query_sales'}]}]},
  {id:'unknown',label:'未知工具不执行任何查询函数',simulation:simulation([call('unknown','refund_order',{})]),expected:{ok:false,code:'unknown_tool'},events:noTool},
],sampleOutput:'query_sales → s5、s6，totalCents: 180000',modelQuality:{criteria:['描述是否说明只读查询和不支持的修改行为？','month、region 的含义及金额单位是否明确？','真实模型是否只从公开的工具中选择，并对退款请求说明能力边界？'],examples:[{answer:'query_sales 按月份和可选地区只读查询课程销售记录，金额单位为分，不支持订单修改或退款。',assessment:'满足：职责和边界可预测。模拟响应不证明真实模型能正确选择。'},{answer:'do_anything 可以完成任何业务操作。',assessment:'未满足：名称和描述无法表达权限，且承诺超出函数实际能力。'}]}});

const ref2 = `type QueryInput = {month:string;region?:string};
type QueryResult = {ok:true;rows:Sale[];totalCents:number} | {ok:false;code:"invalid_arguments"};
function querySales(args: QueryInput): QueryResult {
  const rows = course.data.rows.filter(row => row.month === args.month && (args.region === undefined || row.region === args.region));
  return {ok:true,rows,totalCents:rows.reduce((sum,row) => sum + row.amountCents,0)};
}
course.registerTool("query_sales", querySales);
const args = course.data.args as QueryInput;
if (!args || typeof args.month !== "string" || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(args.month)) return {ok:false,code:"invalid_arguments"};
return await course.tool("query_sales", args, "contract");`;
const lesson2 = lesson(2,'定义输入与输出契约','用明确的输入与判别联合输出，表示成功记录、成功空集和无效请求。',codeSections(
 {title:'调用者需要稳定的结果形状',paragraphs:['查询函数不是一段任意文本生成器。输入说明调用者必须提供什么，输出说明调用者可以依赖什么。QueryInput 的 month 必填，region 可省略；QueryResult 用 ok 区分成功数据与错误。','成功分支始终包含 rows 和 totalCents。rows 为空且 totalCents 为0表示这个查询没有匹配记录；undefined 无法告诉调用者是没数据、忘记返回，还是执行失败。']},
 {title:'类型描述与运行时防线',paragraphs:['TypeScript 在编辑时检查代码，不会替外部 JSON 自动校验。本节保留一个可见的 month 运行时检查；类型断言只帮助表达教学中的输入类型，不能充当校验。第2.4节会换成完整 Zod 校验。','金额使用整数分，rows 保留原始记录。返回值中的0是实际空集求和的结果，不能在任何异常发生时都返回0。'],code:'type QueryResult =\n  | {ok:true; rows:Sale[]; totalCents:number}\n  | {ok:false; code:"invalid_arguments"};'},
 {title:'动手：补齐空集分支',paragraphs:['起点对空数组直接返回 undefined。移除这条分支，让空集也走同一个成功返回。先核对10月华东，再把查询改成12月华东。','验收要求正常两条记录180000分、变更数据900分、空集0分，以及数字 month 在执行前返回 invalid_arguments。每个成功场景都要存在实际 query_sales 调用。']},
 {title:'看懂返回值而不是猜日志',paragraphs:['运行完成只表示代码走到了 return；检查练习才会换输入核对契约。日志写“没有数据”不能替代带 ok 的结构化返回。','后续模型回传会 JSON.stringify 这个结果。保持成功和失败的字段不同，模型才能知道“没查到”和“没查成”。']}
),{reference:ref2,starter:ref2.replace('return {ok:true,rows,totalCents:', 'if (!rows.length) return undefined as unknown as QueryResult;\n  return {ok:true,rows,totalCents:'),failureCode:ref2.replace('return {ok:true,rows,totalCents:', 'if (!rows.length) return undefined as unknown as QueryResult;\n  return {ok:true,rows,totalCents:'),hints:['空数组依然是成功查询，rows应存在。','reduce的初始值用0；成功分支始终返回ok、rows、totalCents。'],checks:[...queryChecks(),{id:'invalid',label:'数字month在执行前被拒绝',data:input({month:202610}),expected:{ok:false,code:'invalid_arguments'},events:noTool}],sampleOutput:'正常：{ok:true,rows:[s5,s6],totalCents:180000}\n空集：{ok:true,rows:[],totalCents:0}'});

const ref3 = `${queryDefinitionCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
const response = await course.model({input:"按提供的条件查询销售记录",tools:[definition]});
const request = response.output.find(item => item.type === "function_call");
if (!request?.arguments) throw new Error("缺少工具参数");
// 这里是执行前防线；JSON Schema 本身不会执行函数或替代校验。
const args = JSON.parse(request.arguments);
if (!args || typeof args !== "object" || Array.isArray(args) || typeof args.month !== "string" || !/^\\d{4}-(0[1-9]|1[0-2])$/.test(args.month) || (args.region !== undefined && !["华东","华南","华北"].includes(args.region)) || Object.keys(args).some(key => !["month","region"].includes(key))) return {ok:false,code:"invalid_arguments"};
return await course.tool("query_sales", args, request.call_id);`;
const schemaEvents = {kind:'model-request' as const,inputTools:[{type:'function',name:'query_sales',parameters:querySchema}]};
const lesson3 = lesson(3,'用 JSON Schema 描述模型可填写的参数','把必填、枚举与额外字段规则传给模型，同时保留执行前校验。',codeSections(
 {title:'Schema 是参数说明书',paragraphs:['parameters 描述一个 object。properties 只列字段类型，required 才决定哪些字段不能缺省；region 的 enum 限定支持的地区；additionalProperties:false 拒绝没有声明的字段。','本课 region 可选，使用 strict:false 的工具定义。供应商严格模式可能要求所有字段必填并用 null 表达缺省，不能把本课形状原样套用成所有供应商的严格模式。']},
 {title:'不要把描述当成执行保障',paragraphs:['模拟响应可以故意给出缺失 month 或额外 executable 字段，用来暴露程序没有防线的问题。即使模型声称遵守 Schema，程序仍应先解析 JSON，再检查形状，最后调用工具。','本节保留一段完整运行时检查供使用，任务集中在 JSON Schema；下一节改为 Zod。Schema和校验必须表达同一边界，否则模型以为合法的调用可能被程序拒绝。'],code:'parameters: {\n  type:"object", properties:{month:{type:"string"},region:{enum:["华东","华南","华北"]}},\n  required:["month"], additionalProperties:false\n}'},
 {title:'动手：补上真正的必填约束',paragraphs:['起点有 properties，却把 required 留为空。补成 month 必填，保留 region 可选、枚举及禁止额外字段。运行后展开第一次模型请求，直接观察实际发出的 parameters。','检查会给出正常、缺月份、未知地区及额外字段四种响应。除正常查询外，都应在产生工具调用之前返回 invalid_arguments。required与enum成员换序不影响检查。']},
 {title:'完成条件与观察范围',paragraphs:['只在最终返回里附一个正确Schema不能通过；可信检查读取宿主记录的模型请求。描述措辞可以调整，Schema关键约束要保留。','默认模拟验收证明你的程序传了契约并拦住错误参数，不证明模型总会生成合法JSON。真实调用可选，仍要保留运行时防线。']}
),{reference:ref3,starter:ref3.replace('"required": [\n      "month"\n    ]','"required": []'),failureCode:ref3.replace('"required": [\n      "month"\n    ]','"required": []'),hints:['properties不会让month自动成为必填字段。','在parameters.required中加入month；region仍只列在properties里。'],simulation:simulation([call('schema','query_sales',{month:'2026-10',region:'华东'})]),checks:[{...queryChecks()[0],events:[...toolEvents('query_sales',east),schemaEvents]},...[
  ['missing','缺失month',{}],['region','未知地区',{month:'2026-10',region:'全国'}],['extra','额外可执行字段',{month:'2026-10',executable:'delete'}],
].map(([id,label,args])=>({id:String(id),label:`${label}在执行前被拒绝`,simulation:simulation([call(String(id),'query_sales',args)]),expected:{ok:false,code:'invalid_arguments'},events:[...noTool,schemaEvents]}))],sampleOutput:'正常参数执行query_sales；缺月份、未知地区、额外字段均返回invalid_arguments。',modelQuality:{criteria:['实际请求是否描述了必填月份和有限地区？','真实模型是否生成合法参数；失败时程序是否仍能安全拒绝？'],examples:[{answer:'{"month":"2026-10","region":"华东"}',assessment:'符合本课Schema，可以继续运行时校验。'},{answer:'{"region":"全国","executable":"refund"}',assessment:'缺少month、地区不支持且多出字段，不能执行。模拟检查不保证真实模型遵循率。'}]}});

const ref4 = `${schemaCode}
${queryHandlerCode}
course.registerTool("query_sales", querySales);
${validationCode}
return await course.tool("query_sales", parsed.data, "validated");`;
const lesson4 = lesson(4,'用 Zod 校验工具参数','使用真实 Zod 在运行时拒绝非法参数，并把问题定位到字段。',codeSections(
 {title:'外部数据首先是 unknown',paragraphs:['JSON.parse 能解析不代表数据符合业务契约。字符串"2026-13"是合法JSON字符串，却不是合法月份；把它断言成 QueryInput 不会改变这个事实。','本环境的 course.z 来自锁定 zod 包的 v3 兼容 API，库代码和类型声明均由同一版本生成。它在 QuickJS 内真实执行，不是模拟的 safeParse，也不开放任意包安装。']},
 {title:'分清 safeParse 的两个分支',paragraphs:['Query 描述 month 的年份月份格式、可选 region 的枚举，以及 strict 对额外字段的限制。safeParse 成功后用 parsed.data，失败时读 error.issues 的 path，提供可定位的字段名。','错误路径为空表示对象本身或额外字段有问题，本课以$表示根对象。校验必须发生在 course.tool 之前；失败后直接返回，不进入查询函数。'],code:'const parsed = Query.safeParse(course.data.args);\nif (!parsed.success) return {ok:false,code:"invalid_arguments",fields:parsed.error.issues.map(issue => issue.path.join(".") || "$")};'},
 {title:'动手：拦住13月',paragraphs:['起点正则只检查两位数字，所以13月也能通过。将月份限制为01～12，保持年份四位与连字符形式。不要把数字强制转换成字符串来掩盖无效输入。','依次核对正常、变更数据、合法空集、13月、数字month、未知地区和额外字段。非法输入时轨迹中不得出现 tool-call，而不是函数执行后再输出“校验失败”。']},
 {title:'校验范围要说清楚',paragraphs:['本课按月份查询，不涉及日历日期，因此不校验某月有多少天。地区只接受课程声明的三项，合法地区在某个月没有记录仍是成功空集。','预期错误字段为month、region或$。真实模型是否会生成正确参数是另一项质量观察；本节确定性验收只证明你真正执行了校验和查询。']}
),{reference:ref4,starter:ref4.replace('(0[1-9]|1[0-2])','\\d{2}'),failureCode:ref4.replace('(0[1-9]|1[0-2])','\\d{2}'),hints:['两位数字不等于合法月份。','月份正则使用(0[1-9]|1[0-2])；失败分支必须在course.tool之前返回。'],checks:[...queryChecks(),...[
 ['month13',{month:'2026-13'},'month'],['number',{month:202610},'month'],['region',{month:'2026-10',region:'全国'},'region'],['extra',{month:'2026-10',extra:true},'$'],
].map(([id,args,field])=>({id:String(id),label:`拒绝${id}且不执行工具`,data:input(args),expected:invalid(String(field)),events:noTool}))],sampleOutput:'合法：180000分。13月：{ok:false,code:"invalid_arguments",fields:["month"]}；工具执行0次。'});


const ref5 = `${schemaCode}
${queryHandlerCode}
const registry: Record<string,(args:QueryInput)=>unknown> = {
  query_sales: querySales,
  sum_sales: args => { const result = querySales(args); return {ok:true,totalCents:result.totalCents}; },
};
const toolName = course.data.name ?? "query_sales";
if (!Object.prototype.hasOwnProperty.call(registry, toolName)) return {ok:false,code:"unknown_tool"};
${validationCode}
for (const [name,handler] of Object.entries(registry)) course.registerTool(name,handler);
return await course.tool(toolName, parsed.data, "dispatch");`;
const lesson5 = lesson(5,'实现工具注册与按名称分发','只把显式注册的函数开放给工具请求，拒绝未知和原型链名称。',codeSections(
 {title:'注册表就是允许调用的清单',paragraphs:['工具列表告诉模型有哪些选择，注册表告诉程序这些选择实际对应哪个函数。这里公开 query_sales 读取记录，sum_sales 只返回同一筛选范围的合计。增加工具必须同时完成定义和注册。','不要把模型给出的名称交给 eval、Function 或全局对象。显式注册把任意文本转成一个有限集合里的选择。未知名称应返回 unknown_tool，而不是偷偷换成第一个工具。']},
 {title:'查自己定义的键',paragraphs:['普通对象的toString、constructor等属性可能来自原型。用Object.prototype.hasOwnProperty.call(registry,name)检查自己的键，才能把它们当作未知工具处理。','course.registerTool把函数留在QuickJS内，course.tool记录本次分发。sum_sales内部复用纯查询函数是普通函数复用；轨迹只宣称实际通过工具入口执行的sum_sales，不虚构一次额外query_sales。'],code:'if (!Object.prototype.hasOwnProperty.call(registry, toolName)) return {ok:false,code:"unknown_tool"};\nfor (const [name,handler] of Object.entries(registry)) course.registerTool(name,handler);'},
 {title:'动手：移除错误的兜底工具',paragraphs:['起点把未知名称悄悄改成query_sales。恢复原始name，先做own-key检查再校验参数并调用。分别把本次name设为query_sales和sum_sales。','验收要求两个正常名称分别返回记录与合计；unknown、constructor、toString都不产生工具调用。数据替换后合计应变成900分。']},
 {title:'观察分发和权限范围',paragraphs:['展开轨迹时，调用名称必须是本次选择的名称；仅返回一个写着工具名的对象不算分发成功。参数错误也不能因工具已注册就跳过校验。','这只是本章的显式函数清单，不是动态插件系统。工具无法因此获得网络、文件或宿主对象访问能力。']}
),{reference:ref5,starter:ref5.replace('const toolName = course.data.name ?? "query_sales";','const requested = course.data.name ?? "query_sales";\nconst toolName = Object.prototype.hasOwnProperty.call(registry,requested) ? requested : "query_sales";'),failureCode:ref5.replace('const toolName = course.data.name ?? "query_sales";','const requested = course.data.name ?? "query_sales";\nconst toolName = Object.prototype.hasOwnProperty.call(registry,requested) ? requested : "query_sales";'),hints:['未知名称是错误，不应自动替换成query_sales。','保留course.data.name，用Object.prototype.hasOwnProperty.call判断；失败时在任何course.tool前返回。'],checks:[queryChecks()[0],{id:'sum',label:'sum_sales分发到聚合函数，返回180000分',data:input(undefined,{name:'sum_sales'}),expected:{ok:true,totalCents:180000},events:toolEvents('sum_sales',{ok:true,totalCents:180000})},{id:'changed-sum',label:'新数据通过sum_sales得到900分',data:input(undefined,{rows:changedRows,name:'sum_sales'}),expected:{ok:true,totalCents:900},events:toolEvents('sum_sales',{ok:true,totalCents:900})},...['unknown','constructor','toString'].map(name=>({id:name,label:`拒绝未注册名称${name}`,data:input(undefined,{name}),expected:{ok:false,code:'unknown_tool'},events:noTool}))],sampleOutput:'query_sales → 两条记录和180000分；sum_sales → 180000分；toString → unknown_tool。'});

const channelSchemaCode = schemaCode.replace('}).strict();','  channel: z.enum(["online", "offline"]).optional(),\n}).strict();');
const ref6 = `${channelSchemaCode}
function filterSales(args: QueryInput) {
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
const lesson6 = lesson(6,'实现销售数据筛选工具','把月份、地区与渠道组合成条件交集，并正确处理省略条件。',codeSections(
 {title:'三个条件共同限定一份数据',paragraphs:['“10月、华东、线上”表示同时满足三项条件，仅保留s5。如果把月份和地区用||连接，就会混入华东其他月份以及10月其他地区，结果即使看起来像金额也不可信。','可选条件省略才表示不限。空字符串不是省略，也不是“所有地区”；Zod会把它当作非法枚举值拒绝。筛选本身不修改原始记录。']},
 {title:'先逐条件判断，再取交集',paragraphs:['month始终比较相等；region和channel各自用“未提供或相等”。三组判断之间使用&&。输出保留完整rows，这样可以核对到底哪些记录被算进去了。','本节用同一份12行课程数据。10月华东不限定渠道应得s5、s6，限定online只得s5。金额按分累加，展示时才换算为元。'],code:'row.month === args.month &&\n(args.region === undefined || row.region === args.region) &&\n(args.channel === undefined || row.channel === args.channel)'},
 {title:'动手：修复OR造成的多算',paragraphs:['起点把两个条件之间的连接符写成||。先运行并观察多出来的ID，再修复组合逻辑。不要靠删除数据或写死s5来修正输出。','检查涵盖三条件交集、省略渠道、省略地区、合法12月空集、替换数据及非法渠道。每项同时核对实际filter_sales返回，防止只修最终显示。']},
 {title:'用记录ID解释结果',paragraphs:['完整ID集合比单看合计更能暴露筛选错误。两组不同记录可能恰好金额相同；一旦rowIds不对，后续聚合和解释都会失去依据。','如果查12月没有记录，成功返回rows:[]和0；不要去掉月份条件“寻找一些结果”，也不需要重试。']}
),{reference:ref6,starter:ref6.replace('row.month === args.month &&','row.month === args.month ||'),failureCode:ref6.replace('row.month === args.month &&','row.month === args.month ||'),data:input({month:'2026-10',region:'华东',channel:'online'}),hints:['列出s5之外出现的记录，找出它们满足了哪一个单独条件。','三组条件之间都使用&&；可选字段内部仍使用“undefined或相等”。'],checks:[{id:'intersection',label:'三条件交集仅返回s5和120000分',expected:onlineEast,events:toolEvents('filter_sales',onlineEast)},...queryChecks('filter_sales').map(rule=>({...rule,data:rule.data??input()})),{id:'all-regions',label:'不限定地区的10月线上返回s5、s7、s9',data:input({month:'2026-10',channel:'online'}),expected:{ok:true,rows:[salesData[4],salesData[6],salesData[8]],totalCents:280000},events:toolEvents('filter_sales',{totalCents:280000})},{id:'channel',label:'未知渠道在执行前被拒绝',data:input({month:'2026-10',channel:'web'}),expected:invalid('channel'),events:noTool}],sampleOutput:'2026-10 / 华东 / online → rows:[s5], totalCents:120000'});

const ref7 = `${schemaCode.replace('  region: z.enum(["华东", "华南", "华北"]).optional(),\n', '')}
function aggregateSales(args:QueryInput) {
  const rows = course.data.rows.filter(row => row.month === args.month);
  const groups = new Map<string,{region:string;amountCents:number;count:number;quantity:number}>();
  for (const row of rows) {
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
 {title:'聚合先回答统计口径',paragraphs:['地区销售额是各地区匹配记录的amountCents之和。count统计记录条数，quantity统计售出件数；这两者不是同一个分母。未经说明就把总额除以quantity并叫“每订单均价”会误导业务。','本节统计某个月所有地区，先过滤月份，再用Map按region分组。只对匹配行累加一次，不能在每个地区重新累加全部销售。']},
 {title:'三个累计值分别更新',paragraphs:['新分组的金额、记录数和件数都从0开始。每读一条记录，amountCents加金额，count加1，quantity加该行件数。最后按金额降序展示，再从分组金额求总额。','10月三个分组为华东180000/2条/18件、华南120000/2条/12件、华北90000/2条/9件，总计390000分。相同金额时用地区名称作为稳定的次排序。'],code:'group.amountCents += row.amountCents;\ngroup.count += 1;\ngroup.quantity += row.quantity;'},
 {title:'动手：修正被混淆的记录数',paragraphs:['起点的count错误地累加quantity。先看10月各组“条数”为什么是18、12、9，再修成每条加1，保留quantity自己的累计。','验收还会换成11月、12月空集和新的小额数据。新数据中华南1000分要排在华东900分前；不能把地区排列或三个地区写死。']},
 {title:'核对汇总不靠模型心算',paragraphs:['展开aggregate_sales返回，确认各组金额相加等于totalCents，所有count相加等于被筛中的记录数。课程数据是可核对输入，计算由你的函数完成。','空月份应返回groups:[]和totalCents:0。没有地区记录时不要虚构三个零金额分组；是否需要补齐地区是另一个业务契约。']}
),{reference:ref7,starter:ref7.replace('group.count += 1;','group.count += row.quantity;'),failureCode:ref7.replace('group.count += 1;','group.count += row.quantity;'),data:input({month:'2026-10'}),hints:['count的单位是“条”，quantity的单位是“件”。','遍历一条记录时count只加1；quantity保留加row.quantity。'],checks:[{id:'october',label:'10月三地区金额、条数和件数正确',expected:octoberGroups,events:toolEvents('aggregate_sales',octoberGroups)},{id:'changed',label:'新数据正确排序并返回总额1900分',data:input({month:'2026-10'},{rows:changedRows}),expected:changedGroups,events:toolEvents('aggregate_sales',changedGroups)},{id:'november',label:'11月仅两个地区，不能硬编码三组',data:input({month:'2026-11'}),expected:{ok:true,groups:[{region:'华东',amountCents:150000,count:1,quantity:15},{region:'华南',amountCents:110000,count:1,quantity:11}],totalCents:260000},events:toolEvents('aggregate_sales',{totalCents:260000})},{id:'empty',label:'12月为空分组且总额为0',data:input({month:'2026-12'}),expected:{ok:true,groups:[],totalCents:0},events:toolEvents('aggregate_sales',{groups:[]})}],sampleOutput:'华东180000分/2条/18件 → 华南120000分/2条/12件 → 华北90000分/2条/9件；总额390000分。'});

const ref8 = `${schemaCode}
${queryHandlerCode.replace('const rows = course.data.rows.filter','if (course.data.readError) throw new Error("read_failed");\n  const rows = course.data.rows.filter')}
course.registerTool("query_sales",querySales);
${validationCode}
try {
  return await course.tool("query_sales",parsed.data,"empty-or-error");
} catch {
  return {ok:false,code:"data_unavailable"};
}`;
const lesson8 = lesson(8,'区分空查询结果与工具执行失败','为零匹配和读取异常保留不同结果，不把失败描述成零销售。',codeSections(
 {title:'没查到和没查成不是一回事',paragraphs:['12月在课程数据中没有匹配记录，查询过程正常完成，所以返回ok:true、rows:[]、totalCents:0。读取数据时抛异常则根本没有取得事实，不能推出销售额为0。','本课data.readError是明确的模拟故障开关；它让你写的查询函数真实抛出read_failed，不访问真实数据服务。正常数据与模拟异常都会经过同一个工具入口。']},
 {title:'在边界把异常变成失败结果',paragraphs:['course.tool会记录工具异常并拒绝Promise。调用侧catch把它转成{ok:false,code:"data_unavailable"}；失败结构没有rows和totalCents，避免下游把它当作正常业务结果。','如果参数不合法，仍应先返回invalid_arguments，不要进入函数再捕获。catch只处理已经尝试读取之后的异常，校验失败和服务失败的处理动作不同。'],code:'try {\n  return await course.tool("query_sales",parsed.data,"empty-or-error");\n} catch {\n  return {ok:false,code:"data_unavailable"};\n}'},
 {title:'动手：撤销catch中的零销售',paragraphs:['起点catch返回成功空集，把read_failed伪装成没有记录。恢复明确失败结果。先运行12月，再把readError改为true，比较两次轨迹。','检查同时覆盖正常180000分、变更900分、成功空集和读取异常。空集有tool-result，读取异常有error；后者不得冒出成功工具结果，也不应自动重试。']},
 {title:'向业务方表达已知事实',paragraphs:['空集可以说“课程数据没有12月匹配记录”，不能据此断言真实业务当月销售为零。服务异常应说“本次读取失败，暂时无法判断”，保留错误供定位。','本节不实现重试策略。反复用相同参数查询成功空集没有价值，把异常改成空集也不算恢复成功。']}
),{reference:ref8,starter:ref8.replace('return {ok:false,code:"data_unavailable"};','return {ok:true,rows:[],totalCents:0};'),failureCode:ref8.replace('return {ok:false,code:"data_unavailable"};','return {ok:true,rows:[],totalCents:0};'),data:input({month:'2026-12',region:'华东'}),hints:['查看catch发生时是否真的获得过数据。','catch只返回ok:false与data_unavailable；把空集保留在正常筛选分支。'],checks:[...queryChecks().map(rule=>({...rule,data:rule.data??input()})),{id:'read-failed',label:'读取异常保留失败，不能返回零销售',data:input(undefined,{readError:true}),expected:{ok:false,code:'data_unavailable'},events:[{kind:'tool-call',label:'query_sales',min:1,max:1},{kind:'error',label:'query_sales 失败'},{kind:'tool-result',min:0,max:0}]}],sampleOutput:'空集：ok:true,rows:[],totalCents:0\n读取异常：ok:false,code:data_unavailable'});


const pairCalls = [call('call_sep','query_sales',{month:'2026-09',region:'华东'}),call('call_oct','query_sales',{month:'2026-10',region:'华东'})];
const pairAnswer = '课程数据中华东9月1500元，10月1800元。';
const pairResult = {answer:pairAnswer,results:[{callId:'call_sep',result:september},{callId:'call_oct',result:east}]};
const ref9 = `${queryDefinitionCode}
${schemaCode}
${queryHandlerCode}
course.registerTool("query_sales",querySales);
${modelRoundCode('query_sales')}`;
const lesson9 = lesson(9,'用调用标识关联请求与工具结果','用每次调用的 call_id 配对工具结果，避免同名工具的两次查询串线。',codeSections(
 {title:'工具名表示能力，call_id表示这一次',paragraphs:['同一轮可能调用两次query_sales：一次查9月，一次查10月。name完全相同，call_id却分别为call_sep和call_oct。如果把名称当标识，两份结果就失去了唯一对应关系。','function_call_output必须带回原始调用的call_id和字符串化结果。返回顺序、函数名甚至参数相同都不能取代这个标识。']},
 {title:'在处理调用时立即保留原ID',paragraphs:['遍历模型输出，拿到item后，把item.call_id同时传给course.tool并写入回传项。不要根据结果数组下标猜测原调用，也不要重新生成ID。','下一次模型输入同时包含原response.output和所有function_call_output。保留原调用项能让模型知道这份数据是在回答哪个参数请求。'],code:'const result = await course.tool(item.name,parsed.data,item.call_id);\noutputs.push({type:"function_call_output",call_id:item.call_id,output:JSON.stringify(result)});'},
 {title:'动手：修正被替换成名称的ID',paragraphs:['起点在回传项中用了item.name。恢复item.call_id，然后在第二次模型请求中找call_sep和call_oct。9月应配150000分，10月应配180000分。','检查包含调用排列颠倒和数据替换。即使10月先出现，也应带call_oct；新的9月数据只有t4，应是3000分，不能继续返回旧月份金额。']},
 {title:'从宿主记录核对真正回传',paragraphs:['打印两个正确ID或在最终对象里声明成功不能证明模型收到了配对结果。本课检查第二次实际model-request的input项，并检查工具输出。','模拟末轮文字不会因为你写错ID而自动变差，所以只看最终答复很容易漏错。真实模型回答质量另看清单；本课首先检查数据流是否正确。']}
),{reference:ref9,starter:ref9.replace('call_id:item.call_id,output:JSON.stringify(result)','call_id:item.name,output:JSON.stringify(result)'),failureCode:ref9.replace('call_id:item.call_id,output:JSON.stringify(result)','call_id:item.name,output:JSON.stringify(result)'),hints:['query_sales是能力名称，同名调用不能共用它做ID。','回传项的call_id直接使用当前item.call_id；不要由name或数组序号构造。'],simulation:simulation(pairCalls,pairAnswer),checks:[{id:'pair',label:'同名两次查询按call_sep和call_oct正确回传',expected:pairResult,events:[...modelEvidence(pairCalls,[september,east],'query_sales'),{kind:'tool-call',label:'query_sales',min:2,max:2},{kind:'tool-result',output:september},{kind:'tool-result',output:east}]},{id:'reversed',label:'调用顺序颠倒仍按原ID配对',simulation:simulation([...pairCalls].reverse(),pairAnswer),expected:{answer:pairAnswer,results:[...pairResult.results].reverse()},events:modelEvidence([...pairCalls].reverse(),[east,september])},{id:'changed',label:'新数据正确回传9月3000分和10月900分',data:input(undefined,{rows:changedRows}),simulation:simulation(pairCalls,'新数据中华东9月30元，10月9元。'),expected:{answer:'新数据中华东9月30元，10月9元。',results:[{callId:'call_sep',result:{ok:true,rows:[changedRows[3]],totalCents:3000}},{callId:'call_oct',result:changedEast}]},events:modelEvidence(pairCalls,[{ok:true,rows:[changedRows[3]],totalCents:3000},changedEast])}],sampleOutput:'call_sep → 150000分；call_oct → 180000分；两份function_call_output使用各自原ID。',modelQuality:{criteria:['9月与10月是否对应正确金额和来源？','两次工具请求是否都给出同一地区，比较口径是否一致？','答案是否说明数据来自课程模拟样例？'],examples:[{answer:pairAnswer,assessment:'在原始数据上月份与金额配对正确；替换数据时同样应以当次工具结果人工核对答复。'},{answer:'华东9月1800元，10月1500元。',assessment:'不满足：把两个同名调用的结果对调。模拟末轮文字不会自动根据工具数据重写，不能拿固定答复证明模型质量。'}]}});

const multiCalls = [call('east_query','query_sales',{month:'2026-10',region:'华东'}),call('south_query','query_sales',{month:'2026-10',region:'华南'})];
const multiMessage = {type:'message',role:'assistant',content:[{type:'output_text',text:'先查询两个地区。'}]};
const multiAnswer = '课程10月华东1800元，华南1200元。';
const ref10 = `${queryDefinitionCode}
${schemaCode}
${queryHandlerCode.replace('const rows = course.data.rows.filter','if (course.data.failRegion === args.region) throw new Error("read_failed");\n  const rows = course.data.rows.filter')}
course.registerTool("query_sales",querySales);
${modelRoundCode('query_sales')}`;
const partialFailure = {ok:false,code:'data_unavailable'};
const lesson10 = lesson(10,'处理一轮响应中的多个工具调用','处理一轮的全部工具请求，保留其他输出项和每项成功或失败结果。',codeSections(
 {title:'output不是一个工具对象',paragraphs:['模型output是项目数组，可以包含解释消息和多项function_call。取output[0]可能取到消息；只处理第一个function_call会遗漏其他请求。识别type，再遍历所有调用。','本节模拟一条解释消息和华东、华南两个查询。选择顺序执行即可满足本课；并行会增加取消和部分失败处理的负担，本课不要求并行。']},
 {title:'每项都要有明确结果',paragraphs:['把校验与try/catch放在单次调用内部。一项读取失败时，另一项成功结果仍应保留；失败项回传ok:false和错误码，而不是让整个数组消失。','处理完全部调用后才发下一次模型请求。原始response.output整体保留，再附上各自call_id的结果；消息项不执行，也不随手丢掉。'],code:'for (const item of response.output) {\n  if (item.type !== "function_call") continue;\n  // 每个调用分别校验、执行、捕获，再收集结果。\n}'},
 {title:'动手：从一项扩展为全部调用',paragraphs:['起点用slice(0,1)只处理第一个工具请求。改为遍历完整output并按type跳过消息。查看第二次模型请求，必须同时出现east_query和south_query的结果。','验收包含完整两项、华南读取故障、华东无匹配数据。部分失败时华东180000分仍可回看，华南保持data_unavailable，不能被说成0分。']},
 {title:'完成与质量分开观察',paragraphs:['事件检查确认两个工具都被处理、解释消息保留、每个结果真实回传。模拟末轮文案是固定样例，真正模型能否准确表达部分失败要另做真实调用观察。','如果本节修改和阅读超过10分钟，可以先完成顺序成功路径，再回到单项catch；课程不会用增加并发来代替正确的数据配对。']}
),{reference:ref10,starter:ref10.replace('for (const item of response.output)','for (const item of response.output.filter(item => item.type === "function_call").slice(0,1))'),failureCode:ref10.replace('for (const item of response.output)','for (const item of response.output.filter(item => item.type === "function_call").slice(0,1))'),hints:['不要在选择工具项目后再slice(0,1)。','遍历全部response.output，逐项处理function_call；在循环外请求最终回答。'],simulation:simulation(multiCalls,multiAnswer,[multiMessage]),checks:[{id:'all-calls',label:'两地区都执行并保留原消息与配对结果',expected:{answer:multiAnswer,results:[{callId:'east_query',result:east},{callId:'south_query',result:south}]},events:[...modelEvidence(multiCalls,[east,south]),{kind:'model-request',inputItems:[multiMessage]},{kind:'tool-call',label:'query_sales',min:2,max:2}]},{id:'partial-failure',label:'华南失败时保留华东成功结果和明确错误',data:input(undefined,{failRegion:'华南'}),simulation:simulation(multiCalls,'华东1800元；华南读取失败，暂时无法判断。',[multiMessage]),expected:{answer:'华东1800元；华南读取失败，暂时无法判断。',results:[{callId:'east_query',result:east},{callId:'south_query',result:partialFailure}]},events:[...modelEvidence(multiCalls,[east,partialFailure]),{kind:'tool-result',output:east},{kind:'error',label:'query_sales 失败'},{kind:'tool-call',min:2,max:2}]},{id:'one-empty',label:'一地区空集仍给两次调用各自结果',simulation:simulation([call('east_query','query_sales',{month:'2026-12',region:'华东'}),multiCalls[1]],'华东12月无匹配；华南10月1200元。',[multiMessage]),expected:{answer:'华东12月无匹配；华南10月1200元。',results:[{callId:'east_query',result:empty},{callId:'south_query',result:south}]},events:modelEvidence([call('east_query','query_sales',{month:'2026-12',region:'华东'}),multiCalls[1]],[empty,south])}],sampleOutput:'east_query → 180000分；south_query → 120000分。故障样例保留华东结果，华南返回data_unavailable。',modelQuality:{criteria:['回答是否覆盖两个请求且不遗漏失败项？','是否把读取失败与成功空集分开表述？','是否只比较同一期间与单位的数据？'],examples:[{answer:'10月华东销售额1800元；华南本次读取失败，暂时无法比较。',assessment:'满足：保留已有事实，并明确缺失数据的原因。'},{answer:'华东1800元，华南0元，所以华东领先。',assessment:'不满足：把读取失败转成0并做无依据比较。'}]}});

const evidenceHandler = `function sumSales(args:QueryInput) {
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
const lesson11 = lesson(11,'为工具结果附带数据依据','让聚合结果携带来源记录、筛选条件、数据集与金额单位，并真实回传给模型。',codeSections(
 {title:'一个金额不足以复核结论',paragraphs:['180000本身没有说明单位、时间和地区，也无法判断取了哪些记录。一个可复核的工具结果应保留dataset、rowIds、filters、unit，和由这些记录计算出的totalCents。','dataset固定为course-sales-v1，标明这份课程模拟数据。rowIds必须来自当前筛选出来的行，不能把正确金额配上另一组看似存在的ID。']},
 {title:'让来源与计算使用同一批行',paragraphs:['先把筛选结果保存为rows，求和与提取ID都从rows派生。filters保留经过校验的实际条件；unit明确为分。这样更换输入数据后，金额和来源会一起改变。','仅把依据打印到控制台不够。序列化完整结果放进function_call_output，下一次模型请求才真正获得可引用的来源。'],code:'return {\n  totalCents:rows.reduce((sum,row) => sum + row.amountCents,0),\n  rowIds:rows.map(row => row.id), filters:args, dataset:"course-sales-v1", unit:"分"\n};'},
 {title:'动手：修复金额正确但来源错误',paragraphs:['起点返回180000分，却把rowIds写死为s7、s8。找出这两条实际属于哪个地区，再改成从筛选结果提取ID。','验收核对原数据s5/s6、新数据t1/t2和成功空集。每次工具结果与模型回传都要携带对应依据，不能只在最终返回里补一个正确来源。']},
 {title:'把数据依据用于回答',paragraphs:['业务回答可把180000分换算为1800元，并引用s5、s6；不必把每个字段都原样贴给用户，但需保留来源和统计范围。没有比较月份时不生成增长率。','模拟检查能确认数据链与来源对应，不能确认真实模型引用是否可靠。下方好坏样例用来人工核对单位、范围和来源。']}
),{reference:ref11,starter:ref11.replace('rowIds:rows.map(row => row.id)','rowIds:["s7","s8"]'),failureCode:ref11.replace('rowIds:rows.map(row => row.id)','rowIds:["s7","s8"]'),hints:['rowIds和totalCents应来自同一个rows。','把固定数组改成rows.map(row=>row.id)，并将完整结果回传模型。'],simulation:simulation([evidenceCall],'10月华东1800元，来源为课程数据s5、s6。'),checks:[{id:'evidence',label:'金额180000分与s5/s6依据一致并回传',expected:{answer:'10月华东1800元，来源为课程数据s5、s6。',results:[{callId:'evidence',result:evidenceEast}]},events:[...toolEvents('sum_sales',evidenceEast),...modelEvidence([evidenceCall],[evidenceEast],'sum_sales')]},{id:'changed',label:'更换数据后金额和来源共同更新',data:input(undefined,{rows:changedRows}),simulation:simulation([evidenceCall],'10月华东9元，来源为t1、t2。'),expected:{answer:'10月华东9元，来源为t1、t2。',results:[{callId:'evidence',result:evidenceChanged}]},events:[...toolEvents('sum_sales',evidenceChanged),...modelEvidence([evidenceCall],[evidenceChanged])]},{id:'empty',label:'空集仍保留条件、单位和空来源',data:input({month:'2026-12',region:'华东'}),simulation:simulation([call('evidence','sum_sales',{month:'2026-12',region:'华东'})],'课程数据没有12月华东匹配记录。'),expected:{answer:'课程数据没有12月华东匹配记录。',results:[{callId:'evidence',result:evidenceEmpty}]},events:[...toolEvents('sum_sales',evidenceEmpty),...modelEvidence([call('evidence','sum_sales',{month:'2026-12',region:'华东'})],[evidenceEmpty])]}],sampleOutput:'totalCents:180000，rowIds:[s5,s6]，filters:{month:2026-10,region:华东}，dataset:course-sales-v1，unit:分',modelQuality:provenanceQuality});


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
 {title:'新需求：一次得到各地区排名',paragraphs:['业务方不再只问一个地区，而是要查看某个月所有出现过的地区，并按销售额排序。新增sales_by_region，输入month，可选region限定范围；输出每组金额、记录数和来源ID，以及总计、数据集、筛选条件与单位。','这是新的函数能力。只把工具描述改成“地区排名”，或者继续调用旧的宿主query_sales，并不能完成你自己的分组实现。']},
 {title:'从完整阶段起点接入',paragraphs:['起点包含工具定义、真实Zod校验、显式注册、有界循环、按call_id回传和错误分支。它不依赖你保存的第1章代码；你只需补完salesByRegion中的筛选与分组，不必重新搭建运行器。','循环最多4轮，宿主还另有请求和步数预算。每轮处理全部调用，保留工具输出，再请求模型。没有function_call时返回最终答案；到达4轮时明确抛出终止原因。'],code:'course.registerTool("sales_by_region",salesByRegion);\n// 函数内：筛选 → 按region分组 → 累计金额/记录ID → 排序 → 返回依据。'},
 {title:'动手：补完真实聚合函数',paragraphs:['起点函数留空分组，完整循环仍可运行却无法满足业务要求。使用Map为每个实际出现的地区建立累计项，把row.id只加入所属地区，然后按金额降序排序。','验收先看10月180000/120000/90000，再迁移到11月只有华东和华南；替换数据后华南应排第一。所有分组必须有自己的rowIds，分组金额之和等于totalCents。']},
 {title:'完成条件不只是最后一行文字',paragraphs:['可信检查要求sales_by_region真实调用、工具返回包含正确新数据，以及下一次模型输入包含对应call_id和完整结果。直接返回写死排名或绕过工具入口调用函数都不能通过。','默认模拟末轮答复是预置样例；它帮助观察循环结束，不是模型排名能力的证据。真实模型选做时按专属清单核对单位、排序、来源与缺失地区。']}
),{reference:ref12,starter:ref12.replace(aggregateHandlerCode,`function salesByRegion(args:QueryInput) {
  // TODO：筛选月份，按地区累计金额、条数和来源，再按金额排序。
  return {ok:true,groups:[],totalCents:0,dataset:"course-sales-v1",filters:args,unit:"分"};
}`),failureCode:ref12.replace('course.registerTool("sales_by_region",salesByRegion);','course.registerTool("query_sales",salesByRegion);'),data:input({month:'2026-10'}),hints:['先构造匹配月份的selected；Map键是region，每条记录只进入一个分组。','每组保留amountCents、count、rowIds；用排序后的groups计算总额，保留dataset、filters、unit；最后检查注册名。'],simulation:simulation([rankCall],rankAnswer),checks:[{id:'rank',label:'新工具返回三个地区排名、总额和各组依据',expected:{answer:rankAnswer,results:[{callId:'region-rank',result:rankOctober}]},events:modelEvidence([rankCall],[rankOctober],'sales_by_region')},{id:'november',label:'迁移到11月只返回实际两个地区',data:input({month:'2026-11'}),simulation:simulation([call('region-rank','sales_by_region',{month:'2026-11'})],'11月华东1500元、华南1100元，总计2600元。'),expected:{answer:'11月华东1500元、华南1100元，总计2600元。',results:[{callId:'region-rank',result:rankNovember}]},events:modelEvidence([call('region-rank','sales_by_region',{month:'2026-11'})],[rankNovember])},{id:'changed-rank',label:'替换数据后华南第一，总计1900分且来源更新',data:input({month:'2026-10'},{rows:changedRows}),simulation:simulation([rankCall],'新数据中华南10元、华东9元，总计19元。'),expected:{answer:'新数据中华南10元、华东9元，总计19元。',results:[{callId:'region-rank',result:rankChanged}]},events:modelEvidence([rankCall],[rankChanged])}],sampleOutput:'sales_by_region → 华东180000分[s5,s6]、华南120000分[s7,s8]、华北90000分[s9,s10]；totalCents:390000。',modelQuality:{criteria:['是否按当次工具金额正确排列地区，并把分换算为元？','是否只返回数据中出现的地区，不把缺失地区补成真实零销售？','每个地区是否能由该组rowIds复核，总额是否一致？'],examples:[{answer:rankAnswer+' 来源分别为s5/s6、s7/s8、s9/s10。',assessment:'符合10月原数据：排序、单位和各组来源一致。'},{answer:'11月华东1500元、华南1100元、华北0元，华北业绩最差。',assessment:'不满足：11月没有华北记录，不能把缺失记录解释成真实零销售并评价业绩。'}]}});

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
const lesson13 = lesson(13,'阶段挑战：验证参数错误与无匹配数据','用正常、空集、非法参数与读取异常四类案例检验地区工具，不混淆执行是否发生。',codeSections(
 {title:'用边界案例检查你的工具',paragraphs:['业务方先问10月华东，再问尚无记录的12月华东，随后误写13月或不存在的地区“全国”。这些输入看起来都可能没有结果，但原因不同：正常数据、合法空集和非法请求必须区分。','第四种情况是数据读取抛出read_failed。工具已经尝试执行但未取得数据，与执行前校验失败不同。你的处理策略应由实际原因决定，不能统一回复“暂无数据”。']},
 {title:'起点提供循环，修复两道边界',paragraphs:['本节起点独立提供完整地区工具、注册和4轮上限循环。故意留下两处问题：month只检查两位数字；catch把读取异常包装成成功空分组。修好它们，保留已有配对和依据。','safeParse失败要返回invalid_arguments和字段路径，且不调用course.tool。合法12月必须执行一次工具并返回成功空组。读取异常也执行一次，但保留error事件，并给模型明确data_unavailable。'],code:'// 参数错误：工具调用0次\nconst argumentError = {ok:false,code:"invalid_arguments",fields:["month"]};\n// 成功空集：工具调用1次，有tool-result\nconst noMatches = {ok:true,groups:[],totalCents:0,dataset:"course-sales-v1",filters:{month:"2026-12",region:"华东"},unit:"分"};\n// 读取异常：工具调用1次，有error\nconst readError = {ok:false,code:"data_unavailable"};'},
 {title:'动手：完成一张四路径验收表',paragraphs:['先检查正常10月180000分，再看12月空集；修复13月与未知地区的执行前拦截，最后注入readError:true并确认它不再返回0分。检查还包括缺月份、额外字段和不可解析的JSON。','不能用自报handlerCalls:0作为证据。检查器读取实际tool-call、tool-result、error，以及下一次模型请求中回传的错误内容。预期错误被正确处理后整次程序可以正常完成，但仍保留该工具的失败轨迹。']},
 {title:'何时终止，何时修正',paragraphs:['参数错误应修正参数；成功空集应解释范围，没有必要重复查询；读取异常应说明暂时无法判断。自动多次重试不是本节要求，不能用重试掩盖原因。','默认模拟响应只验证你能把四条路径交给下一轮模型。真实模型是否给出准确、克制的解释需要单独核对；没有真实调用时不要标成模型质量已通过。']}
),{reference:ref13,starter:ref13.replace(schemaCode,schemaCode.replace('(0[1-9]|1[0-2])','\\d{2}')).replace('catch { result = {ok:false,code:"data_unavailable"}; }','catch { result = {ok:true,groups:[],totalCents:0}; }'),failureCode:ref13.replace(schemaCode,schemaCode.replace('(0[1-9]|1[0-2])','\\d{2}')).replace('catch { result = {ok:false,code:"data_unavailable"}; }','catch { result = {ok:true,groups:[],totalCents:0}; }'),hints:['先看错误输入是否出现tool-call；如果出现，修safeParse前的月份约束。','把month限制为01～12；catch只能返回data_unavailable，合法空组仍由salesByRegion正常产生。最后逐一核对模型回传ID和错误内容。'],simulation:simulation([challengeCall(normalArgs)],normalChallengeAnswer),checks:[{id:'normal',label:'正常10月华东真实执行并回传180000分及来源',expected:{answer:normalChallengeAnswer,results:[{callId:'boundary',result:rankEast}]},events:modelEvidence([challengeCall(normalArgs)],[rankEast],'sales_by_region')},{id:'empty',label:'合法12月只执行一次并返回成功空集',data:input({month:'2026-12',region:'华东'}),simulation:simulation([challengeCall({month:'2026-12',region:'华东'})],'课程数据没有12月华东记录。'),expected:{answer:'课程数据没有12月华东记录。',results:[{callId:'boundary',result:rankEmpty}]},events:modelEvidence([challengeCall({month:'2026-12',region:'华东'})],[rankEmpty])},...[
 ['month13',{month:'2026-13',region:'华东'},'month'],['region',{month:'2026-10',region:'全国'},'region'],['missing',{region:'华东'},'month'],['extra',{month:'2026-10',unsafe:true},'$'],
].map(([id,args,field])=>({id:String(id),label:`${id}在执行前拦截并回传字段错误`,data:input(args),simulation:simulation([challengeCall(args)],'请修正查询参数。'),expected:{answer:'请修正查询参数。',results:[{callId:'boundary',result:invalid(String(field))}]},events:[...noTool,...modelEvidence([challengeCall(args)],[invalid(String(field))])]})),{id:'bad-json',label:'不可解析JSON在工具执行前反馈根对象错误',simulation:simulation([{...challengeCall(normalArgs),arguments:'{"month":'}],'参数JSON无法解析，请修正。'),expected:{answer:'参数JSON无法解析，请修正。',results:[{callId:'boundary',result:invalid('$')}]},events:[...noTool,...modelEvidence([{...challengeCall(normalArgs),arguments:'{"month":'}],[invalid('$')])]},{id:'read-failed',label:'读取异常只尝试一次并回传data_unavailable',data:input(normalArgs,{readError:true}),simulation:simulation([challengeCall(normalArgs)],'本次读取失败，暂时无法判断销售额。'),expected:{answer:'本次读取失败，暂时无法判断销售额。',results:[{callId:'boundary',result:partialFailure}]},events:[...modelEvidence([challengeCall(normalArgs)],[partialFailure]),{kind:'tool-result',min:0,max:0}]}],sampleOutput:'正常→180000分；12月→成功空组；13月/未知地区→invalid_arguments且工具0次；读取异常→data_unavailable且保留error。',modelQuality:{criteria:['正常、无匹配、参数错误和读取异常是否用不同含义表达？','参数问题是否指出month或region，而不是要求无意义重试？','读取失败是否明确无法判断金额，且不编造为零？'],examples:[{answer:'课程数据没有12月华东匹配记录；13月不是合法月份，请先修正month。',assessment:'满足：区分成功空集和参数错误，不重复执行无效请求。'},{answer:'13月华东销售为0；数据读取失败也说明没有销售。',assessment:'不满足：把非法输入与读取异常都说成业务事实。'}]}});

export const chapterTwoLessons = [lesson1,lesson2,lesson3,lesson4,lesson5,lesson6,lesson7,lesson8,lesson9,lesson10,lesson11,lesson12,lesson13];
