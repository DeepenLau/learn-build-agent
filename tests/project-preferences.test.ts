import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { preferenceWriteProject } from '../src/lib/project-course/preference-projects';

test('an explicit reusable preference is persisted with provenance and read in a fresh session runtime',async()=>{
 let envelope={revision:0,state:null as unknown};
 const storage=(sessionId:string)=>async(operation:string,value:unknown)=>{
  if(operation==='context')return {now:1000,sessionId,projectId:preferenceWriteProject.id};
  if(operation==='load')return structuredClone(envelope);
  const next=value as {revision:number;state:unknown};assert.equal(next.revision,envelope.revision);envelope={revision:envelope.revision+1,state:structuredClone(next.state)};return structuredClone(envelope);
 };
 const candidate={action:'remember',id:'report-length-1',kind:'preference',key:'report_length',value:'brief',keywords:['报告','销售'],explicit:true,reusable:true,ttlMs:60000};
 const saved=await executeSandbox({project:preferenceWriteProject,input:candidate},{preference:storage('session-one'),simulatedModel:simulateProjectModel});
 assert.equal(saved.status,'completed',saved.error);assert.equal(saved.events!.filter(event=>event.kind==='model-request').length,0);
 const restored=await executeSandbox({project:preferenceWriteProject,input:{action:'list-memory'}},{preference:storage('session-two'),simulatedModel:simulateProjectModel});
 assert.equal(restored.status,'completed',restored.error);
 const entries=(restored.value as {memory:{entries:Record<string,unknown>[]}}).memory.entries;
 assert.equal(entries.length,1);assert.equal(entries[0].value,'brief');assert.equal(entries[0].createdAt,1000);assert.equal(entries[0].expiresAt,61000);
 assert.deepEqual(entries[0].source,{kind:'explicit-user',sessionId:'session-one',actionId:'report-length-1'});
});

test('credentials cannot enter values, keyword metadata or source identity and rejected writes leave storage untouched',async()=>{
 const secret='sk-test-secret-123';
 const base={action:'remember',id:'safe-id',kind:'preference',key:'report_length',value:'brief',keywords:['报告'],explicit:true,reusable:true,ttlMs:60000};
 for(const [candidate,sessionId]of [
  [{...base,value:secret},'session-one'],[{...base,keywords:[secret]},'session-one'],[{...base,source:{text:secret}},'session-one'],[base,secret],
 ] as const){
  let writes=0;
  const result=await executeSandbox({project:preferenceWriteProject,input:candidate},{preference:async(op)=>{if(op==='context')return {now:1000,sessionId,projectId:preferenceWriteProject.id};if(op==='load')return {revision:0,state:null};writes++;return {revision:1,state:null};},simulatedModel:simulateProjectModel});
  assert.equal(result.status,'failed',JSON.stringify(candidate));assert.equal(writes,0);assert.equal(result.events!.filter(e=>e.kind==='model-request').length,0);
 }
});

import { PreferenceStore,emptyPreferenceDatabase } from '../src/lib/project-course/preference-store';
import { preferenceRecallProject } from '../src/lib/project-course/preference-projects';
test('keyword recall ranks relevant saved entries by match count and recency, and distinguishes expiry from no match',async()=>{
 let database=emptyPreferenceDatabase(),now=1000;
 const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}},()=>now);
 const run=(input:unknown)=>executeSandbox({project:preferenceRecallProject,input},{preference:store.handler(preferenceRecallProject.id,'recall-session'),simulatedModel:simulateProjectModel});
 for(const [id,key,value,keywords]of [['length','report_length','brief',['销售','报告']],['format','report_format','bullets',['报告']],['language','answer_language','zh',['销售','报告']]] as const){
  const written=await run({action:'remember',id,kind:'preference',key,value,keywords,explicit:true,reusable:true,ttlMs:60000});assert.equal(written.status,'completed',written.error);now+=1000;
 }
 const result=await run({action:'recall-memory',query:'销售报告'});assert.equal(result.status,'completed',result.error);
 const memory=(result.value as {memory:{status:string;entries:{id:string}[]}}).memory;
 assert.equal(memory.status,'matched');assert.deepEqual(memory.entries.map(entry=>entry.id),['language','length','format']);
 const none=await run({action:'recall-memory',query:'库存盘点'});assert.equal((none.value as {memory:{status:string}}).memory.status,'no_match');
 now=100000;
 const expired=await run({action:'recall-memory',query:'销售报告'});assert.equal((expired.value as {memory:{status:string;entries:unknown[]}}).memory.status,'expired');assert.deepEqual((expired.value as {memory:{entries:unknown[]}}).memory.entries,[]);
});

import { correctedPreferenceProject } from '../src/lib/project-course/preference-projects';
test('conflicting preferences are excluded until an explicit correction links and replaces all old values',async()=>{
 let database=emptyPreferenceDatabase(),now=1000;
 const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}},()=>now);
 const run=(input:unknown,session='one')=>executeSandbox({project:correctedPreferenceProject,input},{preference:store.handler(correctedPreferenceProject.id,session),simulatedModel:simulateProjectModel});
 const base={action:'remember',kind:'preference',key:'report_length',keywords:['报告'],explicit:true,reusable:true,ttlMs:60000};
 for(const [id,value]of [['old-brief','brief'],['old-detailed','detailed']])assert.equal((await run({...base,id,value})).status,'completed');
 const conflict=await run({action:'recall-memory',query:'报告'});assert.equal((conflict.value as {memory:{status:string}}).memory.status,'conflict');assert.deepEqual((conflict.value as {memory:{entries:unknown[]}}).memory.entries,[]);
 now=2000;
 const corrected=await run({...base,action:'correct-memory',id:'corrected',oldIds:['old-brief','old-detailed'],value:'brief'},'two');assert.equal(corrected.status,'completed',corrected.error);
 const recall=await run({action:'recall-memory',query:'报告'},'three');assert.deepEqual((recall.value as {memory:{entries:{id:string}[]}}).memory.entries.map(entry=>entry.id),['corrected']);
 const list=await run({action:'list-memory'});const entries=(list.value as {memory:{entries:Record<string,unknown>[]}}).memory.entries;
 assert.equal(entries.length,3);assert.deepEqual(entries[2].supersedes,['old-brief','old-detailed']);assert.equal(entries[0].supersededBy,'corrected');assert.equal(entries[1].supersededBy,'corrected');assert.deepEqual(entries[2].source,{kind:'user-correction',sessionId:'two',actionId:'corrected'});
 const stale=await run({...base,action:'correct-memory',id:'stale',oldIds:['old-brief'],value:'detailed'});assert.equal(stale.status,'failed');assert.match(stale.error!,/memory_conflict/);
});

import { preferenceObservationProject } from '../src/lib/project-course/preference-projects';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
test('a deliberately retained past observation comes from executed tool facts and never stores the model paragraph or question',async()=>{
 let database=emptyPreferenceDatabase();const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}},()=>1000);
 const result=await executeSandbox({project:preferenceObservationProject,input:{action:'remember-observation',id:'old-sales',question:'2026-10华东线上销售额',keywords:['销售','华东'],explicit:true,reusable:true,ttlMs:60000},data:salesQueryCheckData},{preference:store.handler(preferenceObservationProject.id,'history-session'),simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);assert.equal(result.events!.filter(event=>event.kind==='tool-result').length,1);
 const entry=(result.value as {memory:{entry:{kind:string;value:Record<string,unknown>;source:unknown}}}).memory.entry;
 assert.equal(entry.kind,'observation');assert.equal(entry.value.amountCents,1000);assert.deepEqual(entry.value.rowIds,['a','b']);assert.equal(entry.value.dataset,'query-check-v2');assert.deepEqual(entry.source,{kind:'tool-observation',sessionId:'history-session',actionId:'old-sales'});
 const persisted=JSON.stringify(database);assert.ok(!persisted.includes('2026-10华东线上销售额'));assert.ok(!persisted.includes('已根据查询事实组织说明'));
});
