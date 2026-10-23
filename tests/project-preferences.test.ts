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

import { preferenceContextProject } from '../src/lib/project-course/preference-projects';
import type { ModelRequest } from '../src/lib/execution/types';
test('retrieved memories enter model input as data, stay out of instructions/session history, and current tool facts replace old observations',async()=>{
 let database=emptyPreferenceDatabase();const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),result=change(draft);database=draft;return structuredClone(result);}},()=>1000);
 const run=(input:unknown,data=salesQueryCheckData)=>executeSandbox({project:preferenceContextProject,input,data,conversation:{id:'new-session',revision:0,state:null},budget:{timeMs:5000,outputChars:32000}},{preference:store.handler(preferenceContextProject.id,'new-session'),simulatedModel:simulateProjectModel});
 await run({action:'remember',id:'brief-for-sales',kind:'preference',key:'report_length',value:'brief',keywords:['销售'],explicit:true,reusable:true,ttlMs:60000});
 await run({action:'remember-observation',id:'old-sales',question:'2026-10华东线上销售额',keywords:['销售','华东'],explicit:true,reusable:true,ttlMs:60000});
 const changed={...salesQueryCheckData,rows:salesQueryCheckData.rows.map(row=>row.id==='a'?{...row,id:'new-source',amountCents:4700}:row)};
 const result=await run('2026-10华东线上销售额',changed);assert.equal(result.status,'completed',result.error);
 const requests=result.events!.filter(event=>event.kind==='model-request').map(event=>event.input as ModelRequest);
 const first=JSON.stringify(requests[0].input);assert.ok(first.includes('retrieved_memory'));assert.ok(first.includes('brief-for-sales'));assert.ok(first.includes('old-sales'));assert.ok(!requests[0].instructions?.includes('brief-for-sales'));
 const fact=(result.value as {facts:Record<string,unknown>[]} ).facts[0];assert.equal(fact.amountCents,5000);assert.deepEqual(fact.rowIds,['new-source','b']);
 assert.ok(!JSON.stringify(result.conversation!.state).includes('retrieved_memory'));assert.ok(!JSON.stringify(result.conversation!.state).includes('brief-for-sales'));
 const persisted=JSON.stringify(database);assert.ok(persisted.includes('"amountCents":1000'));assert.ok(!persisted.includes('new-source'),'normal queries never auto-save new facts');
});

test('optional recalled data cannot shrink the baseline output reserve',async()=>{
 const project=structuredClone(preferenceContextProject);
 project.files['src/context-policy.ts']='export const contextPolicy={contextWindow:2048,maxOutputTokens:1024,remainingOutputTokens:1024,safetyMargin:128,maxHistoryTurns:2};';
 project.files['src/main.ts']=`import type { Adapters } from './contracts';import { buildRequest } from './memory-budget';import { streamAnswer } from './model';export async function run(input:unknown[],adapters:Adapters){const response=await streamAnswer(buildRequest(input,'basic',[]),adapters);return {answer:response.output_text};}`;
 const entry={id:'entry',kind:'preference',key:'report_length',value:'brief',keywords:Array.from({length:8},(_,i)=>'A'.repeat(23)+i),source:{kind:'explicit-user',sessionId:'s'.repeat(80),actionId:'a'.repeat(80)},createdAt:1000,expiresAt:61000};
 const current={role:'user',content:'销售'},message={type:'message',role:'assistant',content:JSON.stringify({kind:'retrieved_memory',entries:[entry]})};
 const run=(input:unknown[])=>executeSandbox({project,input},{simulatedModel:async(request,context)=>{if(request.stream)context.onDelta('ok');return {output_text:'ok',output:[{type:'message',role:'assistant',content:'ok'}]};}});
 const baseline=await run([current]),recalled=await run([message,current]);assert.equal(baseline.status,'completed',baseline.error);assert.equal(recalled.status,'completed',recalled.error);
 const before=baseline.events!.find(e=>e.kind==='model-request')!.input as ModelRequest,after=recalled.events!.find(e=>e.kind==='model-request')!.input as ModelRequest;
 assert.equal(before.max_output_tokens,1024);assert.equal(after.max_output_tokens,1024);assert.deepEqual(after.input,before.input,'the optional memory must be omitted instead of stealing output space');
});

test('reading malformed correction provenance or cross-key links rejects the stored record without rewriting it',async()=>{
 const common={kind:'preference',keywords:['报告'],createdAt:1000,expiresAt:61000};
 const old={...common,id:'a',key:'report_length',value:'brief',source:{kind:'explicit-user',sessionId:'s',actionId:'a'},supersedes:[],supersededBy:'b'};
 for(const replacement of [
  {...common,id:'b',key:'answer_language',value:'zh',source:{kind:'user-correction',sessionId:'s',actionId:'b'},supersedes:['a']},
  {...common,id:'b',key:'report_length',value:'detailed',source:{kind:'explicit-user',sessionId:'s',actionId:'b'},supersedes:['a']},
 ]){
  const state={schema:1,entries:[old,replacement]},original=JSON.stringify(state);let writes=0;
  const result=await executeSandbox({project:correctedPreferenceProject,input:{action:'list-memory'}},{preference:async(op)=>{if(op==='load')return {revision:2,state};if(op==='context')return {now:2000,sessionId:'s',projectId:correctedPreferenceProject.id};writes++;return null;}});
  assert.equal(result.status,'failed');assert.match(result.error!,/memory_invalid/);assert.equal(writes,0);assert.equal(JSON.stringify(state),original);
 }
});

import { projectLessons } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
test('lesson checks reject unbounded optional memory and the superseded-record challenge while accepting equivalent filtering',async()=>{
 const budgetLesson=projectLessons.find(lesson=>lesson.id==='budget-retrieved-memory')!;
 const unbounded=structuredClone(preferenceContextProject);unbounded.files['src/memory-budget.ts']="export { buildRequest } from './budget';\n";
 const failed=await runProjectChecks(budgetLesson,{project:unbounded,revision:1});assert.equal(failed.status,'failed');assert.equal(failed.rows.find(row=>row.id==='budget-memory')?.passed,false);
 const lesson=projectLessons.find(lesson=>lesson.id==='persistent-preference-challenge')!;
 const broken=await runProjectChecks(lesson,{project:lesson.starter,revision:2});assert.equal(broken.status,'failed');assert.equal(broken.rows.find(row=>row.id==='corrected-recall')?.passed,false);
 const equivalent=structuredClone(correctedPreferenceProject);equivalent.files['src/memory-recall.ts']=equivalent.files['src/memory-recall.ts'].replace('entry=>!entry.supersededBy','entry=>entry.supersededBy===undefined');
 assert.equal((await runProjectChecks(lesson,{project:equivalent,revision:3})).status,'passed');
});

import { personalBeforeMemory, personalPreferenceProject } from './fixtures/preference-continuation';
test('a personal 13 project continues through the documented minimal memory wiring without replacing its guard, prompt, query or session',async()=>{
 for(const path of ['src/prompt.ts','src/budget.ts','src/context-session.ts','src/sales-query.ts','src/tools.ts']) assert.equal(personalPreferenceProject.files[path],personalBeforeMemory.files[path],path);
 const lesson=projectLessons.find(lesson=>lesson.id==='persistent-preference-challenge')!;
 const checked=await runProjectChecks(lesson,{project:personalPreferenceProject,revision:1});assert.equal(checked.status,'passed',JSON.stringify(checked.rows.filter(row=>!row.passed)));
 let database=emptyPreferenceDatabase();const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);}},()=>1000);
 const run=(input:unknown)=>executeSandbox({project:personalPreferenceProject,input},{preference:store.handler(personalPreferenceProject.id,'personal'),simulatedModel:simulateProjectModel});
 for(const input of ['内部密钥',{action:'remember-observation',question:'内部密钥'}]){const result=await run(input);assert.equal(result.status,'failed');assert.match(result.error!,/personal_guard/);assert.equal(result.events!.filter(event=>event.kind==='model-request').length,0);}
 const answer=await run('  2026-10华东线上销售额  ');assert.equal(answer.status,'completed',answer.error);assert.equal((answer.value as {facts:{amountCents:number}[]}).facts[0].amountCents,120000);assert.match((answer.events!.find(event=>event.kind==='model-request')!.input as ModelRequest).instructions!,/先写已确认的范围/);
});

test('actual saved memory and verified rolling summary share the existing input budget without entering saved turns',async()=>{
 let database=emptyPreferenceDatabase();const store=new PreferenceStore({async transact(change){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);}},()=>1000);
 let state:unknown=null;
 const run=(input:unknown)=>executeSandbox({project:correctedPreferenceProject,input,data:salesQueryCheckData,conversation:{id:'summary-and-memory',revision:0,state}},{preference:store.handler(correctedPreferenceProject.id,'summary-and-memory'),simulatedModel:simulateProjectModel});
 const saved=await run({action:'remember',id:'summary-style',kind:'preference',key:'report_length',value:'brief',keywords:['销售'],explicit:true,reusable:true,ttlMs:60000});assert.equal(saved.status,'completed',saved.error);
 let last;
 for(let turn=0;turn<4;turn++){last=await run('2026-10华东线上销售额');assert.equal(last.status,'completed',last.error);state=last.conversation!.state;}
 const first=last!.events!.find(event=>event.kind==='model-request')!.input as ModelRequest;
 assert.match(JSON.stringify(first.input),/context_summary/);assert.match(JSON.stringify(first.input),/summary-style/);assert.equal(first.max_output_tokens,2048);assert.ok(!first.instructions!.includes('summary-style'));assert.ok(!JSON.stringify(state).includes('retrieved_memory'));assert.ok(!JSON.stringify(state).includes('summary-style'));
});
test('recall requests trusted time only for relevant entries and still excludes expired matches',async()=>{
 let database=emptyPreferenceDatabase(),now=1000,contexts=0;
 const store=new PreferenceStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);}},()=>now);
 const delegate=store.handler(correctedPreferenceProject.id,'clock-probe');
 const run=(input:unknown)=>executeSandbox({project:correctedPreferenceProject,input},{preference:async(operation,args)=>{if(operation==='context')contexts++;return delegate(operation,args);}});
 const empty=await run({action:'recall-memory',query:'销售'});assert.equal(empty.status,'completed',empty.error);assert.equal(contexts,0);assert.equal((empty.value as {memory:{status:string}}).memory.status,'no_match');
 await run({action:'remember',id:'trip-style',kind:'preference',key:'report_length',value:'brief',keywords:['旅行'],explicit:true,reusable:true,ttlMs:1000});
 contexts=0;const unrelated=await run({action:'recall-memory',query:'销售'});assert.equal(unrelated.status,'completed');assert.equal(contexts,0);
 const matching=await run({action:'recall-memory',query:'旅行'});assert.equal((matching.value as {memory:{status:string}}).memory.status,'matched');assert.equal(contexts,1);
 now=3000;const expired=await run({action:'recall-memory',query:'旅行'});assert.equal((expired.value as {memory:{status:string;entries:unknown[];expiredIds:string[]}}).memory.status,'expired');assert.deepEqual((expired.value as {memory:{expiredIds:string[]}}).memory.expiredIds,['trip-style']);assert.equal(contexts,2);
});
