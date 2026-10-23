import type {ProjectSource} from '../execution/types';
import {circuitReportSource} from './circuit-task-source';
export function withCircuitTasks(base:ProjectSource):ProjectSource{
 let report=base.files['src/report.ts'].replace("import { querySucceeded } from './query-outcome';\n",'');
 report="import {missingSchema,missingFor,type Missing} from './circuit-report';\nimport {initialCircuit} from './circuit-contract';\n"+report;
 report=report.replace('  title: z.string()',"  completeness:z.enum(['complete','partial']),missing:z.array(missingSchema).max(16),\n  title: z.string()");
 report=report.replace('expected: readonly Fact[]): Report','expected: readonly Fact[], missing:readonly Missing[]=[]): Report');
 report=report.replace('  return parsed.data;',"  if(JSON.stringify(parsed.data.missing.map(item=>JSON.stringify(item)).sort())!==JSON.stringify(z.array(missingSchema).parse(missing).map(item=>JSON.stringify(item)).sort()))throw Object.assign(new Error('report_missing'),{code:'report_missing'});\n  if(parsed.data.completeness!==(missing.length?'partial':'complete'))throw Object.assign(new Error('report_completeness'),{code:'report_completeness'});\n  return parsed.data;");
 const start=report.indexOf('export async function generateReport'),end=report.indexOf('export async function composeReport',start);
 if(start<0||end<0)throw new Error('circuit report source marker');
 report=report.slice(0,start)+`export async function generateReport(question:string,adapters:Adapters,instructions:string,options?:QuestionOptions){
  const circuit=options?.circuit??initialCircuit();let completed:unknown[]=[];
  const result=await answerQuestion(question,adapters,instructions,{...options,circuit,onTurn:items=>{completed=items;options?.onTurn?.(items);}});
  if(!('facts'in result)||!result.facts.length)throw new Error('report_incomplete：没有可核验事实，不能生成报告');
  return composeReport(question,result.facts,adapters,missingFor(result,circuit,completed));
}

`+report.slice(end);
 report=report.replace('facts:Fact[],adapters:Adapters)', 'facts:Fact[],adapters:Adapters,missing:Missing[]=[])').replace("{task:'compose-report',question,facts}", "{task:'compose-report',question,facts,missing,completeness:missing.length?'partial':'complete'}").replace('parseReport(response.output_text, facts)','parseReport(response.output_text, facts,missing)');
 report=report.replace('{title:非空标题,body:报告正文,facts:原样事实数组}', '{title:非空标题,body:报告正文,facts:原样事实数组,completeness:给定值,missing:完整缺项数组（可重排）}').replace('正文由你撰写，','有missing时必须标明部分结果、未完成条件及原因，不称任务全部成功。正文由你撰写，');
 const conversation="import type {CircuitState} from './circuit-contract';\n"+base.files['src/conversation.ts'].replace('export interface QuestionOptions {','export interface QuestionOptions {\n  circuit?:CircuitState;').replace('  });\n}', '  },options.circuit);\n}');
 const queries="import {initialCircuit,type CircuitState} from './circuit-contract';\nimport {resolveSources} from './circuit-sources';\nimport {registerFallback,fallbackPolicy} from './circuit-fallback';\nimport {openCircuit} from './circuit-read';\n"+base.files['src/queries.ts']
  .replace(') => Promise<T>): Promise<T>', ') => Promise<T>, state:CircuitState=initialCircuit()): Promise<T>')
  .replace('  let source=', '  const sources=resolveSources(adapters.hasData,adapters.data);\n  adapters={...adapters,hasData:true,data:sources.primary};\n  let source=')
  .replace('  registerQueryRead(adapters,source.data,queryTransport===\'local\'?undefined:args=>queryMcp(adapters,args));\n','')
  .replace("  if (queryTransport === 'local') {", "  if (queryTransport === 'local') {\n    registerQueryRead(adapters,source.data);")
  .replace('  try {\n    await initializeMcp(adapters);\n    const discovered = await discoverMcp(adapters);', '  const circuit=await openCircuit(adapters,state,async()=>{},fallbackPolicy.enabled?registerFallback(adapters,sources.primary,sources.backup):undefined);\n  try {\n    const discovered=circuit.tools;\n    registerQueryRead(adapters,source.data,(query,callId)=>circuit.read(query,callId));')
  .replace('await closeMcp(adapters);','await circuit.close();')
  .replace("import { initializeMcp, discoverMcp, queryMcp, closeMcp } from './mcp-client';\n",'');
 let progress=base.files['src/task-progress.ts'].replace("import { querySucceeded } from './query-outcome';\n",'');
 progress="import {missingFor,type Missing} from './circuit-report';\nimport {initialCircuit,type CircuitState} from './circuit-contract';\n"+progress;
 progress=progress.replace('export interface TaskProgress {','export interface TaskProgress {missing:Missing[];circuit:CircuitState;');
 progress=progress.replace('{onTurn:items=>{completed=items;}}','{circuit:state.circuit,onTurn:items=>{completed=items;}}');
 const completeStart=progress.indexOf('  const complete='),completeEnd=progress.indexOf('\n }',completeStart);
 if(completeStart<0||completeEnd<0)throw new Error('circuit progress source marker');
 progress=progress.slice(0,completeStart)+"  const facts='facts'in result?result.facts:[],missing='facts'in result?missingFor(result,state.circuit,completed):[];\n  return {...state,facts,missing,position:!facts.length?'blocked':missing.length?'partial-report':'report'};"+progress.slice(completeEnd);
 progress=progress.replace("if(state.position==='report')", "if(state.position==='report'||state.position==='partial-report')").replace('composeReport(question,state.facts,adapters)', 'composeReport(question,state.facts,adapters,state.missing)').replace("return {...state,report,position:'approval'}", "return {...state,report,position:state.missing.length?'partial':'approval'}").replace("{position:'query',facts:[],report:null,", "{position:'query',facts:[],report:null,missing:[],circuit:initialCircuit(),").replace("['query','report'].includes", "['query','report','partial-report'].includes");
 let contract="import {circuitSchema} from './circuit-contract';\nimport {missingSchema} from './circuit-report';\n"+base.files['src/task-contract.ts'];
 contract=contract.replace('retry:retryStateSchema,','retry:retryStateSchema,circuit:circuitSchema,missing:z.array(missingSchema).max(16),').replace("'needs-review','blocked'", "'needs-review','blocked','partial-report','partial'");
 contract=contract.replace(" if(state.report){", " if(state.position==='partial-report'&&(!state.facts.length||!state.missing.length||state.report||state.approval))invalid();\n if(state.position==='partial'&&(!state.report||state.report.completeness!=='partial'||!state.missing.length||state.approval))invalid();\n if(['report','approval','delivery','complete','needs-review'].includes(state.position)&&state.missing.length)invalid();\n if(state.report){").replace('state.report),state.facts)', 'state.report),state.facts,state.missing)');
 let run=base.files['src/task-run.ts'];
 run=run.replace(" if(command.action==='task-request'){", " if(command.action==='task-request'&&state.missing.length)throw new Error('partial_handoff：部分结果需要人工处理，未提出完整报告审批');\n if(command.action==='task-request'){");
 run=run.replace("state.position==='query'||state.position==='report'", "state.position==='query'||state.position==='report'||state.position==='partial-report'");
 run=run.replace("if(state.position==='blocked')handoff", "if(state.position==='partial')handoff(state,{code:'unfinished'},'部分结果，待人工处理；未生成或交付已批准文件');if(state.position==='blocked')handoff");
 const retryRun=base.files['src/retry-run.ts'].replace("stage:state.position as 'query'|'report'", "stage:(state.position==='query'?'query':'report') as 'query'|'report'").replace("state.position==='report'?","(state.position==='report'||state.position==='partial-report')?").replace("'核对交付记录'","state.position==='partial'?'补齐缺失条件并人工核对部分报告':'核对交付记录'").replace("'本次自动链未完成；保留成果交由人工核对'","'本次自动链未完成（'+safeFailure(error).code+'）；保留成果交由人工核对'").replace('  await persist();\n  return value;', '  if(parsed.success||failure)await persist();\n  return value;');
 const main="import {initialCircuit} from './circuit-contract';\nimport {runCircuitLab} from './circuit-lab';\n"+base.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',`export async function run(input: unknown, adapters: Adapters) {
  if(typeof input==='string'&&input.startsWith('熔断实验 ')){const text=input.slice(5),circuit=initialCircuit();return withQueries(adapters,(active)=>runCircuitLab(text,active,circuit),circuit);}`);
 return {...base,version:'circuit-complete-v2',files:{...base.files,'src/circuit-report.ts':circuitReportSource,'src/queries.ts':queries,'src/conversation.ts':conversation,
  'src/report.ts':report,'src/task-progress.ts':progress,'src/task-contract.ts':contract,'src/task-run.ts':run,'src/retry-run.ts':retryRun,'src/main.ts':main,
  'src/task-snapshot.ts':"import {initialCircuit} from './circuit-contract';\n"+base.files['src/task-snapshot.ts'].replace('retry:initialRetry(),','retry:initialRetry(),circuit:initialCircuit(),missing:[],'),
  'src/retry-contract.ts':"import {circuitCodes} from './circuit-contract';\n"+base.files['src/retry-contract.ts'].replace("['configuration','invalid_request'", "[...circuitCodes,'report_missing','report_completeness','configuration','invalid_request'"),
  'src/report-approval.ts':base.files['src/report-approval.ts'].replace('    const parameters=',"    if(report.completeness==='partial')throw new Error('report_partial：部分结果待人工处理，不进入完整报告审批');\n    const parameters="),
 }};
}
