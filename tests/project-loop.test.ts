import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { ModelHandler, ModelResponse } from '../src/lib/execution/types';
import { boundedAgentProject } from '../src/lib/project-course/agent-loop';

const data = { dataset: 'loop-fixture', rows: [
  { id:'east-7',month:'2026-10',region:'华东',channel:'online',product:'A',quantity:1,amountCents:7100 },
  { id:'south-9',month:'2026-10',region:'华南',channel:'offline',product:'B',quantity:2,amountCents:9300 },
] };
const message = (text: string): ModelResponse => ({ output_text:text, output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}] });
const pairedModel: ModelHandler = async (request, {onDelta}) => {
  const items = Array.isArray(request.input) ? request.input as Record<string,unknown>[] : [];
  const receipts = items.filter(item=>item.type==='function_call_output');
  let result: ModelResponse;
  if (!receipts.length) result = {output_text:'正在查询，尚未得到事实。',output:[
    {type:'reasoning',id:'keep-reasoning',summary:[]},
    {type:'message',role:'assistant',content:[{type:'output_text',text:'正在查询，尚未得到事实。'}]},
    {type:'function_call',call_id:'south-first',name:'query_sales',arguments:'{"month":"2026-10","region":"华南"}'},
    {type:'function_call',call_id:'east-next',name:'query_sales',arguments:'{"month":"2026-10","region":"华东"}'},
  ]};
  else {
    assert.equal(items.filter(item=>item.role==='user').length,1);
    assert.ok(items.some(item=>item.id==='keep-reasoning'));
    assert.deepEqual(receipts.map(item=>item.call_id).sort(),['east-next','south-first']);
    const results = receipts.map(item=>JSON.parse(String(item.output)));
    result = message(JSON.stringify({answer:'已取得两个范围的事实。',facts:results.filter(item=>item.ok).map(item=>item.fact),errors:[]}));
  }
  if (request.stream) onDelta(result.output_text);
  return result;
};
test('the actual project handles every same-round call and preserves full output and same-id feedback', async()=>{
  const result=await executeSandbox({project:boundedAgentProject,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000}}, {simulatedModel:pairedModel});
  assert.equal(result.status,'completed',result.error);
  assert.deepEqual((result.value as {facts:{amountCents:number}[]}).facts.map(f=>f.amountCents).sort((a,b)=>a-b),[7100,9300]);
  const calls=result.events!.filter(e=>e.kind==='tool-call');
  assert.deepEqual(calls.map(e=>e.callId),['south-first','east-next']);
  for(const call of calls) assert.ok(result.events!.some(e=>e.kind==='tool-result'&&e.operationId===call.operationId&&e.callId===call.callId));
});

const sequentialModel: ModelHandler = async (request, context) => {
  const items=Array.isArray(request.input)?request.input as Record<string,unknown>[]:[];
  const receipts=items.filter(item=>item.type==='function_call_output');
  if (receipts.length!==1) {
    const result=await pairedModel({...request,stream:false},context);
    if (!receipts.length) result.output=result.output.filter(item=>item.type!=='function_call'||item.call_id==='south-first');
    if(request.stream) context.onDelta(result.output_text); return result;
  }
  const result:ModelResponse={output_text:'还需读取另一个范围。',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:'还需读取另一个范围。'}]},{type:'function_call',call_id:'east-next',name:'query_sales',arguments:'{"month":"2026-10","region":"华东"}'}]};
  if(request.stream)context.onDelta(result.output_text);return result;
};
test('the same project follows two batches until a final answer without repeating the user task',async()=>{
  const result=await executeSandbox({project:boundedAgentProject,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000}},{simulatedModel:sequentialModel});
  assert.equal(result.status,'completed',result.error);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,3);
  assert.deepEqual((result.value as {facts:{amountCents:number}[]}).facts.map(f=>f.amountCents).sort((a,b)=>a-b),[7100,9300]);
});

test('tool attempts stop before a fifth dispatch in one model batch',async()=>{
  const model:ModelHandler=async(request,{onDelta})=>{
    const items=Array.isArray(request.input)?request.input as Record<string,unknown>[]:[];
    const receipts=items.filter(item=>item.type==='function_call_output');
    const response:ModelResponse=receipts.length?message(JSON.stringify({answer:'全部结果。',facts:receipts.map(r=>JSON.parse(String(r.output)).fact),errors:[]})):{output_text:'还需逐项读取。',output:Array.from({length:5},(_,n)=>({type:'function_call',name:'query_sales',call_id:`batch_${n}`,arguments:'{"month":"2026-10","region":"华东"}'}))};
    if(request.stream)onDelta(response.output_text);return response;
  };
  const result=await executeSandbox({project:boundedAgentProject,input:'2026-10 华东销售额',data,budget:{timeMs:5000}},{simulatedModel:model});
  assert.equal(result.status,'failed');assert.match(result.error!,/tool_limit/);
  assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,4);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,1);
  assert.equal(result.events!.filter(e=>e.kind==='tool-result').length,4);
});

test('the project step budget counts model and tool work before dispatch and retains the first fact',async()=>{
  const project={...boundedAgentProject,files:{...boundedAgentProject.files,'src/limits.ts':'export const limits = { modelRequests: 3, toolCalls: 4, steps: 2 };'}};
  const result=await executeSandbox({project,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000}},{simulatedModel:pairedModel});
  assert.equal(result.status,'failed');assert.match(result.error!,/step_limit/);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,1);
  assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,1);
  assert.equal(result.events!.filter(e=>e.kind==='tool-result').length,1);
});

test('reused call ids in later batches fail before ambiguous dispatch and the next run starts fresh',async()=>{
  const model:ModelHandler=async(request,{onDelta})=>{
    const items=Array.isArray(request.input)?request.input as Record<string,unknown>[]:[];
    const receipts=items.filter(item=>item.type==='function_call_output');
    const text=receipts.length<2?'继续查询。':JSON.stringify({answer:'查询完成。',facts:receipts.map(r=>JSON.parse(String(r.output)).fact),errors:[]});
    const response:ModelResponse=receipts.length<2?{output_text:text,output:[{type:'function_call',call_id:'reused-id',name:'query_sales',arguments:JSON.stringify({month:'2026-10',region:receipts.length?'华东':'华南'})}]}:message(text);
    if(request.stream)onDelta(text);return response;
  };
  for (let run=0;run<2;run++) {
    const result=await executeSandbox({project:boundedAgentProject,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000}},{simulatedModel:model});
    assert.equal(result.status,'failed');assert.match(result.error!,/call_id_conflict/);
    assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,1);
    assert.equal(result.events!.filter(e=>e.kind==='tool-result').length,1);
  }
});

import { simulateProjectModel } from '../src/lib/execution/project-simulation';
test('request-based simulation completes the same two scopes as one batch, reverse order, or separate batches',async()=>{
  for (const scenario of ['normal','loop-reversed','loop-sequential'] as const) {
    const result=await executeSandbox({project:boundedAgentProject,input:'2026-10 华东和华南销售额',data,scenario,budget:{timeMs:5000}}, {simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
    assert.equal(result.status,'completed',result.error);
    assert.deepEqual((result.value as {facts:{amountCents:number}[]}).facts.map(f=>f.amountCents).sort((a,b)=>a-b),[7100,9300]);
    assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,2);
    assert.equal(result.events!.filter(e=>e.kind==='model-request').length,scenario==='loop-sequential'?3:2);
  }
});

import { resilientAgentProject } from '../src/lib/project-course/agent-loop';
test('an operation-bound read failure preserves the other scope under different order and batches',async()=>{
  for(const scenario of ['normal','loop-reversed','loop-sequential'] as const){
    const result=await executeSandbox({project:resilientAgentProject,input:'2026-10 华东和华南销售额',data:{...data,failRegion:'华南'},scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
    assert.equal(result.status,'completed',result.error);
    const value=result.value as {facts:{amountCents:number}[];errors:{callId:string;code:string}[]};
    assert.deepEqual(value.facts.map(f=>f.amountCents),[7100]);assert.deepEqual(value.errors,[{callId:'sales_2026_10_south',code:'data_unavailable'}]);
    const calls=result.events!.filter(e=>e.kind==='tool-call');assert.equal(calls.length,2);
    assert.ok(result.events!.some(e=>e.kind==='tool-result'&&e.callId==='sales_2026_10_east'));
    assert.ok(result.events!.some(e=>e.kind==='error'&&e.callId==='sales_2026_10_south'&&e.operationId));
  }
});

test('a non-sales direct answer finishes in the first response without inventing tool facts',async()=>{
  const result=await executeSandbox({project:boundedAgentProject,input:'介绍当前能力',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);
  assert.deepEqual((result.value as {facts:unknown[]}).facts,[]);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,1);
  assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,0);
});

test('a model that keeps requesting the same scope stops before a fourth request',async()=>{
  const result=await executeSandbox({project:resilientAgentProject,input:'2026-10 华东销售额',data,scenario:'loop-no-final',budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,'loop-no-final')});
  assert.equal(result.status,'failed');assert.match(result.error!,/request_limit/);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,3);
  assert.equal(result.events!.filter(e=>e.kind==='tool-result').length,3);
  assert.equal(result.events!.some(e=>e.kind==='final'),false);
});

test('empty and conflicting model decisions fail without extra tool dispatch',async()=>{
  for(const [scenario,code,count] of [['loop-empty','invalid_response',0],['loop-duplicate-id','call_id_conflict',0],['loop-reused-id','call_id_conflict',1]] as const){
    const result=await executeSandbox({project:resilientAgentProject,input:'2026-10 华东和华南销售额',data,scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
    assert.equal(result.status,'failed');assert.ok(result.error?.includes(code),result.error);
    assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,count);
    assert.equal(result.events!.some(e=>e.kind==='final'),false);
  }
});

test('stop and timeout keep an already returned tool fact and produce no late terminal answer',async()=>{
  for(const stopped of [true,false]) {
    const controller=new AbortController();const observed:string[]=[];
    const result=await executeSandbox({project:resilientAgentProject,input:'2026-10 华东销售额',data,scenario:'loop-slow-final',budget:{timeMs:500}},{signal:controller.signal,simulatedModel:(request,context)=>simulateProjectModel(request,context,'loop-slow-final'),onEvent:event=>{observed.push(event.kind);if(stopped&&event.kind==='tool-result')controller.abort();}});
    assert.equal(result.status,stopped?'stopped':'limited',result.error);
    assert.equal(result.events!.filter(e=>e.kind==='tool-result').length,1);
    assert.equal(result.events!.some(e=>e.kind==='final'),false);
    const end=observed.length;await new Promise(resolve=>setTimeout(resolve,80));assert.equal(observed.length,end);
  }
});

import { runExerciseChecks } from '../src/lib/execution/check';
test('the unified checker can stop at a real tool result and retain that fact',async()=>{
  const report=await runExerciseChecks({version:'1',checksVersion:'1',budget:{timeMs:5000},checks:[{id:'partial-stop',label:'stop after query',input:'2026-10 华东销售额',data,stopAfterEvent:'tool-result',expectedStatus:'stopped',verify:result=>({passed:result.events?.filter(e=>e.kind==='tool-result').length===1&&!result.events?.some(e=>e.kind==='final'),evidence:result.status})}]},{lessonId:'loop-stop',lessonVersion:'1',stage:'S2',revision:0,project:resilientAgentProject});
  assert.equal(report.status,'passed',JSON.stringify(report.rows.map(row=>({state:row.state,status:row.resultStatus,error:row.error}))));assert.equal(report.rows[0].resultStatus,'stopped');
});

import { salesLessons } from '../src/lib/project-course/sales-lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
test('unified loop checks accept a reversed execution order but reject an invented final answer',async()=>{
  const lesson={...salesLessons[3],id:'loop-test',check:'loop-bounds' as const};
  const reversed={...resilientAgentProject,files:{...resilientAgentProject.files,'src/agent.ts':resilientAgentProject.files['src/agent.ts'].replace('for (const call of decision.calls) {','for (const call of [...decision.calls].reverse()) {')}};
  const passed=await runProjectChecks(lesson,{project:reversed,revision:2});
  assert.equal(passed.status,'passed',JSON.stringify(passed.rows.filter(r=>!r.passed).map(r=>({id:r.id,error:r.error,evidence:r.evidence}))));
  const fake={...reversed,files:{...reversed.files,'src/main.ts':'export function run() { return {answer:"已完成",facts:[],errors:[]}; }'}};
  assert.equal((await runProjectChecks(lesson,{project:fake,revision:3})).status,'failed');
});

import { personalLoopContinuation } from './loop-continuation';
import { loopLessons } from '../src/lib/project-course/loop-lessons';
test('a custom previous project continues through provided files and documented edits without replacing its prompt, guard or query',async()=>{
  const projects=personalLoopContinuation();
  for(const [index,project] of projects.entries()) {
    assert.match(project.files['src/prompt.ts'],/保留我的简短语气/);
    assert.match(project.files['src/query-sales.ts'],/for \(const row of selected\)/);
    assert.equal(project.files['src/contracts.ts'],projects[0].files['src/contracts.ts']);
    const result=await executeSandbox({project,input:index<2?'  2026-10 华东销售额  ':'  2026-10 华东和华南销售额  ',data,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
    assert.equal(result.status,'completed',result.error);
  }
  const project=projects.at(-1)!;
  const guarded=await executeSandbox({project,input:'私密问题'},{simulatedModel:simulateProjectModel});assert.match(guarded.error!,/personal_input_guard/);assert.equal(guarded.events!.filter(e=>e.kind==='model-request').length,0);
  const report=await runProjectChecks(loopLessons.find(lesson=>lesson.check==='loop-partial')!,{project,revision:11});
  assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed).map(row=>({id:row.id,evidence:row.evidence}))));
});

test('a caught host limit cannot become success and a new loop run starts clean',async()=>{
  const project={...resilientAgentProject,files:{...resilientAgentProject.files,'src/main.ts':`import {instructions} from './prompt'; import {registerSales} from './tools'; import {runAgent} from './agent'; export async function run(input,adapters){registerSales(adapters);try{return await runAgent(input,adapters,instructions);}catch{return {answer:'ignored',facts:[],errors:[]};}}`}};
  const limited=await executeSandbox({project,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000,maxSteps:2}},{simulatedModel:simulateProjectModel});
  assert.equal(limited.status,'limited',limited.error);assert.equal(limited.value,undefined);assert.equal(limited.events!.filter(e=>e.kind==='tool-result').length,1);
  const rerun=await executeSandbox({project:resilientAgentProject,input:'2026-10 华东和华南销售额',data,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});assert.equal(rerun.status,'completed',rerun.error);
});
