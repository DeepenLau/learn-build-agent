import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { reportIdentity } from '../src/lib/project-course/report-store';
import { durableTaskProject } from '../src/lib/project-course/task-projects';
import type { ExecutionOptions } from '../src/lib/execution/types';

test('a durable query checkpoint resumes in a new sandbox by composing from saved facts without repeating the query',async()=>{
 const records=new Map<string,{revision:number;state:unknown}>();
 const task=async(operation:string,args:unknown)=>{
  if(operation==='context')return {...await reportIdentity(durableTaskProject),now:1000,runtime:{mode:'simulated',model:null,configured:true}};
  const input=args as {id:string;revision:number;state:unknown};
  if(operation==='lock')return true;
  if(operation==='load')return records.get(input.id)??null;
  if(operation==='save'){const previous=records.get(input.id);assert.equal(input.revision,previous?.revision??0);const next={revision:input.revision+1,state:structuredClone(input.state)};records.set(input.id,next);return structuredClone(next);}
  throw new Error('unexpected task operation');
 };
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task,simulatedModel:simulateProjectModel} as ExecutionOptions);
 const started=await run({action:'task-start',id:'saved-query',question:'2026-10华东线上销售额'});assert.equal(started.status,'completed',started.error);
 const queried=await run({action:'task-resume',id:'saved-query',steps:1});assert.equal(queried.status,'completed',queried.error);assert.equal((queried.value as {task:{position:string}}).task.position,'report');assert.equal(queried.events!.filter(event=>event.kind==='tool-result').length,1);
 const restored=await run({action:'task-resume',id:'saved-query',steps:1});assert.equal(restored.status,'completed',restored.error);assert.equal(restored.events!.filter(event=>event.kind==='tool-call').length,0);assert.equal(restored.events!.filter(event=>event.kind==='model-request').length,1);
 const state=(restored.value as {task:{position:string;facts:{amountCents:number;rowIds:string[]}[];report:{body:string}}}).task;assert.equal(state.position,'approval');assert.equal(state.facts[0].amountCents,120000);assert.deepEqual(state.facts[0].rowIds,['s5']);assert.ok(state.report.body);assert.equal(records.get('saved-query')!.revision,3);
});

import { ReportStore,emptyReportLedger } from '../src/lib/project-course/report-store';
test('a recovered approval reuses the trusted report receipt and never repeats confirmed delivery',async()=>{
 const records=new Map<string,{revision:number;state:unknown}>();let ledger=emptyReportLedger(),effects=0,now=1000;
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),result=change(draft);ledger=draft;return structuredClone(result);}},async()=>{effects++;return {status:'confirmed',message:'actual test boundary wrote once'};},()=>now);
 const task=async(operation:string,args:unknown)=>{
  if(operation==='context')return {...await reportIdentity(durableTaskProject),now,runtime:{mode:'simulated',model:null,configured:true}};
  const input=args as {id:string;revision:number;state:unknown};if(operation==='lock')return true;if(operation==='load')return records.get(input.id)??null;
  if(operation==='save'){assert.equal(input.revision,records.get(input.id)?.revision??0);const next={revision:input.revision+1,state:structuredClone(input.state)};records.set(input.id,next);return next;}throw new Error('unexpected operation');
 };
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task,report:reports.handler(durableTaskProject),simulatedModel:simulateProjectModel} as ExecutionOptions);
 assert.equal((await run({action:'task-start',id:'approval-task',question:'2026-10华东线上销售额'})).status,'completed');
 assert.equal((await run({action:'task-resume',id:'approval-task',steps:2})).status,'completed');
 now=2000;const waiting=await run({action:'task-resume',id:'approval-task',steps:1});assert.equal(waiting.status,'completed',waiting.error);
 assert.equal((waiting.value as {task:{updatedAt:number}}).task.updatedAt,2000);
 const record=(await reports.list())[0];assert.ok(record,'task persisted its specific report for review');assert.equal(record.state.status,'pending');assert.equal(effects,0);
 await reports.review(record.state.subject.reportId,record.binding,'approved');
 now=3000;const delivered=await run({action:'task-resume',id:'approval-task',steps:2});assert.equal(delivered.status,'completed',delivered.error);assert.equal((delivered.value as {task:{position:string}}).task.position,'complete');assert.equal(effects,1);assert.equal((delivered.value as {task:{updatedAt:number}}).task.updatedAt,3000);assert.equal(delivered.events!.filter(event=>event.kind==='model-request'||event.kind==='tool-call').length,0);
 await reports.review(record.state.subject.reportId,record.binding,'revoked');
 const repeated=await run({action:'task-resume',id:'approval-task',steps:2});assert.equal(repeated.status,'completed',repeated.error);assert.equal(effects,1);assert.equal((repeated.value as {task:{position:string}}).task.position,'complete');
});

import { TaskStore,emptyTaskDatabase } from '../src/lib/project-course/task-store';
test('concurrent resumes acquire one task lease and the next sandbox advances from the saved query',async()=>{
 let database=emptyTaskDatabase();const active=new Set<string>();
 const store=new TaskStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);},async lock(key){if(active.has(key))return null;active.add(key);return ()=>{active.delete(key);};}},()=>1000);
 const runtime={mode:'simulated' as const,model:null,configured:true};
 const run=(input:unknown,model=simulateProjectModel)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task:store.handler(durableTaskProject,runtime),simulatedModel:model});
 assert.equal((await run({action:'task-start',id:'concurrent',question:'2026-10华东线上销售额'})).status,'completed');
 let entered!:()=>void,release!:()=>void;const started=new Promise<void>(resolve=>{entered=resolve;}),gate=new Promise<void>(resolve=>{release=resolve;});
 const pending=run({action:'task-resume',id:'concurrent',steps:1},async(request,context)=>{entered();await gate;return simulateProjectModel(request,context);});await started;
 const duplicate=await run({action:'task-resume',id:'concurrent',steps:1});assert.equal(duplicate.status,'failed');assert.match(duplicate.error!,/task_busy/);assert.equal(duplicate.events!.filter(event=>event.kind==='model-request').length,0);
 release();assert.equal((await pending).status,'completed');assert.equal(active.size,0);
 const next=await run({action:'task-resume',id:'concurrent',steps:1});assert.equal(next.status,'completed',next.error);assert.equal(next.events!.filter(event=>event.kind==='tool-call').length,0);assert.equal(active.size,0);
});

test('invalid checkpoints and a real task without its current model configuration cannot dispatch or overwrite saved facts',async()=>{
 let database=emptyTaskDatabase(),runtime={mode:'real' as 'simulated'|'real',model:{provider:'openai' as const,model:'course-transport-fixture'} as {provider:'openai';model:string}|null,configured:true};
 const store=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(){return ()=>{};}},()=>1000);
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,mode:runtime.mode,budget:{timeMs:5000,outputChars:32000}},{task:store.handler(durableTaskProject,runtime),model:simulateProjectModel,simulatedModel:simulateProjectModel});
 const configured=runtime;runtime={mode:'real',model:null,configured:false};
 const missingAtStart=await run({action:'task-start',id:'unconfigured-task',question:'2026-10华东线上销售额'});assert.equal(missingAtStart.status,'failed');assert.match(missingAtStart.error!,/task_configuration/);assert.deepEqual(await store.list(durableTaskProject.id),[]);runtime=configured;
 assert.equal((await run({action:'task-start',id:'real-task',question:'2026-10华东线上销售额'})).status,'completed');
 assert.equal((await run({action:'task-resume',id:'real-task',steps:1})).status,'completed');
 const original=structuredClone(database);runtime={mode:'simulated',model:null,configured:false};
 const visible=await run({action:'task-inspect',id:'real-task'});assert.equal(visible.status,'completed',visible.error);assert.equal((visible.value as {task:{facts:{amountCents:number}[]}}).task.facts[0].amountCents,120000);
 const unavailable=await run({action:'task-resume',id:'real-task',steps:1});assert.equal(unavailable.status,'failed');assert.match(unavailable.error!,/task_configuration/);assert.equal(unavailable.events!.filter(event=>event.kind==='model-request').length,0);assert.deepEqual(database,original);
 for(const mutate of [
  (state:Record<string,unknown>)=>{delete state.question;},(state:Record<string,unknown>)=>{state.schema=2;},(state:Record<string,unknown>)=>{state.position='query';},(state:Record<string,unknown>)=>{state.id='other-task';},(state:Record<string,unknown>)=>{state.apiKey='fixture-secret';},(state:Record<string,unknown>)=>{state.queryContext={schema:2,id:123,next:0,turns:[],summary:{}};},
 ]){
  database=structuredClone(original);mutate(database.projects[durableTaskProject.id]['real-task'].state as Record<string,unknown>);const before=JSON.stringify(database);
  const bad=await run({action:'task-inspect',id:'real-task'});assert.equal(bad.status,'failed');assert.match(bad.error!,/task_invalid/);assert.equal(bad.events!.filter(event=>event.kind==='model-request').length,0);assert.equal(JSON.stringify(database),before);
 }
 database=structuredClone(original);(database.projects[durableTaskProject.id]['real-task'].state as {project:{sourceDigest:string}}).project.sourceDigest='0'.repeat(64);
 const changed=await run({action:'task-inspect',id:'real-task'});assert.equal(changed.status,'failed');assert.match(changed.error!,/task_source_changed/);
});

test('expired task approval needs an explicit fresh request and never regenerates saved facts or report',async()=>{
 let database=emptyTaskDatabase(),ledger=emptyReportLedger(),now=1000,effects=0;
 const tasks=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(){return()=>{};}},()=>now);
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),value=change(draft);ledger=draft;return structuredClone(value);}},async()=>{effects++;return {status:'confirmed',message:'written'};},()=>now);
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task:tasks.handler(durableTaskProject,{mode:'simulated',model:null,configured:true}),report:reports.handler(durableTaskProject),simulatedModel:simulateProjectModel});
 for(const input of [{action:'task-start',id:'expired-task',question:'2026-10华东线上销售额'},{action:'task-resume',id:'expired-task',steps:2},{action:'task-resume',id:'expired-task',steps:1}]){const result=await run(input);assert.equal(result.status,'completed',result.error);}
 const before=(await reports.list())[0];await reports.review(before.state.subject.reportId,before.binding,'approved');now=302000;
 const expired=await run({action:'task-resume',id:'expired-task',steps:2});assert.equal(expired.status,'failed');assert.match(expired.error!,/report_expired/);assert.equal(effects,0);
 const renewed=await run({action:'task-request',id:'expired-task',requestId:'new-explicit-request',ttlMs:60000});assert.equal(renewed.status,'completed',renewed.error);assert.equal(renewed.events!.filter(event=>event.kind==='model-request'||event.kind==='tool-call').length,0);const after=(await reports.list())[0];assert.equal(after.state.subject.artifact,before.state.subject.artifact);assert.equal(after.state.subject.expiresAt,362000);assert.equal(after.grant,undefined);assert.notEqual(after.binding,before.binding);
 await reports.review(after.state.subject.reportId,after.binding,'approved');assert.equal((await run({action:'task-resume',id:'expired-task',steps:2})).status,'completed');assert.equal(effects,1);
});

test('save failure never claims a checkpoint, and lost delivery confirmation becomes review without another delivery attempt',async()=>{
 let database=emptyTaskDatabase(),ledger=emptyReportLedger(),failTaskSave=true,loseConfirmation=false,effects=0,deliveryCalls=0;
 const tasks=new TaskStore({async transact(change){const draft=structuredClone(database),before=JSON.stringify(draft),value=change(draft);if(failTaskSave&&JSON.stringify(draft)!==before)throw new Error('task_write_failed');database=draft;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),value=change(draft);if(loseConfirmation&&Object.values(draft.effects).some(receipt=>receipt.status==='confirmed'))throw new Error('receipt_save_failed');ledger=draft;return structuredClone(value);}},async()=>{effects++;return {status:'confirmed',message:'written but acknowledgement may be lost'};},()=>1000);
 const run=(input:unknown)=>{const report=reports.handler(durableTaskProject);return executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task:tasks.handler(durableTaskProject,{mode:'simulated',model:null,configured:true}),report:async(operation,args)=>{if(operation==='deliver')deliveryCalls++;return report(operation,args);},simulatedModel:simulateProjectModel});};
 const failed=await run({action:'task-start',id:'unknown-task',question:'2026-10华东线上销售额'});assert.equal(failed.status,'failed');assert.match(failed.error!,/task_storage_error/);assert.equal(failed.value,undefined);assert.deepEqual(await tasks.list(durableTaskProject.id),[]);
 failTaskSave=false;for(const input of [{action:'task-start',id:'unknown-task',question:'2026-10华东线上销售额'},{action:'task-resume',id:'unknown-task',steps:2},{action:'task-resume',id:'unknown-task',steps:1}])assert.equal((await run(input)).status,'completed');
 const record=(await reports.list())[0];await reports.review(record.state.subject.reportId,record.binding,'approved');assert.equal((await run({action:'task-resume',id:'unknown-task',steps:1})).status,'completed');
 loseConfirmation=true;const lost=await run({action:'task-resume',id:'unknown-task',steps:1});assert.equal(lost.status,'failed');assert.match(lost.error!,/report_storage/);assert.doesNotMatch(JSON.stringify(lost),/receipt_save_failed/);assert.equal(effects,1);assert.equal(deliveryCalls,1);
 loseConfirmation=false;const resumed=await run({action:'task-resume',id:'unknown-task',steps:2});assert.equal(resumed.status,'completed',resumed.error);assert.equal((resumed.value as {task:{position:string}}).task.position,'needs-review');assert.equal(effects,1);assert.equal(deliveryCalls,1);
 const cached=database.projects[durableTaskProject.id]['unknown-task'].state as {position:string;approval:{effect:{status:string}}};cached.position='complete';cached.approval.effect.status='confirmed';const inconsistent=await run({action:'task-inspect',id:'unknown-task'});assert.equal(inconsistent.status,'failed');assert.match(inconsistent.error!,/task_effect_mismatch/);
 const another=await run({action:'task-request',id:'unknown-task',requestId:'try-again',ttlMs:60000});assert.equal(another.status,'failed');assert.match(another.error!,/task_effect_recorded/);assert.equal(effects,1);
});

import {projectLessons} from '../src/lib/project-course/lessons';import {runProjectChecks} from '../src/lib/project-course/guide-checks';import {taskSerializableProject,taskSerializableStarter,taskCheckpointStarter,taskRecoveryStarter,taskRecoveryChallenge} from '../src/lib/project-course/task-projects';
test('task checks reject missing validation, fake saves and replay while accepting an equivalent bounded loop',async()=>{
 const json=projectLessons.find(lesson=>lesson.id==='serialize-task-state')!,unsafe=structuredClone(taskSerializableProject);unsafe.files['src/task-snapshot.ts']=taskSerializableStarter.files['src/task-snapshot.ts'];
 const invalid=await runProjectChecks(json,{project:unsafe,revision:1});assert.equal(invalid.status,'failed');assert.equal(invalid.rows.find(row=>row.id==='json-version')?.passed,false);
 for(const [id,project,row]of [['save-task-checkpoint',taskCheckpointStarter,'query'],['validate-task-resume',taskRecoveryStarter,'changed-source'],['recover-task-without-replay',taskRecoveryChallenge,'unknown-repeat']] as const){const checked=await runProjectChecks(projectLessons.find(lesson=>lesson.id===id)!,{project,revision:1});assert.equal(checked.status,'failed');assert.equal(checked.rows.find(item=>item.id===row)?.passed,false);}
 const equivalent=structuredClone(durableTaskProject);equivalent.files['src/task-run.ts']=equivalent.files['src/task-run.ts'].replace('step++','step+=1');const checked=await runProjectChecks(projectLessons.find(lesson=>lesson.id==='recover-task-without-replay')!,{project:equivalent,revision:2});assert.equal(checked.status,'passed',JSON.stringify(checked.rows.filter(row=>!row.passed)));
});

import {personalBeforeTasks,continuedTaskProject} from './fixtures/task-continuation';
test('the personal report project continues through minimal task wiring while keeping all question guards and original instructions',async()=>{
 const before=personalBeforeTasks(),project=continuedTaskProject();for(const file of ['src/prompt.ts','src/sales-query.ts','src/tools.ts','src/model.ts','src/budget.ts'])assert.equal(project.files[file],before.files[file],file);assert.match(project.files['src/report.ts'],/我的报告先写范围/);
 const checked=await runProjectChecks(projectLessons.find(lesson=>lesson.id==='recover-task-without-replay')!,{project,revision:1});assert.equal(checked.status,'passed',JSON.stringify(checked.rows.filter(row=>!row.passed)));
 let database=emptyTaskDatabase();const store=new TaskStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const run=(input:unknown)=>executeSandbox({project,input,budget:{timeMs:5000,outputChars:32000}},{task:store.handler(project,{mode:'simulated',model:null,configured:true}),simulatedModel:simulateProjectModel});
 for(const input of ['私密问题',{action:'prepare',id:'denied',requestId:'denied-request',question:'私密问题'},{action:'task-start',id:'denied-task',question:'私密问题'}]){const denied=await run(input);assert.equal(denied.status,'failed');assert.match(denied.error!,/personal_input_guard/);assert.equal(denied.events!.filter(event=>event.kind==='model-request').length,0);}
 assert.deepEqual(await store.list(project.id),[]);const result=await run('  2026-10华东线上销售额  ');assert.equal(result.status,'completed',result.error);const requests=result.events!.filter(event=>event.kind==='model-request').map(event=>event.input as {instructions:string});assert.match(requests[0].instructions,/保持我的简短表达/);const preview=await run({action:'preview-report',question:'2026-10华东线上销售额'});assert.equal(preview.status,'completed',preview.error);assert.match((preview.events!.filter(event=>event.kind==='model-request').at(-1)!.input as {instructions:string}).instructions,/我的报告先写范围/);
});

test('task storage diagnostics keep safe recovery paths without exposing raw secrets or absolute directories',async()=>{
 const digest='a'.repeat(64);
 for(const [fault,expected]of [
  [new Error('sk-storage-fixture-secret /private/tmp/customer-directory'),'task_storage_error'],
  [new Error('task_lock_unknown：owner at /private/tmp/customer-directory/.course-tasks/run-'+digest+'.lock'),'task_lock_unknown'],
 ] as const){
  const store=new TaskStore({async transact(){throw fault;},async lock(){if(expected==='task_lock_unknown')throw fault;return()=>{};}});
  const result=await executeSandbox({project:durableTaskProject,input:{action:'task-start',id:'diagnostic',question:'2026-10华东线上销售额'}},{task:store.handler(durableTaskProject,{mode:'simulated',model:null,configured:true}),simulatedModel:simulateProjectModel});
  assert.equal(result.status,'failed');assert.ok(result.error!.includes(expected));const visible=JSON.stringify(result);assert.ok(!visible.includes('sk-storage-fixture-secret'));assert.ok(!visible.includes('/private/tmp/customer-directory'));if(expected==='task_lock_unknown')assert.ok(result.error!.includes('.course-tasks/run-'+digest+'.lock'));
 }
});

test('trusted analysis-only and MCP query runs cannot receive the parent task capability',async()=>{
 let calls=0;const task=async()=>{calls++;throw new Error('must not reach task storage');};
 const analysis=await executeSandbox({project:{id:'task-analysis-scope',version:'v1',entry:'main.ts',files:{'main.ts':"export function analyze(){return {task:typeof (globalThis as any).__projectAdapters?.task};}"}},data:{},budget:{timeMs:5000}},{analysisOnly:true,task});assert.equal(analysis.status,'completed',analysis.error);assert.deepEqual(analysis.value,{task:'undefined'});
 const project={id:'task-mcp-scope',version:'v1',entry:'main.ts',files:{'main.ts':'export function run(){return null;}', 'src/mcp-service.ts':"const adapters=(globalThis as any).__projectAdapters;export function createMcpTools(){return [{name:'probe',description:'probe',inputSchema:{type:'object'},execute:()=>({task:typeof adapters.task})}];}"}};
 const mcp=await executeSandbox({project,input:{kind:'call',name:'probe',arguments:{}},budget:{timeMs:5000}},{mcpQuery:true,mcp:null,task});assert.equal(mcp.status,'completed',mcp.error);assert.deepEqual(mcp.value,{ok:true,value:{task:'undefined'}});assert.equal(calls,0);
});
