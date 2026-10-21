import type { EventRequirement, Exercise, ExerciseCheck, Lesson, LessonSection, ModelQuality } from './types';
import type { FunctionCall, Simulation } from '../execution/types';
import { executionDeclarations, salesData } from './sales-data';
import { zodDeclarations } from '../execution/generated/zod-declarations';

export const toolDeclarations = zodDeclarations + `
interface Sale { id:string;month:string;region:string;channel:string;product:string;amountCents:number;quantity:number }
` + executionDeclarations.replace('data: any;', `data: {rows:Sale[];args:unknown;name?:string;readError?:boolean;failRegion?:string};
 z: typeof import("zod/v3").z;
 registerTool<T>(name:string,handler:(args:T)=>unknown | Promise<unknown>):void;`);

export const querySchema = {
  type:'object', properties:{month:{type:'string',pattern:'^\\d{4}-(0[1-9]|1[0-2])$'},region:{type:'string',enum:['华东','华南','华北']}},
  required:['month'], additionalProperties:false,
};
export const queryDefinition = {type:'function',name:'query_sales',description:'只读查询课程销售记录；month为YYYY-MM，region可选；金额单位为分，不支持修改订单或退款。',parameters:querySchema,strict:false};
export const regionDefinition = {type:'function',name:'sales_by_region',description:'按月份汇总课程数据中的各地区销售额，返回按金额降序排列的分组、记录ID和筛选条件；单位为分。',parameters:querySchema,strict:false};
export const queryDefinitionCode = `// 这份说明传给模型；同名函数还需要注册后才能执行。
const definition = ${JSON.stringify(queryDefinition,null,2)};`;
export const regionDefinitionCode = `// 这份说明传给模型；同名函数还需要注册后才能执行。
const definition = ${JSON.stringify(regionDefinition,null,2)};`;
export const schemaCode = `const z = course.z;
// course.z 已提供 Zod 的 v3 兼容 API，无需在练习中安装依赖。
// 先声明参数允许的格式，执行工具前再用这份规则检查。
const Query = z.object({
  month: z.string().regex(/^\\d{4}-(0[1-9]|1[0-2])$/),
  region: z.enum(["华东", "华南", "华北"]).optional(),
}).strict();
type QueryInput = ReturnType<typeof Query.parse>;`;
export const validationCode = `// 校验通过才使用 parsed.data；失败时返回字段位置。
const parsed = Query.safeParse(course.data.args);
if (!parsed.success) {
  return { ok: false, code: "invalid_arguments", fields: parsed.error.issues.map(issue => issue.path.join(".") || "$") };
}`;
export const queryHandlerCode = `// 查询只读取课程记录，返回行与合计应来自同一批数据。
function querySales(args: {month:string;region?:string}) {
  const rows = course.data.rows.filter(row => row.month === args.month && (args.region === undefined || row.region === args.region));
  return { ok: true, rows, totalCents: rows.reduce((sum, row) => sum + row.amountCents, 0) };
}`;
export const aggregateHandlerCode = `// 按地区分别累计，来源编号也归入对应的地区。
function salesByRegion(args: QueryInput) {
  if (course.data.readError) throw new Error("read_failed");
  const selected = course.data.rows.filter(row => row.month === args.month && (args.region === undefined || row.region === args.region));
  const grouped = new Map<string, {region:string;amountCents:number;count:number;rowIds:string[]}>();
  for (const row of selected) {
    const group = grouped.get(row.region) ?? {region:row.region,amountCents:0,count:0,rowIds:[]};
    group.amountCents += row.amountCents;
    group.count += 1;
    group.rowIds.push(row.id);
    grouped.set(row.region, group);
  }
  const groups = [...grouped.values()].sort((a,b) => b.amountCents - a.amountCents || a.region.localeCompare(b.region));
  return {ok:true,groups,totalCents:groups.reduce((sum,group) => sum + group.amountCents,0),dataset:"course-sales-v1",filters:args,unit:"分"};
}`;
export const input = (args: unknown = {month:'2026-10',region:'华东'}, extra: Record<string, unknown> = {}) => ({rows:salesData,args,...extra});
export const changedRows = [
  {id:'t1',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:700,quantity:2},
  {id:'t2',month:'2026-10',region:'华东',channel:'offline',product:'B',amountCents:200,quantity:1},
  {id:'t3',month:'2026-10',region:'华南',channel:'online',product:'C',amountCents:1000,quantity:5},
  {id:'t4',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:3000,quantity:3},
];
export const east = {ok:true,rows:[salesData[4],salesData[5]],totalCents:180000};
export const south = {ok:true,rows:[salesData[6],salesData[7]],totalCents:120000};
export const september = {ok:true,rows:[salesData[0],salesData[1]],totalCents:150000};
export const changedEast = {ok:true,rows:[changedRows[0],changedRows[1]],totalCents:900};
export const empty = {ok:true,rows:[],totalCents:0};
export const invalid = (field = 'month') => ({ok:false,code:'invalid_arguments',fields:[field]});
export const toolEvents = (name: string, output?: unknown, args?: unknown): EventRequirement[] => [
  {kind:'tool-call',label:name,input:args,min:1,max:1},
  {kind:'tool-result',label:`${name} 返回`,output,min:1,max:1},
];
export const noTool: EventRequirement[] = [{kind:'tool-call',min:0,max:0}];
export const call = (call_id:string, name:string, args:unknown): FunctionCall => ({type:'function_call',call_id,name,arguments:JSON.stringify(args)});
export function simulation(calls: FunctionCall[], answer = '已读取课程数据。', otherItems: object[] = []): Simulation {
  return {modelResponses:[{response:{output_text:'',output:[...otherItems,...calls] as FunctionCall[]},delayMs:0},{response:{output_text:answer,output:[]},delayMs:0}]};
}
export const outputItem = (callId:string, result:unknown) => ({type:'function_call_output',call_id:callId,output:JSON.stringify(result)});
export const modelEvidence = (calls:FunctionCall[], results:unknown[], toolName?:string): EventRequirement[] => [
  {kind:'model-request',inputItems:[...calls,...calls.map((item,index)=>outputItem(item.call_id,results[index]))],min:1,max:1},
  ...(toolName ? [{kind:'model-request' as const,inputTools:[{type:'function',name:toolName}],min:1}] : []),
  ...calls.flatMap((item,index):EventRequirement[] => {
    const result = results[index] as {ok?:boolean;code?:string};
    if (result.ok === true) return toolEvents(item.name,result,JSON.parse(item.arguments));
    if (result.code === 'data_unavailable') return [{kind:'tool-call',label:item.name,input:JSON.parse(item.arguments),min:1,max:1},{kind:'error',label:`${item.name} 失败`,min:1,max:1}];
    return [];
  }),
];
export const codeSections = (principle:LessonSection, change:LessonSection, exercise:LessonSection, observe:LessonSection):LessonSection[] => [principle,change,exercise,observe];
const lessonPrerequisites = [
  [
    "已完成 1.3、1.5、1.6，能读取调用并回传结果"
  ],
  [
    "理解 2.1 的工具名称与函数对应关系"
  ],
  [
    "理解 2.2 的输入字段与返回结构"
  ],
  [
    "理解 2.3 的参数说明，以及 0.9 的运行时字段检查"
  ],
  [
    "已完成 2.1、2.4，能注册一个函数并校验参数"
  ],
  [
    "已完成 2.4、2.5；能阅读 TypeScript 数组筛选"
  ],
  [
    "已完成 2.6 的筛选；能阅读 Map 和数值累加"
  ],
  [
    "理解 2.2 的成功返回结构和 2.6 的无匹配结果"
  ],
  [
    "能按 1.6 回传工具结果；已完成 2.4、2.8 的校验和错误处理"
  ],
  [
    "已完成 2.9，能逐项配对；理解 2.8 的失败结果"
  ],
  [
    "已完成 2.6、2.7、2.9，能汇总并回传查询结果"
  ],
  [
    "已完成 1.7、2.4～2.7、2.9～2.11；起点已提供完整循环"
  ],
  [
    "已完成 2.4、2.8 和 2.12；能区分校验失败与无匹配记录"
  ]
];
export function lesson(order:number,title:string,objective:string,sections:LessonSection[],exercise:Partial<Exercise> & Pick<Exercise,'reference'|'starter'|'failureCode'|'hints'|'checks'|'sampleOutput'>):Lesson {
  return {id:`2.${order}`,chapterId:'2',order,title,objective,prerequisites:lessonPrerequisites[order-1],minutes:order>=12?20:10,status:'published',version:'1',sections,
    exercise:{version:"1.1",checksVersion:'1',declarations:toolDeclarations,data:input(),dataLabel:'课程销售记录与本次查询',budget:{timeMs:5000,outputChars:28000,memoryBytes:24*1024*1024,maxSteps:12,maxRequests:4,maxOutputTokens:4000},...exercise}};
}
export function queryChecks(name='query_sales'):ExerciseCheck[] {
  return [
    {id:'normal',label:"10 月华东两条记录，合计 180000 分",expected:east,events:toolEvents(name,east)},
    {id:'changed',label:"替换记录后合计 900 分，来源为 t1 和 t2",data:input(undefined,{rows:changedRows}),expected:changedEast,events:toolEvents(name,changedEast)},
    {id:'empty',label:"合法 12 月查询返回成功空集",data:input({month:'2026-12',region:'华东'}),expected:empty,events:toolEvents(name,empty)},
  ];
}
export const provenanceQuality:ModelQuality = {
  criteria:['答案金额是否与本次工具的 amountCents / totalCents 一致，并正确将分换算为元？','是否说明月份、地区、来源为课程模拟数据，且引用对应 rowIds？','无匹配或读取失败时是否保留不同含义，避免编造增长或缺失地区？'],
  examples:[{answer:'2026年10月华东销售额为1800元，来自课程模拟数据 course-sales-v1 的 s5、s6，两条记录合计180000分。',assessment:'满足：单位、范围与可核对来源都保留。'}, {answer:'华东收入18万元，增长50%，数据已确认来自生产。',assessment:'未满足：分换元出错，没有可比期间，且把课程模拟数据说成生产事实。'}],
};

/** The complete source is displayed in each exercise; shared strings do not hide learner logic. */
export function modelRoundCode(toolName:string) {
  return `// 取得模型建议后，仍需检查工具名、参数和调用编号。
const response = await course.model({input:"按查询条件读取课程销售数据：" + JSON.stringify(course.data.args),tools:[definition]});
const outputs: {type:string;call_id:string;output:string}[] = [];
// 收集每次调用的结果，包含成功数据或明确的失败原因。
const results: {callId:string;result:unknown}[] = [];
for (const item of response.output) {
  if (item.type !== "function_call") continue;
  if (!item.call_id || !item.name || !item.arguments) throw new Error("调用缺少字段");
  let result: unknown;
  if (item.name !== "${toolName}") result = {ok:false,code:"unknown_tool"};
  else {
    let raw: unknown;
    try { raw = JSON.parse(item.arguments); } catch { raw = null; }
    const parsed = Query.safeParse(raw);
    if (!parsed.success) result = {ok:false,code:"invalid_arguments",fields:parsed.error.issues.map(issue => issue.path.join(".") || "$")};
    else {
      try { result = await course.tool(item.name,parsed.data,item.call_id); }
      catch { result = {ok:false,code:"data_unavailable"}; }
    }
  }
  results.push({callId:item.call_id,result});
  outputs.push({type:"function_call_output",call_id:item.call_id,output:JSON.stringify(result)});
}
const final = await course.model({input:[...response.output,...outputs],tools:[definition]});
return {answer:final.output_text,results};`;
}
export const boundedRegionLoop = `const conversationItems: unknown[] = [{role:"user",content:"查询各地区销售情况，条件：" + JSON.stringify(course.data.args)}];
// 收集每次调用的结果，包含成功数据或明确的失败原因。
const results: {callId:string;result:unknown}[] = [];
for (let step = 0; step < 4; step++) {
  const response = await course.model({input:conversationItems,tools:[definition]});
  conversationItems.push(...response.output);
  const calls = response.output.filter(item => item.type === "function_call");
  if (!calls.length) return {answer:response.output_text,results};
  for (const item of calls) {
    if (!item.call_id || !item.name || !item.arguments) throw new Error("调用缺少字段");
    let result: unknown;
    if (item.name !== definition.name) result = {ok:false,code:"unknown_tool"};
    else {
      let raw: unknown;
      try { raw = JSON.parse(item.arguments); } catch { raw = null; }
      const parsed = Query.safeParse(raw);
      if (!parsed.success) result = {ok:false,code:"invalid_arguments",fields:parsed.error.issues.map(issue => issue.path.join(".") || "$")};
      else {
        try { result = await course.tool(item.name,parsed.data,item.call_id); }
        catch { result = {ok:false,code:"data_unavailable"}; }
      }
    }
    results.push({callId:item.call_id,result});
    // 每份结果都带原调用编号，整轮处理完再继续请求。
    conversationItems.push({type:"function_call_output",call_id:item.call_id,output:JSON.stringify(result)});
  }
}
throw new Error("已达到4轮，停止继续调用");`;
