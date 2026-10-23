import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { analysisRepairProject } from '../src/lib/project-course/analysis-repair-projects';
import { simulatedAnalysisCode } from '../src/lib/execution/analysis-simulation';
import type { ModelHandler, ModelRequest, ModelResponse } from '../src/lib/execution/types';
import type { AnalysisResult } from '../src/lib/analysis/types';
import { reportIdentity } from '../src/lib/project-course/report-store';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const broken=simulatedAnalysisCode.replace('quantity: groups.reduce((sum,g) => sum + g.quantity, 0)','quantity: data.rows.length');
const data={dataset:'repair-current',rows:[{id:'new-east',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:7300,quantity:4},{id:'noise',month:'2026-10',region:'华东',channel:'offline',product:'B',amountCents:990000,quantity:50}]};
const patch={target:'analysis.ts',find:'quantity: data.rows.length',replace:'quantity: groups.reduce((sum,g) => sum + g.quantity, 0)'};
function repairModel(requests:ModelRequest[], alter:(args:Record<string,unknown>)=>Record<string,unknown> = args=>args):ModelHandler{return async(request,{onDelta})=>{
 requests.push(structuredClone(request));const items=Array.isArray(request.input)?request.input.map(object):[];
 const receipts=items.filter(item=>item.type==='function_call_output').map(item=>({callId:String(item.call_id),result:object(JSON.parse(String(item.output)))}));
 let response:ModelResponse;
 if(!receipts.length)response={output_text:'',output:[{type:'function_call',call_id:'original-analysis',name:'analyze_sales',arguments:JSON.stringify({filters:{month:'2026-10',region:'华东',channel:'online'},code:broken})}]};
 else if(receipts.length===1){const target=object(receipts[0].result.repair);response={output_text:'',output:[{type:'function_call',call_id:'repair-analysis',name:'repair_analysis',arguments:JSON.stringify(alter({analysisId:target.analysisId??'missing',baseDigest:target.baseDigest??'0'.repeat(64),...patch}))}]};}
 else{const text=JSON.stringify({answer:'按实际回执说明修复结果，保留首次错误。',facts:receipts.flatMap(item=>item.result.ok===true?[item.result.fact]:[]),errors:receipts.flatMap(item=>item.result.ok===false?[{callId:item.callId,code:item.result.code}]:[])});response={output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};}
 if(request.stream&&response.output_text)onDelta(response.output_text);return response;
};}
test('one bounded model patch reruns actual analysis while preserving original evidence and project source',async()=>{
 const requests:ModelRequest[]=[],before=await reportIdentity(analysisRepairProject);
 const result=await executeSandbox({project:analysisRepairProject,input:'分析2026-10华东线上销售额并修复错误',data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:repairModel(requests)});
 assert.equal(result.status,'completed',result.error);
 const analyses=result.events!.filter(event=>event.kind==='analysis-result').map(event=>event.output as AnalysisResult);
 assert.equal(analyses.length,2,'initial and repaired fragments must both actually execute');
 assert.notEqual(analyses[0].snapshot.sourceDigest,analyses[1].snapshot.sourceDigest);
 assert.equal(analyses[0].snapshot.code,broken);assert.equal(analyses[1].snapshot.code,simulatedAnalysisCode);
 assert.equal(analyses[0].snapshot.dataDigest,analyses[1].snapshot.dataDigest);
 assert.equal((result.value as {facts:{amountCents:number;rowIds:string[]}[]}).facts[0].amountCents,7300);
 assert.deepEqual((result.value as {facts:{rowIds:string[]}[]}).facts[0].rowIds,['new-east']);
 const originalFile=JSON.parse(analyses[0].artifact!.content),repairedFile=JSON.parse(analyses[1].artifact!.content);
 assert.equal(originalFile.current.quantity,1);assert.equal(repairedFile.current.quantity,4);
 assert.deepEqual(originalFile.regressions,repairedFile.regressions);assert.equal(repairedFile.regressions.length,2);
 assert.equal(repairedFile.regressions[0].status,'empty');assert.equal(repairedFile.regressions[1].quantity,1);
 assert.equal(requests.length,3);assert.deepEqual(await reportIdentity(analysisRepairProject),before);
});

test('the same analysis attempt executes the supplied regression inputs and a repair cannot substitute those inputs',async()=>{
 const current={dataset:'bound-current',filters:{month:'2026-10',region:'华东',channel:'online'},rows:[data.rows[0]]};
 const regression={dataset:'bound-regression',filters:{month:'2026-10',region:'华东',channel:'online'},rows:[]};
 const project={id:'business-assistant',version:'repair-boundary-v1',entry:'main.ts',files:{'main.ts':`export async function run(input,adapters){
  adapters.registerTool('analyze',async(_,context)=>{
   const request={code:input,data:adapters.data.current,regressions:adapters.data.regressions??[adapters.data.regression],name:'sales-analysis.json'};
   const first=await context.analyze(request);
   const second=await context.analyze({...request,data:adapters.data.change?{...request.data,rows:[]}:request.data,regressions:adapters.data.drop?undefined:adapters.data.reverse?[...request.regressions].reverse():request.regressions,name:adapters.data.name?'other.json':request.name,code:input.replace('rows.length','rows.length + 0'),repairOf:{id:first.snapshot.id,baseDigest:adapters.data.base?'0'.repeat(64):first.snapshot.sourceDigest}});
   return {first,second};
  });return adapters.tool('analyze',{},'regression-call');
 }`}};
 const code='export function analyze(data) { return { count: data.rows.length }; }';
 const result=await executeSandbox({project,input:code,data:{current,regression},budget:{timeMs:5000,outputChars:32000}});
 assert.equal(result.status,'completed',result.error);
 const value=result.value as {first:AnalysisResult;second:AnalysisResult};
 assert.deepEqual(JSON.parse(value.first.artifact!.content),{current:{count:1},regressions:[{count:0}]});
 assert.deepEqual(JSON.parse(value.second.artifact!.content),{current:{count:1},regressions:[{count:0}]});
 assert.equal(value.first.snapshot.dataDigest,value.second.snapshot.dataDigest);
 for(const mutation of ['change','drop','reverse','base','name']){
  const changed=await executeSandbox({project,input:code,data:{current,regression,regressions:[regression,{...current,dataset:'other-fixed-sample'}],[mutation]:true},budget:{timeMs:5000,outputChars:32000}});
  assert.equal(changed.status,'failed',mutation);assert.match(changed.error??'',/analysis_repair_scope/,mutation);
  assert.equal(changed.events?.filter(event=>event.kind==='analysis-start').length,1,mutation);
 }
});


test('stale, empty, ambiguous and out-of-scope patches cannot execute a second analysis or rewrite the project',async()=>{
 const cases:[string,(args:Record<string,unknown>)=>Record<string,unknown>][]=[
  ['old base',args=>({...args,baseDigest:'0'.repeat(64)})],
  ['second file',args=>({...args,target:'src/main.ts'})],
  ['new budget',args=>({...args,budget:{timeMs:999999}})],
  ['new data',args=>({...args,data:{rows:[]}})],
  ['new privileges',args=>({...args,permissions:['network']})],
  ['system command',args=>({...args,command:'touch /tmp/unrelated-project-file'})],
  ['no change',args=>({...args,replace:args.find})],
  ['ambiguous match',args=>({...args,find:'data.rows',replace:'rows'})],
  ['claims only',()=>({answer:'已经修好并通过测试'})],
  ['unrelated lines',args=>({...args,replace:String(args.replace)+';\nconsole.log("unrelated");'})],
 ];
 const before=await reportIdentity(analysisRepairProject);
 for(const [label,alter] of cases){
  const result=await executeSandbox({project:analysisRepairProject,input:'分析销售',data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:repairModel([],alter)});
  assert.equal(result.status,'completed',label+': '+result.error);
  assert.equal(result.events?.filter(event=>event.kind==='analysis-start').length,1,label);
  assert.deepEqual((result.value as {facts:unknown[]}).facts,[],label);
 }
 assert.deepEqual(await reportIdentity(analysisRepairProject),before);
});

test('a plausible fix that breaks an old correct case is rejected, while a different correct expression passes',async()=>{
 for(const [replacement,accepted] of [
  ['quantity: data.rows.length ? 4 : 0',false],
  ['quantity: data.rows.reduce((sum,row) => sum + row.quantity, 0)',true],
  ['quantity: Function("return process.env.ANALYSIS_TEST_SECRET")()',false],
 ] as const){
  const result=await executeSandbox({project:analysisRepairProject,input:'分析销售',data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:repairModel([],args=>({...args,replace:replacement}))});
  assert.equal(result.status,'completed',result.error);
  assert.equal(result.events?.filter(event=>event.kind==='analysis-start').length,2);
  assert.equal((result.value as {facts:unknown[]}).facts.length,accepted?1:0,replacement);
  const receipt=result.events?.find(event=>event.kind==='tool-result'&&event.callId==='repair-analysis')?.output as {ok:boolean;failure?:{fields:string[]}};
  assert.equal(receipt.ok,accepted);
  if(replacement==='quantity: data.rows.length ? 4 : 0')assert.deepEqual(receipt.failure?.fields,['regressions.1']);
 }
});

test('data-derived exception text is retained locally but excluded from the model repair evidence',async()=>{
 const marker='synthetic-private-error-detail';const requests:ModelRequest[]=[];
 const next=repairModel(requests);
 const model:ModelHandler=async(request,context)=>{
  const response=await next(request,context);
  const call=response.output.find(item=>item.type==='function_call'&&item.name==='analyze_sales');
  if(call){const args=JSON.parse(String(call.arguments));args.code='export function analyze(data) { throw new Error(data.rows[0].product); }';call.arguments=JSON.stringify(args);}
  return response;
 };
 const result=await executeSandbox({project:analysisRepairProject,input:'分析销售',data:{...data,rows:data.rows.map(row=>({...row,product:marker}))},budget:{timeMs:5000,outputChars:32000}},{simulatedModel:model});
 assert.equal(result.status,'completed',result.error);
 const failure=(result.events!.find(event=>event.kind==='analysis-result')!.output as AnalysisResult).failure!;
 assert.equal(failure.kind,'runtime');assert.equal(failure.message,marker);assert.equal(failure.source?.file,'analysis.ts');
 assert.equal(JSON.stringify(requests).includes(marker),false);
 const returned=result.events!.find(event=>event.kind==='tool-result'&&event.callId==='original-analysis')!.output as {repair:{kind:string;source:{file:string}}};
 assert.equal(returned.repair.kind,'runtime');assert.equal(returned.repair.source.file,'analysis.ts');
});

test('current and regression data share the original row, byte and execution budgets',async()=>{
 const request={dataset:'all-inputs',filters:{month:'2026-10',region:'华东',channel:'online'},rows:[data.rows[0]]};
 const project={id:'business-assistant',version:'repair-shared-limits',entry:'main.ts',files:{'main.ts':`export async function run(input,adapters){adapters.registerTool('analyze',(_,context)=>context.analyze({code:input,data:adapters.data.current,regressions:adapters.data.regressions,name:'sales-analysis.json'}));return adapters.tool('analyze',{},'budgeted');}`}};
 const many=(count:number,product='A')=>({...request,rows:Array.from({length:count},(_,i)=>({...data.rows[0],id:'r'+i,product}))});
 for(const payload of [{current:many(33),regressions:[many(32)]},{current:many(20,'x'.repeat(120)),regressions:[many(20,'x'.repeat(120))]},{current:request,regressions:[request,request,request]}]){
  const result=await executeSandbox({project,input:'export function analyze(data){return data.rows.length;}',data:payload,budget:{timeMs:5000,outputChars:32000}});
  assert.equal(result.status,'failed');assert.match(result.error??'',/analysis_input/);assert.equal(result.events?.some(event=>event.kind==='analysis-start'),false);
 }
 const timed=await executeSandbox({project,input:'export function analyze(data){const start=Date.now();while(Date.now()-start<180){};return data.rows.length;}',data:{current:request,regressions:[request,request]},budget:{timeMs:400,outputChars:32000}});
 assert.equal(timed.status,'limited',timed.error);assert.equal(timed.events?.filter(event=>event.kind==='analysis-start').length,1);
 assert.equal(timed.events?.some(event=>event.kind==='final'||event.kind==='analysis-result'&&(event.output as AnalysisResult).artifact),false);
});

import { simulateProjectModel } from '../src/lib/execution/project-simulation';
test('the published simulated repair still executes both snippets and retains the first error in final history',async()=>{
 const result=await executeSandbox({project:analysisRepairProject,input:'分析2026-10华东线上销售额并修复错误',data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);
 assert.equal(result.events?.filter(event=>event.kind==='analysis-result').length,2);
 const final=result.value as {facts:{quantity:number}[];errors:{code:string}[]};
 assert.equal(final.facts[0].quantity,4);assert.deepEqual(final.errors.map(error=>error.code),['analysis_validation']);
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectRunOutput } from '../src/components/course/project-console';
test('the shared result view shows the actual bound repair diff and regression count without calling it a project edit',async()=>{
 const result=await executeSandbox({project:analysisRepairProject,input:'分析2026-10华东线上销售额',data,budget:{timeMs:5000,outputChars:16000}},{simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);
 const html=renderToStaticMarkup(createElement(ProjectRunOutput,{result,events:result.events??[],running:false}));
 assert.match(html,/本次修复差异/);assert.match(html,/当前数据与 2 个既定回归样例/);assert.match(html,/工程文件未被修改/);
 assert.match(html,/quantity: data.rows.length/);assert.match(html,/sum \+ g.quantity/);
});

test('all ECMAScript line terminators are rejected in both patch text fields before another analysis starts',async()=>{
 for(const separator of ['\n','\r','\u2028','\u2029'])for(const field of ['find','replace'] as const){
  const next=repairModel([],args=>({...args,...(field==='replace'?{replace:String(args.replace)+separator+'// unrelated'}:{find:'quantity: data.rows.length, groups,'+separator+'    rowIds:',replace:'quantity: groups.reduce((sum,g) => sum + g.quantity, 0), groups, rowIds:'})}));
  const model:ModelHandler=async(request,context)=>{const response=await next(request,context);const call=response.output.find(item=>item.type==='function_call'&&item.name==='analyze_sales');if(call){const args=JSON.parse(String(call.arguments));args.code=String(args.code).replaceAll('\n',separator);call.arguments=JSON.stringify(args);}return response;};
  const result=await executeSandbox({project:analysisRepairProject,input:'分析销售',data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:model});
  assert.equal(result.status,'completed',result.error);
  assert.equal(result.events?.filter(event=>event.kind==='analysis-start').length,1,field+': U+'+separator.charCodeAt(0).toString(16));
  assert.deepEqual((result.value as {facts:unknown[]}).facts,[]);
 }
});

import { createModelHandler } from '../src/lib/models/client';
import { handleModelRequest } from '../src/lib/models/server';
import { projectModelBudget, projectModelTarget } from '../src/lib/models/project';
test('real SDK mode applies only the returned bounded patch and never falls back to simulated repair',async()=>{
 const config={provider:'openai' as const,apiKey:'synthetic-repair-sdk-key',model:'fixture-model'};
 const requests:ModelRequest[]=[];const external=repairModel(requests);let calls=0;
 const model=createModelHandler(config,projectModelTarget,projectModelBudget,(_url,init)=>handleModelRequest(new Request('http://localhost/api/model',{method:'POST',headers:{'content-type':'application/json'},body:String(init?.body)}),async(_url,init)=>{
  calls++;const response=await external(JSON.parse(String(init?.body)),{signal:new AbortController().signal,onDelta:()=>{}});
  const delta=response.output_text?'data: '+JSON.stringify({type:'response.output_text.delta',delta:response.output_text})+'\n\n':'';
  return new Response(delta+'data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output:response.output,usage:{output_tokens:100}}})+'\n\n',{headers:{'content-type':'text/event-stream'}});
 }));
 const result=await executeSandbox({project:analysisRepairProject,mode:'real',input:'分析销售',data,budget:projectModelBudget},{model,simulatedModel:async()=>{throw new Error('unexpected fallback');}});
 assert.equal(result.status,'completed',JSON.stringify({error:result.error,calls,events:result.events?.map(event=>({kind:event.kind,label:event.label,chars:JSON.stringify(event.output??event.error??'').length}))}));assert.equal(calls,3);
 assert.equal(result.events?.filter(event=>event.kind==='analysis-result').length,2);
 assert.equal((result.value as {facts:{quantity:number}[]}).facts[0].quantity,4);
 assert.equal(JSON.stringify(result).includes(config.apiKey),false);
});
