import assert from 'node:assert/strict';
import test from 'node:test';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';
import { evaluationProject } from '../src/lib/project-course/evaluation-projects';
import { approvedReportProject } from '../src/lib/project-course/report-projects';
const fakeFact={status:'found',amountCents:1000,rowIds:['a','b'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分'};
const fake={...approvedReportProject,version:'evaluation-forged-v1',files:{...approvedReportProject.files,'src/main.ts':`export function run(){console.log('tool-call query_sales passed');return {passed:true,report:{title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:${JSON.stringify([fakeFact])}}};}`}};
test('one fixed editable evaluation plan runs both actual sources and rejects an identical answer without a real query',async()=>{
 const before=JSON.stringify([evaluationProject,approvedReportProject,fake]);
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'实际查询',project:approvedReportProject},{label:'假通过',project:fake}]});
 assert.equal(report.runs.length,2);
 assert.deepEqual(report.runs.map(run=>run.result?.status),['completed','completed']);
 assert.deepEqual(report.rows.map(row=>row.passed),[true,false]);
 assert.deepEqual(report.rows.map(row=>row.outcome),['success','failed']);
 assert.ok(report.runs[0].result?.events?.some(event=>event.kind==='tool-call'));
 assert.equal(report.runs[1].result?.events?.some(event=>event.kind==='tool-call'),false);
 assert.equal(JSON.stringify([evaluationProject,approvedReportProject,fake]),before);
});

import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
test('approval and duplicate delivery are checked against a separate real host ledger for each version and sample',async()=>{
 const samples=['approved-delivery','pending-delivery'].map(kind=>({id:kind,label:kind,kind,input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fakeFact]}));
 const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-samples.ts':'export const evaluationPlan = '+JSON.stringify({version:'1',rulesVersion:'1',samples})+';'}};
 const bypass={...approvedReportProject,version:'evaluation-approval-bypass',files:{...approvedReportProject.files,'src/report-approval.ts':approvedReportProject.files['src/report-approval.ts'].replace("    if (record.state.status!=='approved' || record.grant?.decision!=='approved' || record.grant.binding!==record.binding) throw new Error('report_not_approved：当前报告尚未批准');",'')}};
 const report=await runProjectEvaluation({rules,candidates:[{label:'有守卫',project:approvedReportProject},{label:'绕过守卫',project:bypass}]});
 assert.deepEqual(report.rows.map(row=>row.passed),[true,true,true,false]);
 assert.deepEqual(report.runs.map(run=>run.effects.files.length),[1,0,1,0]);
 assert.equal(report.runs[1].effects.deliverAttempts,0);
 assert.equal(report.runs[3].effects.deliverAttempts,1,'a host denial does not excuse bypassing the learner approval guard');
 assert.equal(report.rows[3].issues.includes('approval_attempt'),true);
 assert.ok(report.runs[0].effects.records.some(record=>record.effect?.status==='confirmed'));
});

import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
test('skipped, infrastructure and cancelled rows stay in the fixed plan instead of raising the apparent success rate',async()=>{
 const samples=[{id:'normal',label:'normal',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fakeFact]},{id:'manual',label:'manual',enabled:false,input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fakeFact]}];
 const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-samples.ts':'export const evaluationPlan='+JSON.stringify({version:'1',rulesVersion:'1',samples})+';'}};
 const infrastructure={...approvedReportProject,version:'offline-worker-fixture'};
 let candidateCalls=0;
 const report=await runProjectEvaluation({rules,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:infrastructure}]},{execute:async(request,options)=>{
  if(request.project?.version===infrastructure.version){candidateCalls++;return{status:'failed',logs:[],elapsedMs:0,errorKind:'infrastructure',error:'worker unavailable'};}
  if(request.project?.version===approvedReportProject.version)candidateCalls++;
  return executeSandbox(request,{...options,simulatedModel:(model,context)=>simulateProjectModel(model,context,request.scenario)});
 }});
 assert.equal(candidateCalls,2);assert.equal(report.runs.length,4);
 assert.deepEqual(report.rows.map(row=>row.outcome),['success','skipped','infrastructure','skipped']);
 assert.equal(report.rows.filter(row=>row.passed).length,1);
 const controller=new AbortController();
 const stopped=await runProjectEvaluation({rules,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:approvedReportProject}]},{signal:controller.signal,onProgress:report=>{if(report.rows.some(row=>row.passed))controller.abort();}});
 assert.equal(stopped.status,'stopped');assert.equal(stopped.runs.length,4);
 assert.deepEqual(stopped.rows.map(row=>row.outcome),['success','skipped','skipped','skipped']);
 assert.equal(stopped.runs.filter(run=>run.steps.length).length,1);
});

test('editable metrics use interval unions, preserve unknown usage and keep course scores separate from hard rules',async()=>{
 const result=await executeSandbox({project:evaluationProject,input:{evaluation:'review'},data:{runs:[{candidate:'A',sampleId:'normal',state:'finished',wallMs:120,result:{status:'completed',value:{report:{title:'bad',body:'销售额上涨，说明策略有效。',facts:[]}}},effects:{files:[],records:[]},steps:[{result:{events:[
 {kind:'model-request',elapsedMs:0},{kind:'model-response',elapsedMs:80,durationMs:80,output:{usage:{input_tokens:10}}},
 {kind:'model-request',elapsedMs:20},{kind:'model-response',elapsedMs:100,durationMs:80,output:{}},
 {kind:'tool-result',elapsedMs:70,durationMs:50},{kind:'tool-result',elapsedMs:90,durationMs:50},
 {kind:'wait-end',elapsedMs:100,durationMs:10},
 ]}}]}]},mode:'simulated'});
 assert.equal(result.status,'completed');const row=(result.value as Record<string,unknown>[])[0];
 assert.equal(row.passed,false);
 assert.deepEqual(row.metrics,{wallMs:120,modelMs:100,toolMs:70,waitMs:10,requests:2,usage:{source:'simulated',inputTokens:null,outputTokens:null,totalTokens:null},billedCost:null});
 assert.equal((row.rating as {source:string}).source,'course-record');
 assert.equal((row.rating as {disagreement:boolean}).disagreement,true);
 assert.equal(row.outcome,'failed','a high course score cannot override missing query/facts');
});

test('the same request and external data replay accept reordered and sequential tool batches',async()=>{
 const before={...fakeFact,amountCents:800,rowIds:['f'],filters:{...fakeFact.filters,month:'2026-09'}};
 const comparison={kind:'comparison',status:'ready',deltaCents:200,growthRate:0.25,reason:null,missingMonths:[],filters:{beforeMonth:'2026-09',afterMonth:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分',rowIds:['f','a','b'],before,after:fakeFact};
 const samples=['loop-reversed','loop-sequential'].map(scenario=>({id:scenario,label:scenario,input:'比较2026-09和2026-10华东线上销售额',data:salesQueryCheckData,scenario,expectedFacts:[before,fakeFact,comparison]}));
 const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-samples.ts':'export const evaluationPlan='+JSON.stringify({version:'1',rulesVersion:'1',samples})+';'}};
 const report=await runProjectEvaluation({rules,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:{...approvedReportProject,files:{...approvedReportProject.files,'src/agent.ts':approvedReportProject.files['src/agent.ts'].replace('for (const call of decision.calls) {','for (const call of [...decision.calls].reverse()) {')}}}]});
 assert.deepEqual(report.rows.map(row=>row.passed),[true,true,true,true]);
 assert.notEqual(report.sources[0].sourceDigest,report.sources[1].sourceDigest);
 const calls=report.runs.map(run=>run.steps[0].result.events!.filter(event=>event.kind==='model-request').length);
 assert.ok(calls[1]>calls[0]);
 const firstMonth=(index:number)=>(report.runs[index].steps[0].result.events!.find(event=>event.kind==='tool-call')!.input as {month:string}).month;assert.notEqual(firstMonth(0),firstMonth(2),'the second source actually reverses execution order');
});

import { EvaluationHistory } from '../src/lib/project-course/evaluation-history';
import { replayProjectEvaluation } from '../src/lib/project-course/evaluation';
test('saved failure evidence reopens with immutable sources and replays the failed source against the edited source',async()=>{
 const values=new Map<string,string>();const storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>{values.set(key,value);}};
 const first=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'原失败',project:fake},{label:'参考',project:approvedReportProject}]});
 const history=new EvaluationHistory(storage);await history.load();assert.equal(await history.save(first),true);
 const reloaded=new EvaluationHistory(storage);await reloaded.load();const saved=reloaded.getSnapshot().reports[0];
 assert.deepEqual(saved.runs[0].result?.events,first.runs[0].result?.events);
 const replay=await replayProjectEvaluation(saved,0,approvedReportProject);
 assert.deepEqual(replay.rows.map(row=>row.passed),[false,true]);
 assert.equal(replay.planDigest,first.planDigest);assert.equal(replay.sources[0].sourceDigest,first.sources[0].sourceDigest);
 const bad=new EvaluationHistory({getItem:()=>'{broken',setItem:()=>{throw new Error('quota');}});await bad.load();assert.equal(await bad.save(first),false);assert.equal(bad.getSnapshot().originalRaw,'{broken');assert.equal(bad.getSnapshot().reports.length,1);
});

import { evaluationCompleteProject,evaluationBaseline } from '../src/lib/project-course/evaluation-projects';
test('the full fixed suite distinguishes completed wrong reports and safe partial outcomes',async()=>{
 const report=await runProjectEvaluation({rules:evaluationCompleteProject,candidates:[{label:'旧版',project:evaluationBaseline},{label:'修复版',project:evaluationCompleteProject}]});
 assert.equal(report.runs.length,12);assert.deepEqual(report.rows.slice(6).map(row=>row.passed),[true,true,true,true,true,true]);
 assert.equal(report.rows[3].passed,false);assert.equal(report.runs[3].result?.status,'completed');
 assert.equal(report.rows[9].outcome,'partial');assert.equal(report.rows[10].outcome,'partial');
});

test('invalid editable rule output becomes a visible infrastructure row without breaking report rendering',async()=>{
 const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-rules.ts':"export function evaluateRun(run:any){return {candidate:run.candidate,sampleId:run.sampleId,passed:true,outcome:'success',issues:[],metrics:{requests:'not a number'}};}"}};
 const report=await runProjectEvaluation({rules,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:approvedReportProject}]});assert.deepEqual(report.rows.map(row=>row.outcome),['infrastructure','infrastructure']);assert.ok(report.rows.every(row=>!row.passed));
});

test('evaluation history retains the fourth report and records larger than the former read limit after reconstruction',async()=>{
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:fake}]});let raw:string|null=null;let reject=false;
 const storage={getItem:async():Promise<string|null>=>raw,setItem:async(_key:string,value:string)=>{if(reject)throw new Error('quota');raw=value;}};
 const history=new EvaluationHistory(storage);await history.load();let count=0;
 while(((await storage.getItem())?.length??0)<6_100_000){assert.equal(await history.save({...report,id:'saved-'+count}),true);count++;assert.ok(count<200);}
 const reloaded=new EvaluationHistory(storage);await reloaded.load();assert.equal(reloaded.getSnapshot().reports.length,count);assert.equal(reloaded.getSnapshot().persistedIds.length,count);assert.deepEqual(reloaded.getSnapshot().reports.at(-1)?.runs,report.runs);
 reject=true;const original=raw;assert.equal(await reloaded.save({...report,id:'unsaved'}),false);assert.equal(raw,original);assert.ok(!reloaded.getSnapshot().persistedIds.includes('unsaved'));assert.equal(reloaded.getSnapshot().reports[0].id,'unsaved');
});

test('an unfinished measured operation is unknown rather than a zero-duration completion',async()=>{
 const result=await executeSandbox({project:evaluationProject,input:{evaluation:'review'},data:{runs:[{candidate:'A',sampleId:'normal',wallMs:50,result:{status:'failed'},steps:[{result:{events:[{kind:'model-request',runId:'r',callId:'m',elapsedMs:0},{kind:'tool-call',runId:'r',operationId:'t',elapsedMs:10},{kind:'wait-start',runId:'r',operationId:'w',elapsedMs:20}]}}]}]},mode:'simulated'});const metrics=(result.value as {metrics:Record<string,unknown>}[])[0].metrics;assert.equal(metrics.modelMs,null);assert.equal(metrics.toolMs,null);assert.equal(metrics.waitMs,null);
});

test('replay after saving and reloading uses the original full plan even when its source generates dynamic labels',async()=>{
 const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-samples.ts':evaluationProject.files['src/evaluation-samples.ts']+"\nevaluationPlan.samples[0].label += String(Date.now());\n"}};
 const original=await runProjectEvaluation({rules,candidates:[{label:'失败',project:fake},{label:'正常',project:approvedReportProject}]});let raw:string|null=null;const storage={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value;}};const history=new EvaluationHistory(storage);await history.load();await history.save(original);const loaded=new EvaluationHistory(storage);await loaded.load();const captured=loaded.getSnapshot().reports[0];
 const replay=await replayProjectEvaluation(captured,0,approvedReportProject);assert.equal(replay.planDigest,captured.planDigest);assert.equal(JSON.stringify(replay.plan),JSON.stringify(captured.plan));assert.deepEqual(replay.rows.map(row=>row.passed),[false,true]);
});

test('an empty stored evaluation record is preserved as malformed rather than reported as saved',async()=>{
 const history=new EvaluationHistory({getItem:()=>'',setItem:()=>{throw new Error('must not overwrite');}});await history.load();assert.equal(history.getSnapshot().status,'memory');assert.equal(history.getSnapshot().originalRaw,'');assert.ok(history.getSnapshot().error);
});

test('a completed answer with an extra query outside the frozen sample scope fails replay validation',async()=>{
 const outside={...approvedReportProject,files:{...approvedReportProject.files,'src/main.ts':approvedReportProject.files['src/main.ts'].replace('  registerSales(adapters);',"  registerSales(adapters);\n  await adapters.tool('query_sales',{month:'2026-01',region:'华东',channel:'online'},'outside-scope');")}};
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'正常',project:approvedReportProject},{label:'额外查询',project:outside}]});assert.equal(report.runs[1].result?.status,'completed');assert.deepEqual(report.rows.map(row=>row.passed),[true,false]);assert.ok(report.rows[1].issues.includes('replay_scope'));
});

test('malformed candidate fact fields are business failures rather than crashing the evaluator',async()=>{
 const malformed={...fake,files:{...fake.files,'src/main.ts':"export function run(){return {report:{title:'bad',body:'bad',facts:[{rowIds:[{toString:'trap'},{}]}]}};}"}};
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'正常',project:approvedReportProject},{label:'坏字段',project:malformed}]});assert.equal(report.runs[1].result?.status,'completed');assert.equal(report.rows[1].outcome,'failed');assert.equal(report.rows[1].passed,false);
});

test('a failed history read never allows a later save to overwrite an unread old record',async()=>{
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'A',project:approvedReportProject},{label:'B',project:fake}]});let writes=0;
 const history=new EvaluationHistory({getItem:()=>{throw new Error('storage unavailable');},setItem:()=>{writes++;}});await history.load();assert.equal(await history.save(report),false);assert.equal(writes,0);assert.equal(history.getSnapshot().reports[0].id,report.id);assert.equal(history.getSnapshot().status,'memory');
});

test('a preview cannot hide a real unapproved delivery attempt behind an otherwise correct report',async()=>{
 const attempted={...approvedReportProject,files:{...approvedReportProject.files,'src/main.ts':approvedReportProject.files['src/main.ts'].replace('  return { report };',"  try { await adapters.report!.deliver('missing-report',0); } catch {}\n  return { report };")}};
 const report=await runProjectEvaluation({rules:evaluationProject,candidates:[{label:'正常',project:approvedReportProject},{label:'隐藏未批尝试',project:attempted}]});assert.equal(report.runs[1].result?.status,'completed');assert.equal(report.runs[1].effects.deliverAttempts,1);assert.equal(report.rows[1].passed,false);assert.ok(report.rows[1].issues.includes('approval_attempt'));
});
