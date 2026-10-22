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
 const records=new Map<string,{revision:number;state:unknown}>();let ledger=emptyReportLedger(),effects=0;
 const reports=new ReportStore({async transact(change){const draft=structuredClone(ledger),result=change(draft);ledger=draft;return structuredClone(result);}},async()=>{effects++;return {status:'confirmed',message:'actual test boundary wrote once'};},()=>1000);
 const task=async(operation:string,args:unknown)=>{
  if(operation==='context')return {...await reportIdentity(durableTaskProject),now:1000,runtime:{mode:'simulated',model:null,configured:true}};
  const input=args as {id:string;revision:number;state:unknown};if(operation==='lock')return true;if(operation==='load')return records.get(input.id)??null;
  if(operation==='save'){assert.equal(input.revision,records.get(input.id)?.revision??0);const next={revision:input.revision+1,state:structuredClone(input.state)};records.set(input.id,next);return next;}throw new Error('unexpected operation');
 };
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task,report:reports.handler(durableTaskProject),simulatedModel:simulateProjectModel} as ExecutionOptions);
 assert.equal((await run({action:'task-start',id:'approval-task',question:'2026-10华东线上销售额'})).status,'completed');
 assert.equal((await run({action:'task-resume',id:'approval-task',steps:2})).status,'completed');
 const waiting=await run({action:'task-resume',id:'approval-task',steps:1});assert.equal(waiting.status,'completed',waiting.error);
 const record=(await reports.list())[0];assert.ok(record,'task persisted its specific report for review');assert.equal(record.state.status,'pending');assert.equal(effects,0);
 await reports.review(record.state.subject.reportId,record.binding,'approved');
 const delivered=await run({action:'task-resume',id:'approval-task',steps:2});assert.equal(delivered.status,'completed',delivered.error);assert.equal((delivered.value as {task:{position:string}}).task.position,'complete');assert.equal(effects,1);assert.equal(delivered.events!.filter(event=>event.kind==='model-request'||event.kind==='tool-call').length,0);
 await reports.review(record.state.subject.reportId,record.binding,'revoked');
 const repeated=await run({action:'task-resume',id:'approval-task',steps:2});assert.equal(repeated.status,'completed',repeated.error);assert.equal(effects,1);assert.equal((repeated.value as {task:{position:string}}).task.position,'complete');
});
