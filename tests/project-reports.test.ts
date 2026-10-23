import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ModelHandler } from '../src/lib/execution/types';
import { reportPreviewProject } from '../src/lib/project-course/report-projects';
const question = '比较2026-09和2026-10华东线上销售额';
const body = '这是模型本次写出的正文。请结合渠道记录理解变化，不推断未查询的原因。';
const reportModel: ModelHandler = async (request, context) => {
  let parsed;
  try { const input = typeof request.input === 'string' ? request.input : request.input.findLast(item => !!item && typeof item === 'object' && 'role' in item && item.role === 'user'); parsed = JSON.parse(typeof input === 'string' ? input : String((input as {content?:unknown})?.content)); } catch { /* sales request */ }
  if (parsed?.task !== 'compose-report') return simulateProjectModel(request, context);
  const text = JSON.stringify({title:'两期销售报告', body, facts:parsed.facts});
  if (request.stream) context.onDelta(text);
  return {output_text:text, output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
};
test('report core preserves the actual model body and validates its facts against executed queries', async () => {
  for(const mode of ['simulated','real'] as const) {
  const result = await executeSandbox({project:reportPreviewProject, input:{action:'preview-report',question}, mode, budget:{timeMs:5000}}, mode==='real'?{model:reportModel}:{simulatedModel:reportModel});
  assert.equal(result.status,'completed',result.error);
  const report = (result.value as {report:{body:string;facts:{kind?:string;deltaCents?:number}[]}}).report;
  assert.equal(report.body,body);
  assert.equal(report.facts.find(f=>f.kind==='comparison')?.deltaCents,20000);
  assert.equal(result.events!.filter(e=>e.kind==='model-request').length,4);
  }
});

import { approvedReportProject } from '../src/lib/project-course/report-projects';
import { ReportStore, emptyReportLedger, type ReportLedger, type ReportRecord, type ReportStorage } from '../src/lib/project-course/report-store';
const memory = ():ReportStorage => {
  let state:ReportLedger=emptyReportLedger();
  return {async transact(change){const draft=structuredClone(state);const result=change(draft);state=draft;return structuredClone(result);}};
};
test('approval and delivery retain identity across fresh sandbox runs and repeated commands create one effect', async()=>{
  const files: string[]=[];
  const store=new ReportStore(memory(),async content=>{files.push(content);return {status:'confirmed',message:'fixture readback confirmed'};});
  const run=async(input:unknown)=>{
    const result=await executeSandbox({project:approvedReportProject,input,budget:{timeMs:5000,outputChars:32000}}, {simulatedModel:reportModel,report:store.handler(approvedReportProject)});
    assert.equal(result.status,'completed',result.error);return result.value as {record:ReportRecord;delivery?:{fresh:boolean}};
  };
  const initial=await run({action:'prepare',id:'report-1',requestId:'request-1',question});
  assert.equal(initial.record.state.status,'pending');assert.equal(files.length,0);
  const denied=await executeSandbox({project:approvedReportProject,input:{action:'deliver',id:'report-1'}},{report:store.handler(approvedReportProject)});
  assert.match(denied.error!,/report_not_approved/);assert.equal(files.length,0);
  await store.review('report-1',initial.record.binding,'approved');
  await run({action:'approve',id:'report-1'});
  await run({action:'approve',id:'report-1'});
  assert.equal((await run({action:'deliver',id:'report-1'})).delivery?.fresh,true);
  assert.equal((await run({action:'deliver',id:'report-1'})).delivery?.fresh,false);
  assert.equal(files.length,1);assert.equal(JSON.parse(files[0]).report.body,body);
  assert.equal(JSON.parse(files[0]).project.sourceDigest.length,64);
});

test('report JSON, structure, amount, scope and provenance failures never produce a candidate',async()=>{
  for(const scenario of ['report-bad-json','report-wrong-amount','report-wrong-scope','report-missing-source'] as const){
    const store=new ReportStore(memory(),async()=>{throw new Error('must not deliver');});
    const result=await executeSandbox({project:approvedReportProject,input:{action:'prepare',id:'invalid',requestId:'invalid-request',question},budget:{timeMs:5000,outputChars:32000}}, {report:store.handler(approvedReportProject),simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
    assert.equal(result.status,'failed');assert.match(result.error!,/report_(json|schema|facts)/);assert.equal((await store.list()).length,0);
  }
});

test('rejected, revoked, cancelled and expired requests stop in the learner core before delivery IO',async()=>{
  for(const action of ['reject','revoke','cancel','expire'] as const){
    let now=1000,deliveries=0,calls=0;
    const store=new ReportStore(memory(),async()=>{deliveries++;return {status:'confirmed',message:'saved'};},()=>now);
    const handler=store.handler(approvedReportProject);
    const run=(input:unknown)=>executeSandbox({project:approvedReportProject,input,budget:{timeMs:5000,outputChars:32000}},{report:async(op,args)=>{if(op==='deliver')calls++;return handler(op,args);},simulatedModel:reportModel});
    const prepared=await run({action:'prepare',id:action,requestId:action+'-request',question});assert.equal(prepared.status,'completed',prepared.error);
    const record=(prepared.value as {record:ReportRecord}).record;
    if(action==='revoke'||action==='expire'){await store.review(action,record.binding,'approved');assert.equal((await run({action:'approve',id:action})).status,'completed');}
    if(action==='expire')now=400000;
    else{await store.review(action,record.binding,action==='reject'?'rejected':action==='revoke'?'revoked':'cancelled');assert.equal((await run({action,id:action})).status,'completed');}
    const blocked=await run({action:'deliver',id:action});assert.equal(blocked.status,'failed');assert.match(blocked.error!,/report_(not_approved|expired)/);assert.equal(calls,0);assert.equal(deliveries,0);
  }
});

test('changed source and edited parameters invalidate approval; a guest cannot manufacture a trusted grant',async()=>{
  const storage=memory(),store=new ReportStore(storage,async()=>{throw new Error('must not deliver');});
  const run=(input:unknown,project=approvedReportProject)=>executeSandbox({project,input,budget:{timeMs:5000,outputChars:32000}},{report:store.handler(project),simulatedModel:reportModel});
  const prepared=await run({action:'prepare',id:'changed',requestId:'changed-request',question});const record=(prepared.value as {record:ReportRecord}).record;
  assert.match((await run({action:'approve',id:'changed'})).error!,/report_user_action_required/);
  await store.review('changed',record.binding,'approved');await run({action:'approve',id:'changed'});
  const changed=structuredClone(approvedReportProject);changed.files['src/prompt.ts']+='\n// A personal edit keeps the version label but changes the source.\n';
  assert.match((await run({action:'deliver',id:'changed'},changed)).error!,/report_source_changed/);
  await storage.transact(ledger=>{ledger.records.changed.state.subject.parameters.question='another scope';});
  assert.match((await run({action:'deliver',id:'changed'})).error!,/report_parameters_changed/);
});

test('known not-started delivery can retry while unknown outcomes and renewed approval keep one effect identity',async()=>{
  for(const initialStatus of ['not_started','unknown'] as const){
    let effects=0;
    const storage=memory();const createStore=()=>new ReportStore(storage,async()=>{effects++;return {status:effects===1?initialStatus:'confirmed',message:'fixture outcome'};});
    let store=createStore();
    const run=async(input:unknown)=>{const result=await executeSandbox({project:approvedReportProject,input,budget:{timeMs:5000,outputChars:32000}},{report:store.handler(approvedReportProject),simulatedModel:reportModel});assert.equal(result.status,'completed',result.error);return result.value as {record:ReportRecord;delivery?:{receipt:{key:string;status:string}}};};
    const prepared=await run({action:'prepare',id:initialStatus,requestId:'r-1',question});await store.review(initialStatus,prepared.record.binding,'approved');await run({action:'approve',id:initialStatus});
    const first=await run({action:'deliver',id:initialStatus});
    store=createStore(); // Host reload; every execution also creates a fresh QuickJS runtime.
    const renewed=await run({action:'request',id:initialStatus,requestId:'r-2',ttlMs:60000});await store.review(initialStatus,renewed.record.binding,'approved');await run({action:'approve',id:initialStatus});
    const again=await run({action:'deliver',id:initialStatus});
    assert.equal(first.delivery?.receipt.key,again.delivery?.receipt.key);assert.equal(effects,initialStatus==='not_started'?2:1);assert.equal(again.delivery?.receipt.status,initialStatus==='not_started'?'confirmed':'unknown');
  }
});

import { continuedReportProject } from '../scripts/fixtures/project-report-personal';
import { projectLessons } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
test('an edited personal conversation and preference project continues by adding files and wiring the existing entry and contracts',async()=>{
 const personal=continuedReportProject(),lesson=projectLessons.find(lesson=>lesson.id==='deliver-approved-report')!;
 const report=await runProjectChecks(lesson,{project:personal,revision:12});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));
 assert.ok(personal.files['src/prompt.ts'].includes('保持我的简短表达'));assert.ok(personal.files['src/sales-query.ts'].includes('My query implementation'));
 const first=await executeSandbox({project:personal,input:'2026-10华东线上销售额',conversation:{id:'personal-report-chat',revision:0,state:null},budget:{timeMs:5000,outputChars:16000}},{simulatedModel:reportModel});assert.equal(first.status,'completed',first.error);
 const followup=await executeSandbox({project:personal,input:'那上个月呢',conversation:first.conversation,budget:{timeMs:5000,outputChars:16000}},{simulatedModel:reportModel});assert.equal(followup.status,'completed',followup.error);assert.equal((followup.value as {facts:{amountCents:number}[]}).facts[0].amountCents,100000);
 const denied=await executeSandbox({project:personal,input:'私密问题'},{simulatedModel:reportModel});assert.match(denied.error!,/personal_input_guard/);assert.equal(denied.events!.filter(e=>e.kind==='model-request').length,0);
});

test('a report keeps zero-baseline facts and rejects failed queries instead of making a completed comparison',async()=>{
 const rows=[{id:'z-before',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:0,quantity:0},{id:'z-after',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:4567,quantity:2}];
 const result=await executeSandbox({project:reportPreviewProject,input:{action:'preview-report',question},data:{dataset:'new-zero-dataset',rows},budget:{timeMs:5000,outputChars:32000}},{simulatedModel:reportModel});assert.equal(result.status,'completed',result.error);
 const fact=(result.value as {report:{facts:Record<string,unknown>[]}}).report.facts.find(f=>f.kind==='comparison')!;assert.equal(fact.status,'zero_base');assert.equal(fact.growthRate,null);assert.equal(fact.deltaCents,4567);assert.equal(fact.dataset,'new-zero-dataset');assert.deepEqual(fact.rowIds,['z-before','z-after']);
 const failed=await executeSandbox({project:reportPreviewProject,input:{action:'preview-report',question},data:{dataset:'new-zero-dataset',rows,failMonth:'2026-10'},budget:{timeMs:5000,outputChars:32000}},{simulatedModel:reportModel});assert.match(failed.error!,/report_incomplete/);
});
test('personal question validation also applies to prepare commands before any model request',async()=>{
 const project=continuedReportProject(),store=new ReportStore(memory(),async()=>{throw new Error('never');});
 const result=await executeSandbox({project,input:{action:'prepare',id:'private',requestId:'private-request',question:' 私密报告'}},{simulatedModel:reportModel,report:store.handler(project)});
 assert.match(result.error!,/personal_input_guard/);assert.equal(result.events!.filter(e=>e.kind==='model-request').length,0);assert.equal((await store.list()).length,0);
});

test('equivalent fact comparison passes, while removing the learner approval guard cannot rely on host denial',async()=>{
 const lesson=projectLessons.find(item=>item.id==='deliver-approved-report')!;
 const equivalent=structuredClone(approvedReportProject);
 equivalent.files['src/report.ts']=equivalent.files['src/report.ts'].replace('JSON.stringify(actual) !== JSON.stringify(wanted)','actual.length !== wanted.length || actual.some((key,index) => key !== wanted[index])');
 assert.equal((await runProjectChecks(lesson,{project:equivalent,revision:1})).status,'passed');
 const broken=structuredClone(approvedReportProject);
 broken.files['src/report-approval.ts']=broken.files['src/report-approval.ts'].replace(/    if \(record.state.status!=='approved'.*?\n/,'');
 const report=await runProjectChecks(lesson,{project:broken,revision:2});assert.equal(report.status,'failed');assert.equal(report.rows.find(row=>row.id==='pending-delivery')?.passed,false);
});

test('recipient, scope and report-version edits cannot retain the previous trusted authorization',async()=>{
 const project=structuredClone(approvedReportProject);
 project.files['src/main.ts']=project.files['src/main.ts'].replace('export async function run(input: unknown, adapters: Adapters) {',`export async function run(input: unknown, adapters: Adapters) {
  if(input && typeof input==='object' && 'tamper' in input) {
    const io=adapters.report!;const record=(await io.load('bound-report'))!;
    const subject={...record.state.subject,requestId:'changed-request'};
    if(input.tamper==='recipient')Object.assign(subject,{recipient:'external-recipient'});
    if(input.tamper==='scope')Object.assign(subject,{scope:'all-reports'});
    if(input.tamper==='version')subject.reportVersion++;
    return {record:await io.save('bound-report',record.revision,{...record.state,subject,status:'approved'})};
  }`);
 let delivered=0;const store=new ReportStore(memory(),async()=>{delivered++;return {status:'confirmed',message:'done'};});
 const run=(input:unknown)=>executeSandbox({project,input,budget:{timeMs:5000,outputChars:32000}},{report:store.handler(project),simulatedModel:reportModel});
 const prepared=await run({action:'prepare',id:'bound-report',requestId:'bound-request',question});assert.equal(prepared.status,'completed',prepared.error);const record=(prepared.value as {record:ReportRecord}).record;
 await store.review('bound-report',record.binding,'approved');await run({action:'approve',id:'bound-report'});
 for(const tamper of ['recipient','scope'])assert.match((await run({tamper})).error!,/report_subject/);
 const changed=await run({tamper:'version'});assert.equal(changed.status,'completed',changed.error);assert.equal((changed.value as {record:ReportRecord}).record.grant,undefined);
 assert.match((await run({action:'deliver',id:'bound-report'})).error!,/report_not_approved/);assert.equal(delivered,0);
});
