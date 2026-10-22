import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { FunctionCall, ModelHandler, ModelResponse } from '../src/lib/execution/types';
import { channelQueryProject } from '../src/lib/project-course/sales-query-projects';
const row = (id: string, amountCents: number, quantity: number, region = '华东', channel = 'online', month = '2026-10') => ({id, amountCents, quantity, region, channel, month, product:'A'});
export const queryFixture = {dataset:'query-test-v2',rows:[row('a',700,2),row('b',300,7),row('c',9000,9,'华东','offline'),row('d',1500,1,'华南'),row('e',500,4,'华北'),row('f',800,6,'华东','online','2026-09'),row('g',4000,40,'华东','offline','2026-09')]};
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string,unknown> : {};
const modelFor = (plan: FunctionCall[]): ModelHandler => async (request, context) => {
  const items = Array.isArray(request.input) ? request.input.map(record) : [];
  const outputs=items.filter(item=>item.type==='function_call_output');
  let missing=plan.filter(call=>!outputs.some(output=>output.call_id===call.call_id));
  if(missing.some(call=>call.name==='query_sales')) missing=missing.filter(call=>call.name!=='compare_sales');
  let response: ModelResponse;
  if(missing.length) response={output_text:'正在查询。',output:[{type:'reasoning',id:'keep-query-context',summary:[]},...missing]};
  else {
    const results=outputs.map(output=>({callId:output.call_id,result:record(JSON.parse(String(output.output)))}));
    const text=JSON.stringify({answer:'按实际工具结果说明。',facts:results.flatMap(item=>item.result.ok?[item.result.fact]:[]),errors:results.flatMap(item=>item.result.ok?[]:[{callId:item.callId,code:item.result.code}])});
    response={output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
  }
  if(request.stream){context.onDelta(response.output_text.slice(0,5));context.onDelta(response.output_text.slice(5));}
  return response;
};
const call=(name:string,args:unknown,call_id='changed-query-id'):FunctionCall=>({type:'function_call',name,call_id,arguments:JSON.stringify(args)});

test('channel filtering intersects month and optional region and keeps matching sources',async()=>{
 const args={month:'2026-10',region:'华东',channel:'online'};
 const result=await executeSandbox({project:channelQueryProject,input:'2026-10 华东线上销售额',data:queryFixture},{simulatedModel:modelFor([call('query_sales',args)])});
 assert.equal(result.status,'completed',result.error);
 assert.deepEqual(record(result.value).facts,[{status:'found',amountCents:1000,rowIds:['a','b'],filters:args,dataset:'query-test-v2',unit:'分'}]);
 assert.deepEqual(result.events!.find(event=>event.kind==='tool-call')?.input,args);
});

import { regionSummaryProject } from '../src/lib/project-course/sales-query-projects';
test('sales_by_region executes registered grouping with cents, row counts, quantities and sources',async()=>{
 const args={month:'2026-10',channel:'online'};
 const result=await executeSandbox({project:regionSummaryProject,input:'2026-10 全部地区线上排名',data:queryFixture},{simulatedModel:modelFor([call('sales_by_region',args)])});
 assert.equal(result.status,'completed',result.error);
 const fact={kind:'regions',status:'found',amountCents:3000,rowCount:4,quantity:14,rowIds:['a','b','d','e'],filters:args,dataset:'query-test-v2',unit:'分',groups:[
  {region:'华南',amountCents:1500,rowCount:1,quantity:1,rowIds:['d']},
  {region:'华东',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b']},
  {region:'华北',amountCents:500,rowCount:1,quantity:4,rowIds:['e']},
 ]};
 assert.deepEqual(record(result.value).facts,[fact]);
 const tool=result.events!.find(e=>e.kind==='tool-call');
 assert.equal(tool?.label,'sales_by_region');
 assert.deepEqual(result.events!.find(e=>e.kind==='tool-result'&&e.operationId===tool?.operationId)?.output,fact);
});

import { salesComparisonProject } from '../src/lib/project-course/sales-query-projects';
test('a comparison uses actual month-matched facts even when the model queries the later month first',async()=>{
 const before={month:'2026-09',region:'华东',channel:'online'}, after={...before,month:'2026-10'};
 const filters={beforeMonth:before.month,afterMonth:after.month,region:before.region,channel:before.channel};
 const result=await executeSandbox({project:salesComparisonProject,input:'比较2026-09和2026-10华东线上',data:queryFixture},{simulatedModel:modelFor([call('query_sales',after,'later-first'),call('query_sales',before,'earlier-second'),call('compare_sales',filters,'comparison-last')])});
 assert.equal(result.status,'completed',result.error);
 const facts=record(result.value).facts as Record<string,unknown>[];
 const comparison=facts.find(fact=>fact.kind==='comparison');
 assert.deepEqual(comparison,{
  kind:'comparison',status:'ready',deltaCents:200,growthRate:0.25,reason:null,missingMonths:[],filters,dataset:'query-test-v2',unit:'分',rowIds:['f','a','b'],
  before:{status:'found',amountCents:800,rowIds:['f'],filters:before,dataset:'query-test-v2',unit:'分'},
  after:{status:'found',amountCents:1000,rowIds:['a','b'],filters:after,dataset:'query-test-v2',unit:'分'},
 });
 assert.equal(result.events!.filter(event=>event.kind==='tool-call').length,3);
 assert.equal(result.events!.filter(event=>event.kind==='model-request').length,3);
});

import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario } from '../src/lib/execution/types';
const simulate=(scenario:ProjectScenario='normal'):ModelHandler=>(request,context)=>simulateProjectModel(request,context,scenario);
test('optional filters remain optional and invalid channels never execute a tool',async()=>{
 for(const [args,amountCents,ids] of [
  [{month:'2026-10'},12000,['a','b','c','d','e']],
  [{month:'2026-10',channel:'online'},3000,['a','b','d','e']],
  [{month:'2026-10',region:'华东'},10000,['a','b','c']],
 ] as const){
  const result=await executeSandbox({project:channelQueryProject,input:'query',data:queryFixture},{simulatedModel:modelFor([call('query_sales',args)])});
  assert.equal(result.status,'completed',result.error);const fact=record((record(result.value).facts as unknown[])[0]);assert.equal(fact.amountCents,amountCents);assert.deepEqual(fact.rowIds,ids);assert.deepEqual(fact.filters,args);
 }
 for(const args of [{month:'2026-10',channel:'web'},{month:'2026-10',channel:'online',execute:'write'}]){
  const result=await executeSandbox({project:channelQueryProject,input:'query',data:queryFixture},{simulatedModel:modelFor([call('query_sales',args)])});
  assert.equal(result.status,'completed',result.error);assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,0);assert.deepEqual(record(result.value).errors,[{callId:'changed-query-id',code:'invalid_arguments'}]);
 }
});

test('comparison simulation accepts normal, reversed and split queries with the same program result',async()=>{
 for(const scenario of ['normal','loop-reversed','loop-sequential'] as const){
  const result=await executeSandbox({project:salesComparisonProject,input:'比较2026-09和2026-10华东线上销售额',data:queryFixture,scenario,budget:{timeMs:5000}},{simulatedModel:simulate(scenario)});
  assert.equal(result.status,'completed',result.error);
  const fact=(record(result.value).facts as Record<string,unknown>[]).find(f=>f.kind==='comparison')!;
  assert.equal(fact.deltaCents,200);assert.equal(fact.growthRate,0.25);assert.deepEqual(fact.rowIds,['f','a','b']);
  assert.equal(record(fact.before).amountCents,800);assert.equal(record(fact.after).amountCents,1000);
  assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,3);
  const requests=result.events!.filter(e=>e.kind==='model-request');assert.equal(requests.length,scenario==='loop-sequential'?4:3);
  const last=record(requests.at(-1)!.input).input as Record<string,unknown>[];assert.equal(last.filter(item=>item.role==='user').length,1);assert.ok(last.some(item=>item.type==='reasoning'));
 }
});

test('zero baseline, empty baseline and read failure keep distinct facts and never invent growth',async()=>{
 const cases=[
  {data:{...queryFixture,rows:queryFixture.rows.map(row=>row.id==='f'?{...row,amountCents:0}:row)},status:'zero_base',reason:'zero_base',before:'found',delta:1000,errors:0},
  {data:{...queryFixture,rows:queryFixture.rows.filter(row=>row.id!=='f')},status:'incomplete',reason:'empty_period',before:'empty',delta:null,errors:0},
  {data:{...queryFixture,failMonth:'2026-10'},status:'incomplete',reason:'missing_fact',before:'found',delta:null,errors:1},
 ];
 for(const item of cases){
  const result=await executeSandbox({project:salesComparisonProject,input:'比较2026-09和2026-10华东线上销售额',data:item.data,budget:{timeMs:5000}},{simulatedModel:simulate()});
  assert.equal(result.status,'completed',result.error);const value=record(result.value),fact=(value.facts as Record<string,unknown>[]).find(f=>f.kind==='comparison')!;
  assert.equal(fact.status,item.status);assert.equal(fact.reason,item.reason);assert.equal(fact.growthRate,null);assert.equal(fact.deltaCents,item.delta);assert.equal(record(fact.before).status,item.before);assert.equal((value.errors as unknown[]).length,item.errors);
  if(item.errors){assert.equal(fact.after,null);assert.deepEqual(fact.rowIds,['f']);assert.deepEqual(fact.missingMonths,['2026-10']);}
 }
});

test('comparison without prior query facts cannot take amounts from model arguments',async()=>{
 const filters={beforeMonth:'2026-09',afterMonth:'2026-10',region:'华东',channel:'online'};
 const result=await executeSandbox({project:salesComparisonProject,input:'compare',data:queryFixture},{simulatedModel:modelFor([call('compare_sales',filters)])});
 assert.equal(result.status,'completed',result.error);const fact=record((record(result.value).facts as unknown[])[0]);assert.equal(fact.status,'incomplete');assert.equal(fact.deltaCents,null);assert.equal(fact.dataset,null);assert.deepEqual(fact.missingMonths,['2026-09','2026-10']);
 const rejected=await executeSandbox({project:salesComparisonProject,input:'compare',data:queryFixture},{simulatedModel:modelFor([call('compare_sales',{...filters,amountCents:88888})])});
 assert.equal(rejected.events!.filter(e=>e.kind==='tool-call').length,0);assert.deepEqual(record(rejected.value).errors,[{callId:'changed-query-id',code:'invalid_arguments'}]);
});

test('ranking and sources change together, and an altered quantity in model output is rejected',async()=>{
 const data={...queryFixture,rows:queryFixture.rows.filter(row=>row.region!=='华南').map(row=>row.id==='e'?{...row,id:'new-top',amountCents:8000,quantity:30}:row)};
 const request={project:regionSummaryProject,input:'2026-10全部地区线上排名',data,budget:{timeMs:5000}};
 const result=await executeSandbox(request,{simulatedModel:simulate()});assert.equal(result.status,'completed',result.error);
 const fact=record((record(result.value).facts as unknown[])[0]);const groups=fact.groups as Record<string,unknown>[];
 assert.equal(groups.length,2);assert.equal(groups[0].region,'华北');assert.equal(fact.amountCents,9000);assert.equal(fact.quantity,39);assert.equal(fact.rowCount,3);assert.deepEqual(fact.rowIds,['a','b','new-top']);
 const malformed:ModelHandler=async(req,context)=>{
  const response=await simulateProjectModel({...req,stream:false},context);
  if(response.output_text.startsWith('{')){const value=JSON.parse(response.output_text);value.facts[0].quantity+=1;response.output_text=JSON.stringify(value);response.output=[{type:'message',role:'assistant',content:[{type:'output_text',text:response.output_text}]}];}
  if(req.stream)context.onDelta(response.output_text);return response;
 };
 const failure=await executeSandbox(request,{simulatedModel:malformed});assert.equal(failure.status,'failed');assert.match(failure.error!,/grounding_error/);
});

import { resilientAgentProject } from '../src/lib/project-course/agent-loop';
import { channelQueryStarter, salesQueryDebugStarter } from '../src/lib/project-course/sales-query-projects';
import { projectLessons } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';

test('personal loop code continues through file additions and explicit query, registry, agent and budget edits',async()=>{
 const continued=structuredClone(resilientAgentProject);
 continued.files['src/main.ts']=continued.files['src/main.ts'].replace('  registerSales(adapters);',"  input = input.trim();\n  if (input.startsWith('私密')) throw new Error('personal_input_guard');\n  registerSales(adapters);");
 continued.files['src/prompt.ts']=continued.files['src/prompt.ts'].replace('你是业务助理。','保留我的简短语气。你是业务助理。');
 const personalQueryGuard="  if (dataset === 'denied') throw new Error('data_unavailable');\n";
 continued.files['src/query-sales.ts']=continued.files['src/query-sales.ts'].replace('  const { dataset, rows } = decoded.data;','  const { dataset, rows } = decoded.data;\n'+personalQueryGuard);
 for(const [file,source]of Object.entries(channelQueryStarter.files))if(!Object.hasOwn(continued.files,file))continued.files[file]=source;
 continued.files['src/tool-contract.ts']="export * from './sales-query-contract';\n";
 continued.files['src/query-sales.ts']="export { querySales } from './sales-query';\n";
 continued.files['src/sales-query.ts']=continued.files['src/sales-query.ts'].replace('(query.region === undefined || row.region === query.region)', '(query.region === undefined || row.region === query.region) && (query.channel === undefined || row.channel === query.channel)').replace('  const { dataset, rows } = decoded.data;','  const { dataset, rows } = decoded.data;\n'+personalQueryGuard);
 continued.files['src/tools.ts']=continued.files['src/tools.ts'].replace("from './query-sales'", "from './sales-query'");
 continued.files['src/agent.ts']=continued.files['src/agent.ts'].replace('import { queryTool }','import { salesTools }').replace('[queryTool]','salesTools');
 continued.files['src/grounded-answer.ts']=continued.files['src/grounded-answer.ts'].replace('factSchema, type Fact,','factSchema, factKey, type Fact,').replace(/function factKey\(fact: Fact\) \{[\s\S]*?\n\}\n/,'');
 // Append each newly taught function, rather than replacing the learner's query module.
 const regionSource=regionSummaryProject.files['src/sales-query.ts'];
 continued.files['src/sales-query.ts']+='\n'+regionSource.slice(regionSource.indexOf('export function salesByRegion'));
 const comparisonSource=salesComparisonProject.files['src/sales-query.ts'];
 continued.files['src/sales-query.ts']+='\n'+comparisonSource.slice(comparisonSource.indexOf('export function compareSales'));
 continued.files['src/sales-query-contract.ts']=continued.files['src/sales-query-contract.ts'].replace('export const salesTools = [queryTool];','export const salesTools = [queryTool, regionTool, comparisonTool];');
 continued.files['src/tools.ts']=continued.files['src/tools.ts'].replace('queryTool, querySchema,','queryTool, regionTool, comparisonTool, comparisonQuerySchema, queryKey, queryFactSchema, type QueryFact, querySchema,').replace('import { querySales }','import { querySales, salesByRegion, compareSales }')
  .replace('  adapters.registerTool(queryTool.name, args => querySales(data, querySchema.parse(args)));',`  const facts = new Map<string, QueryFact>();
  adapters.registerTool(queryTool.name, args => {
    const fact = queryFactSchema.parse(querySales(data, querySchema.parse(args)));
    facts.set(queryKey(fact.filters), fact);
    return fact;
  });
  adapters.registerTool(regionTool.name, args => salesByRegion(data, querySchema.parse(args)));
  adapters.registerTool(comparisonTool.name, args => compareSales([...facts.values()], comparisonQuerySchema.parse(args)));`);
 continued.files['src/limits.ts']=continued.files['src/limits.ts'].replace('modelRequests: 3','modelRequests: 4').replace('toolCalls: 4','toolCalls: 6').replace('steps: 7','steps: 10');
 continued.files['src/prompt.ts']=continued.files['src/prompt.ts'].replace("';\n"," 地区与渠道可省略；排名使用 sales_by_region，比较先查两期再调用 compare_sales。';\n");
 const lesson=projectLessons.find(lesson=>lesson.id==='debug-sales-query')!;
 const report=await runProjectChecks(lesson,{project:continued,revision:29});
 assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));
 assert.ok(continued.files['src/main.ts'].includes('personal_input_guard'));assert.ok(continued.files['src/prompt.ts'].includes('保留我的简短语气'));assert.ok(continued.files['src/sales-query.ts'].includes(personalQueryGuard));
 const denied=await executeSandbox({project:continued,input:'2026-10华东线上销售额',data:{...queryFixture,dataset:'denied'}},{simulatedModel:simulate()});assert.equal(denied.status,'completed',denied.error);assert.equal((record(denied.value).errors as unknown[]).length,1);
 const guarded=await executeSandbox({project:continued,input:'私密问题'},{simulatedModel:simulate()});assert.match(guarded.error!,/personal_input_guard/);assert.equal(guarded.events!.filter(e=>e.kind==='model-request').length,0);
});

test('debugging one fault exposes the next, and equivalent intersection code is accepted',async()=>{
 const lesson=projectLessons.find(lesson=>lesson.id==='debug-sales-query')!;
 const broken=structuredClone(salesQueryDebugStarter);
 let report=await runProjectChecks(lesson,{project:broken,revision:0});assert.equal(report.status,'failed');
 broken.files['src/sales-query-contract.ts']=broken.files['src/sales-query-contract.ts'].replace("  if (decoded && typeof decoded === 'object') decoded = { ...decoded, month: '2026-13' };\n",'');
 report=await runProjectChecks(lesson,{project:broken,revision:1});assert.equal(report.status,'failed');assert.equal(report.rows.find(row=>row.id==='channel-intersection')?.passed,false);
 const alternate=structuredClone(salesComparisonProject);
 alternate.files['src/sales-query.ts']=alternate.files['src/sales-query.ts'].replace('  const selected = rows.filter(row => row.month === query.month && (query.region === undefined || row.region === query.region) && (query.channel === undefined || row.channel === query.channel));',`  const selected = [];
  for (const row of rows) {
    if (row.month !== query.month) continue;
    if (query.region !== undefined && row.region !== query.region) continue;
    if (query.channel !== undefined && row.channel !== query.channel) continue;
    selected.push(row);
  }`);
 report=await runProjectChecks(lesson,{project:alternate,revision:2});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));
});
