import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {ModelError} from '../src/lib/models/config';
import type {ProjectSource} from '../src/lib/execution/types';
const probe=(code:string):ProjectSource=>({id:'business-assistant',version:'retry-probe',entry:'src/main.ts',files:{'src/main.ts':code}});
test('editable code receives only safe structured model failure fields and a monotonic resource allowance',async()=>{
 const result=await executeSandbox({project:probe(`export async function run(_,a){let fault;try{await a.model({input:'x',max_output_tokens:30});}catch(e){fault={code:e.code,retryAfterMs:e.retryAfterMs,remainingMs:e.remainingMs,secret:e.secret};}const before=await a.resources();await a.resources({maxRequests:0});await a.resources({maxRequests:10});return {fault,before,after:await a.resources()};}`),input:null,mode:'real',budget:{timeMs:5000,outputChars:32000}},{model:async()=>{const error=new ModelError('rate_limit',{retryAfterMs:1200,remainingMs:5000});Object.assign(error,{secret:'private-sentinel'});throw error;}});
 assert.equal(result.status,'completed',result.error);const value=result.value as {fault:unknown;before:{used:{maxRequests:number}};after:{remaining:{maxRequests:number}}};assert.deepEqual(value.fault,{code:'rate_limit',retryAfterMs:1200,remainingMs:5000});assert.equal(value.before.used.maxRequests,1);assert.equal(value.after.remaining.maxRequests,0);assert.ok(!JSON.stringify(result).includes('private-sentinel'));
});

import {retryTaskProject} from '../src/lib/project-course/retry-projects';
import {TaskStore,emptyTaskDatabase} from '../src/lib/project-course/task-store';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import type {ExecutionOptions,ModelHandler,SandboxResult} from '../src/lib/execution/types';
function fixture(project=retryTaskProject){let database=emptyTaskDatabase();const locks=new Set<string>();const store=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(key){if(locks.has(key))return null;locks.add(key);return()=>{locks.delete(key);};}});const run=(input:unknown,model:ModelHandler=simulateProjectModel,options:ExecutionOptions={})=>executeSandbox({project,input,budget:{timeMs:5000,outputChars:32000,maxOutputTokens:16000,maxSteps:64,maxRequests:8}},{task:store.handler(project,{mode:'simulated',model:null,configured:true}),simulatedModel:model,...options});return{run,store,project};}
const taskOf=(r:SandboxResult)=>{assert.equal(r.status,'completed',r.error);return (r.value as {task:{position:string;facts:{amountCents:number;rowIds:string[]}[];retry:{status:string;used:Record<string,number>;facts:{amountCents:number;rowIds:string[]}[];attempts:{failure?:{code:string}}[];toolAttempts:{failure?:{code:string};analysisId?:string}[];handoff:{firstError:{code:string};question:string;costUncertain:boolean}}}}).task;};
test('three matching temporary failures stop with safe evidence and a fresh sandbox cannot restart the task retry chain',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'three',question:'2026-10华东线上销售额'});let calls=0;
 const failed=await f.run({action:'task-resume',id:'three'},async()=>{calls++;const e=new ModelError('network');e.message='different private wording '+calls;throw e;});const task=taskOf(failed);
 assert.equal(calls,3);assert.equal(task.retry.status,'handoff');assert.equal(task.retry.attempts.length,3);assert.equal(task.retry.handoff.firstError.code,'network');assert.equal(task.retry.handoff.question,'2026-10华东线上销售额');assert.equal(failed.events!.filter(e=>e.kind==='wait-start').length,2);
 const repeated=await f.run({action:'task-resume',id:'three'},async()=>{calls++;throw new Error('must not call');});assert.equal(taskOf(repeated).retry.status,'handoff');assert.equal(calls,3);assert.ok(!JSON.stringify(task).includes('private wording'));
});
test('handoff retains verified facts when the final model request fails and ignores private error prose',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'facts',question:'2026-10华东线上销售额'});
 const result=await f.run({action:'task-resume',id:'facts'},async(request,context)=>{
  if(Array.isArray(request.input)&&request.input.some(item=>item&&typeof item==='object'&&'type' in item&&item.type==='function_call_output')){const error=new ModelError('authentication');error.message='Bearer private-sentinel';throw error;}return simulateProjectModel(request,context);
 });const task=taskOf(result);assert.equal(task.retry.status,'handoff');assert.equal(task.retry.attempts.length,2);assert.equal(task.retry.facts[0].amountCents,120000);assert.deepEqual(task.retry.facts[0].rowIds,['s5']);assert.ok(!JSON.stringify(result).includes('private-sentinel'));
});
test('known backoff waits in real time, while unknown/equal/over-budget waits and authorization never retry',async()=>{
 for(const [code,timing] of [['authentication',{}],['permission',{}],['rate_limit',{}],['rate_limit',{retryAfterMs:5000,remainingMs:5000}],['rate_limit',{retryAfterMs:6000,remainingMs:5000}]] as const){
  const f=fixture();await f.run({action:'task-start',id:'no-retry',question:'2026-10华东线上销售额'});let calls=0;const result=await f.run({action:'task-resume',id:'no-retry'},async()=>{calls++;throw new ModelError(code,timing);});assert.equal(taskOf(result).retry.status,'handoff');assert.equal(calls,1);assert.equal(result.events!.filter(e=>e.kind==='wait-start').length,0);
 }
 const f=fixture();await f.run({action:'task-start',id:'backoff',question:'2026-10华东线上销售额'});let first=true;const times:number[]=[];
 const result=await f.run({action:'task-resume',id:'backoff'},async(request,context)=>{times.push(Date.now());if(first){first=false;throw new ModelError('rate_limit',{retryAfterMs:1150});}return simulateProjectModel(request,context);});assert.equal(taskOf(result).position,'report');assert.ok(times[1]-times[0]>=1150);assert.equal(result.events!.filter(e=>e.kind==='wait-end').length,1);
});
test('cancelled waits leave a durable running intent; recovery hands off with unchanged attempts and no late dispatch',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'cancel',question:'2026-10华东线上销售额'});const controller=new AbortController();let calls=0;
 const result=await f.run({action:'task-resume',id:'cancel'},async()=>{calls++;throw new ModelError('rate_limit',{retryAfterMs:1200});},{signal:controller.signal,onEvent:event=>{if(event.kind==='wait-start')setTimeout(()=>controller.abort(),30);}});assert.equal(result.status,'stopped');await new Promise(resolve=>setTimeout(resolve,150));assert.equal(calls,1);
 const recovered=await f.run({action:'task-resume',id:'cancel'},async()=>{calls++;throw new Error('must not restart');});const task=taskOf(recovered);assert.equal(task.retry.status,'handoff');assert.equal(task.retry.handoff.costUncertain,true);assert.equal(task.retry.attempts.length,1);assert.equal(recovered.events!.filter(e=>e.kind==='model-request'||e.kind==='wait-start').length,0);assert.equal(calls,1);
});
test('a lost in-flight model result cannot publish late facts or receive a fresh allowance on resume',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'late',question:'2026-10华东线上销售额'});const controller=new AbortController();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});const events:string[]=[];
 const running=f.run({action:'task-resume',id:'late'},async(request,context)=>{setTimeout(()=>controller.abort(),10);await gate;return simulateProjectModel(request,{...context,signal:new AbortController().signal});},{signal:controller.signal,onEvent:e=>events.push(e.kind)});
 const stopped=await running;assert.equal(stopped.status,'stopped');const count=events.length;release();await new Promise(resolve=>setTimeout(resolve,200));assert.equal(events.length,count);assert.ok(!events.includes('tool-call'));
 const resumed=taskOf(await f.run({action:'task-resume',id:'late'}));assert.equal(resumed.retry.attempts.length,1);assert.equal(resumed.retry.status,'handoff');assert.equal(resumed.retry.facts.length,0);
});
test('resource clamps reject invalid caps, enforce zero and cannot be reopened by a second helper',async()=>{
 for(const literal of ['{timeMs:NaN}','{timeMs:Infinity}','{extra:3}','{maxRequests:-1}']){const result=await executeSandbox({project:probe(`export async function run(_,a){await a.resources(${literal});return true;}`),input:null,budget:{timeMs:3000}});assert.equal(result.status,'failed');assert.match(result.error!,/invalid_resources/);}
 for(const limit of ['maxRequests','maxSteps','maxOutputTokens','timeMs']){let calls=0;const result=await executeSandbox({project:probe(`export async function run(_,a){await a.resources({${limit}:0});await a.resources({${limit}:99999});await a.model({input:'x',max_output_tokens:20});}`),input:null,mode:'real',budget:{timeMs:3000}},{model:async()=>{calls++;return{output:[],output_text:'x'};}});assert.equal(result.status,'limited',result.error);assert.equal(calls,0);}
});
import {retryLessons} from '../src/lib/project-course/retry-lessons';
import {runProjectChecks} from '../src/lib/project-course/guide-checks';
test('each retry lesson checks its actual current multi-file project under the public UI budget',async()=>{
 for(const lesson of retryLessons){const report=await runProjectChecks(lesson,{project:lesson.reference,revision:7});assert.equal(report.status,'passed',JSON.stringify({lesson:lesson.id,rows:report.rows.filter(row=>!row.passed).map(({id,error,evidence})=>({id,error,evidence}))}));}
});
test('moving to another model helper does not reset matching failures and preserves the first error',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'helpers',question:'2026-10华东线上销售额'});let firstRequestFailures=0;
 const result=await f.run({action:'task-resume',id:'helpers'},async(request,context)=>{const isFinal=Array.isArray(request.input)&&request.input.some(x=>x&&typeof x==='object'&&'type'in x&&x.type==='function_call_output');if(isFinal||firstRequestFailures++<2)throw new ModelError('network');return simulateProjectModel(request,context);});const state=taskOf(result);assert.equal(state.retry.attempts.length,4);assert.equal(state.retry.attempts.filter((a:{failure?:{code:string}})=>a.failure?.code==='network').length,3);assert.equal(result.events!.filter(e=>e.kind==='wait-start').length,2);assert.equal(state.retry.facts[0].amountCents,120000);
});
test('saved request consumption blocks the report phase and checkpoint failure cannot dispatch the unrecorded intent',async()=>{
 const limited=structuredClone(retryTaskProject);limited.files['src/retry-contract.ts']=limited.files['src/retry-contract.ts'].replace('maxRequests:8,maxSteps:64','maxRequests:2,maxSteps:64');const f=fixture(limited);
 await f.run({action:'task-start',id:'budget',question:'2026-10华东线上销售额'});const queried=taskOf(await f.run({action:'task-resume',id:'budget'}));assert.equal(queried.retry.used.maxRequests,2);
 const result=await f.run({action:'task-resume',id:'budget'});assert.equal(taskOf(result).retry.status,'handoff');assert.equal(result.events!.filter(e=>e.kind==='model-request').length,0);assert.equal(taskOf(result).facts[0].amountCents,120000);
 const g=fixture();await g.run({action:'task-start',id:'save-fails',question:'2026-10华东线上销售额'});const original=g.store.handler(g.project,{mode:'simulated',model:null,configured:true});let calls=0;
 const broken:NonNullable<ExecutionOptions['task']>=async(op,args)=>{if(op==='save')throw new Error('task_storage_error');return original(op,args);};broken.close=original.close;
 const failed=await g.run({action:'task-resume',id:'save-fails'},async()=>{calls++;throw new Error('must not run');},{task:broken});assert.equal(failed.status,'failed');assert.equal(calls,0);
});
test('analysis still executes and repairs only its original fragment twice under the parent allowance',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'analysis',question:'分析2026-10销售额并生成JSON产物'});const result=await f.run({action:'task-resume',id:'analysis'},(request,context)=>simulateProjectModel(request,context,'repair-repeat-error'));
 const state=taskOf(result);assert.equal(result.events!.filter(e=>e.kind==='analysis-start').length,2);assert.equal(state.retry.used.maxAnalysisAttempts,2);assert.equal(state.retry.status,'handoff');assert.equal(state.retry.toolAttempts.length,2);assert.ok(state.retry.toolAttempts.every(a=>a.failure?.code==='analysis_validation'&&a.analysisId));assert.equal(state.retry.handoff.firstError.code,'analysis_validation');
 const repeated=await f.run({action:'task-resume',id:'analysis'});assert.equal(taskOf(repeated).retry.status,'handoff');assert.equal(repeated.events!.filter(e=>e.kind==='analysis-start'||e.kind==='model-request').length,0);
});
import {continuedRetryProject,personalBeforeRetry} from './fixtures/retry-continuation';
test('personal task and analysis wiring preserves guards, prompts and calculations while adding retries',async()=>{
 const before=personalBeforeRetry(),project=continuedRetryProject();assert.equal(project.files['src/sales-query.ts'],before.files['src/sales-query.ts']);assert.equal(project.files['src/report.ts'],before.files['src/report.ts']);assert.ok(project.files['src/prompt.ts'].includes('保持我的简短表达'));
 const f=fixture(project);const guard=await f.run({action:'task-start',id:'private',question:' 私密输入 '});assert.equal(guard.status,'failed');assert.match(guard.error!,/personal_input_guard/);assert.deepEqual(await f.store.list(project.id),[]);
 await f.run({action:'task-start',id:'personal',question:' 2026-10华东线上销售额 '});const result=await f.run({action:'task-resume',id:'personal'},(request,context)=>simulateProjectModel(request,context,'retry-final-network'));const state=taskOf(result);assert.equal(state.retry.facts[0].amountCents,120000);assert.equal(state.retry.attempts.length,4);assert.ok(result.events!.filter(e=>e.kind==='model-request').every(e=>String((e.input as {instructions:string}).instructions).includes('保持我的简短表达')));
 const report=await runProjectChecks(retryLessons.at(-1)!,{project,revision:13});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(r=>!r.passed)));
});
test('the challenge detects quota reset and accepts a different fact deduplication implementation',async()=>{
 const lesson=retryLessons.at(-1)!;const broken=await runProjectChecks(lesson,{project:lesson.starter,revision:3});assert.equal(broken.status,'failed');assert.ok(broken.rows.some(row=>['repeat','recover-stop'].includes(row.id)&&!row.passed));
 const equivalent=structuredClone(lesson.reference);equivalent.files['src/retry-run.ts']=equivalent.files['src/retry-run.ts'].replace('!ledger.facts.some(f=>factKey(f)===factKey(parsed.data))','ledger.facts.every(f=>factKey(f)!==factKey(parsed.data))');assert.equal((await runProjectChecks(lesson,{project:equivalent,revision:4})).status,'passed');
});
test('a persisted task missing its retry ledger is rejected without dispatch or overwriting the record',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'missing-ledger',question:'2026-10华东线上销售额'});await f.run({action:'task-resume',id:'missing-ledger'},async()=>{throw new ModelError('network');});
 const io=f.store.handler(f.project,{mode:'simulated',model:null,configured:true});await io('lock',{id:'missing-ledger'});const record=await io('load',{id:'missing-ledger'}) as {revision:number;state:Record<string,unknown>};delete record.state.retry;await io('save',{id:'missing-ledger',revision:record.revision,state:record.state});await io.close?.();
 let writes=0,calls=0;const delegate=f.store.handler(f.project,{mode:'simulated',model:null,configured:true});const observed:NonNullable<ExecutionOptions['task']>=async(op,args)=>{if(op==='save')writes++;return delegate(op,args);};observed.close=delegate.close;
 const result=await f.run({action:'task-resume',id:'missing-ledger'},async(req,ctx)=>{calls++;return simulateProjectModel(req,ctx);},{task:observed});assert.equal(result.status,'failed');assert.match(result.error!,/task_invalid/);assert.equal(calls,0);assert.equal(writes,0);
 const read=f.store.handler(f.project,{mode:'simulated',model:null,configured:true});await read('lock',{id:'missing-ledger'});const after=await read('load',{id:'missing-ledger'}) as {revision:number;state:unknown};assert.deepEqual(after.state,record.state);assert.equal(after.revision,record.revision+1);await read.close?.();
});
test('failed streamed output consumes the same token allowance and limit recovery cannot dispatch again',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'output-budget',question:'2026-10华东线上销售额'});let calls=0;const caps:number[]=[];
 const result=await executeSandbox({project:f.project,input:{action:'task-resume',id:'output-budget'},budget:{timeMs:5000,outputChars:16000,maxOutputTokens:800,maxSteps:24}},{task:f.store.handler(f.project,{mode:'simulated',model:null,configured:true}),simulatedModel:async(request,context)=>{calls++;caps.push(request.max_output_tokens!);context.onDelta('x'.repeat(600));throw new ModelError('network');}});
 assert.equal(result.status,'limited');assert.equal(calls,2);assert.deepEqual(caps,[736,136]);const recovered=await f.run({action:'task-resume',id:'output-budget'});assert.equal(taskOf(recovered).retry.status,'handoff');assert.equal(recovered.events!.filter(e=>e.kind==='model-request').length,0);
});
test('normal empty facts remain a result, while confined runtimes have no resource-control capability',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'empty',question:'2026-10华东线上销售额'});const result=await executeSandbox({project:f.project,input:{action:'task-resume',id:'empty'},data:{dataset:'empty-retry-v1',rows:[]},budget:{timeMs:5000,outputChars:16000,maxOutputTokens:4000,maxSteps:24}},{task:f.store.handler(f.project,{mode:'simulated',model:null,configured:true}),simulatedModel:simulateProjectModel});assert.equal(taskOf(result).position,'report');assert.equal(taskOf(result).retry.status,'ready');assert.equal(result.events!.filter(e=>e.kind==='wait-start').length,0);
 const analysis=await executeSandbox({project:{id:'resource-scope',version:'1',entry:'main.ts',files:{'main.ts':'export function analyze(){return typeof globalThis.__projectAdapters?.resources;}'}},data:{},budget:{timeMs:5000}},{analysisOnly:true});assert.equal(analysis.value,'undefined');
 const project={id:'resource-scope',version:'1',entry:'main.ts',files:{'main.ts':'export function run(){return null;}','src/mcp-service.ts':"const adapters=globalThis.__projectAdapters;export function createMcpTools(){return [{name:'probe',description:'probe',inputSchema:{type:'object'},execute:()=>typeof adapters.resources}];}"}};const mcp=await executeSandbox({project,input:{kind:'call',name:'probe',arguments:{}},budget:{timeMs:5000}},{mcpQuery:true,mcp:null});assert.deepEqual(mcp.value,{ok:true,value:'undefined'});
});
test('catching an exhausted helper and calling the same or a new session cannot dispatch a fourth request',async()=>{
 const project=structuredClone(retryTaskProject);project.files['src/task-run.ts']=project.files['src/task-run.ts'].replace('catch(error){await session.fail(error);}',"catch(error){try{await session.adapters.model({input:'same closed helper',max_output_tokens:32});}catch{}const reopened=await retrySession(state,adapters,save);if(reopened){try{await reopened.adapters.model({input:'new closed helper',max_output_tokens:32});}catch{}}try{await session.adapters.tool('query_sales',{month:'2026-10',region:'华东',channel:'online'},'closed-tool');}catch{}await session.fail(error);}");
 const f=fixture(project);await f.run({action:'task-start',id:'closed-helper',question:'2026-10华东线上销售额'});let calls=0;const result=await f.run({action:'task-resume',id:'closed-helper'},async()=>{calls++;throw new ModelError('network');});assert.equal(taskOf(result).retry.status,'handoff');assert.equal(calls,3);assert.equal(taskOf(result).retry.attempts.length,3);assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,0);
});
