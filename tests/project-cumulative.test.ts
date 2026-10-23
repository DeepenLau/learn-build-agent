import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { approvedReportProject } from '../src/lib/project-course/report-projects';

const data = { dataset: 'cumulative-check', rows: [
  { id: 'oct-online', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 1201, quantity: 2 },
  { id: 'sep-online', month: '2026-09', region: '华东', channel: 'online', product: 'A', amountCents: 901, quantity: 1 },
  { id: 'sep-offline', month: '2026-09', region: '华东', channel: 'offline', product: 'A', amountCents: 99999, quantity: 9 },
] };
const object = (value: unknown) => value as Record<string, unknown>;
const firstFact = (value: unknown) => (object(value).facts as { amountCents: number; rowIds: string[] }[])[0];

test('the report stage retains ordinary chat and paired follow-ups while report generation uses an explicit command', async () => {
  const first = await executeSandbox({ project: approvedReportProject, input: '2026-10华东线上销售额', data, conversation: { id: 'cumulative', revision: 0, state: null }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error);
  assert.ok(Array.isArray(object(first.value).facts), 'ordinary input must remain a grounded chat answer');
  assert.equal(firstFact(first.value).amountCents, 1201);
  assert.ok(first.conversation, 'report stages retain complete conversation writes');
  const second = await executeSandbox({ project: approvedReportProject, input: '那上个月呢', data, conversation: { ...first.conversation, revision: 1 }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(second.status, 'completed', second.error);
  assert.equal(firstFact(second.value).amountCents, 901);
  assert.deepEqual(firstFact(second.value).rowIds, ['sep-online']);
  const report = await executeSandbox({ project: approvedReportProject, input: { action: 'preview-report', question: '2026-10华东线上销售额' }, data, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(report.status, 'completed', report.error);
  assert.equal(firstFact(object(report.value).report).amountCents, 1201);
});

test('an explicit report can resolve its question from the selected conversation', async () => {
  const first = await executeSandbox({ project: approvedReportProject, input: '2026-10华东线上销售额', data, conversation: { id: 'report-followup', revision: 0, state: null }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error);
  const report = await executeSandbox({ project: approvedReportProject, input: { action: 'preview-report', question: '那上个月呢' }, data, conversation: first.conversation, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(report.status, 'completed', report.error);
  assert.equal(firstFact(object(report.value).report).amountCents, 901);
  assert.deepEqual(firstFact(object(report.value).report).rowIds, ['sep-online']);
});

import { PreferenceStore, emptyPreferenceDatabase, type PreferenceStorage } from '../src/lib/project-course/preference-store';

test('a corrected preference changes the actual report request and model body in a new session', async () => {
  let database = emptyPreferenceDatabase();
  const storage: PreferenceStorage = { async transact(change) { const draft = structuredClone(database), result = change(draft); database = draft; return structuredClone(result); } };
  let store = new PreferenceStore(storage, () => 1000);
  const run = (input: unknown, session: string) => executeSandbox({ project: approvedReportProject, input, data, conversation: { id: session, revision: 0, state: null }, budget: projectModelBudget }, { preference: store.handler(approvedReportProject.id, session), simulatedModel: simulateProjectModel });
  const common = { kind: 'preference', key: 'report_length', keywords: ['报告', '销售'], explicit: true, reusable: true, ttlMs: 60000 };
  assert.equal((await run({ ...common, action: 'remember', id: 'brief', value: 'brief' }, 'before')).status, 'completed');
  const before = await run({ action: 'preview-report', question: '2026-10华东线上销售额' }, 'before');
  assert.equal(before.status, 'completed', before.error);
  assert.equal((await run({ ...common, action: 'correct-memory', id: 'detailed', oldIds: ['brief'], value: 'detailed' }, 'before')).status, 'completed');
  store = new PreferenceStore(storage, () => 1001);
  const after = await run({ action: 'preview-report', question: '2026-10华东线上销售额' }, 'after');
  assert.equal(after.status, 'completed', after.error);
  const report = object(object(after.value).report);
  assert.notEqual(report.body, object(object(before.value).report).body);
  const final = object(after.events!.filter(event => event.kind === 'model-response').at(-1)!.output);
  assert.equal(report.body, object(JSON.parse(String(final.output_text))).body);
  assert.equal(firstFact(report).amountCents, 1201);
  const request = object(after.events!.filter(event => event.kind === 'model-request').at(-1)!.input);
  const prefix = (request.input as Record<string, unknown>[]).filter(item => item.role === 'assistant').map(item => { try { return JSON.parse(String(item.content)); } catch { return null; } }).find(item => item?.kind === 'retrieved_memory');
  assert.equal(prefix.entries.length, 1);
  assert.equal(prefix.entries[0].id, 'detailed');
  assert.equal(prefix.entries[0].source.kind, 'user-correction');
  assert.equal(prefix.entries[0].source.sessionId, 'before');
  assert.ok(!JSON.stringify(after.conversation?.state).includes('retrieved_memory'));
});

import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';

test('the report lesson check rejects a disconnected corrected-preference request', async () => {
  const lesson = getProjectLesson('generate-sales-report')!;
  const broken = structuredClone(lesson.reference);
  broken.files['src/report-preference.ts'] = broken.files['src/report-preference.ts'].replace('prefix = memoryItems({ ...memory, entries });', 'prefix = [];');
  const checked = await runProjectChecks(lesson, { project: broken, revision: 1 });
  assert.equal(checked.status, 'failed');
  assert.equal(checked.rows.find(row => row.id === 'corrected-report-preference')?.passed, false);
});

import { durableTaskProject } from '../src/lib/project-course/task-projects';
import { TaskStore, emptyTaskDatabase } from '../src/lib/project-course/task-store';

test('the task stage keeps chat and resumes its saved facts in a fresh task store', async () => {
  let database = emptyTaskDatabase();
  const storage = { async transact<T>(change: (current: typeof database) => T) { const draft = structuredClone(database), value = change(draft); database = draft; return structuredClone(value); }, async lock() { return () => {}; } };
  let tasks = new TaskStore(storage, () => 1000);
  const run = (input: unknown) => executeSandbox({ project: durableTaskProject, input, data, budget: projectModelBudget }, { task: tasks.handler(durableTaskProject, { mode: 'simulated', model: null, configured: true }), simulatedModel: simulateProjectModel });
  const chat = await run('2026-10华东线上销售额');
  assert.equal(chat.status, 'completed', chat.error);
  assert.equal(firstFact(chat.value).amountCents, 1201);
  const started = await run({ action: 'task-start', id: 'cumulative-task', question: '2026-10华东线上销售额' });
  assert.equal(started.status, 'completed', started.error);
  assert.equal((await run({ action: 'task-resume', id: 'cumulative-task', steps: 1 })).status, 'completed');
  tasks = new TaskStore(storage, () => 1001);
  const resumed = await run({ action: 'task-resume', id: 'cumulative-task', steps: 1 });
  assert.equal(resumed.status, 'completed', resumed.error);
  assert.equal(object(object(resumed.value).task).position, 'approval');
  assert.equal(firstFact(object(resumed.value).task).amountCents, 1201);
  assert.equal(resumed.events?.filter(event => event.kind === 'tool-call').length, 0);
});

import type { ConversationSnapshot } from '../src/lib/execution/types';

test('a resumed task interprets its original follow-up independently of the newly selected conversation', async () => {
  let database = emptyTaskDatabase();
  const storage = { async transact<T>(change: (current: typeof database) => T) { const draft = structuredClone(database), value = change(draft); database = draft; return structuredClone(value); }, async lock() { return () => {}; } };
  let tasks = new TaskStore(storage, () => 1000);
  const run = (input: unknown, conversation?: ConversationSnapshot) => executeSandbox({ project: durableTaskProject, input, data, conversation, budget: projectModelBudget }, { task: tasks.handler(durableTaskProject, { mode: 'simulated', model: null, configured: true }), simulatedModel: simulateProjectModel });
  const original = await run('2026-10华东线上销售额', { id: 'original-task-question', revision: 0, state: null });
  assert.equal(original.status, 'completed', original.error);
  const started = await run({ action: 'task-start', id: 'frozen-question', question: '那上个月呢' }, original.conversation);
  assert.equal(started.status, 'completed', started.error);
  assert.equal(started.events?.some(event => event.kind === 'model-request'), false);
  const another = await run('2026-09华东线下销售额', { id: 'another-conversation', revision: 0, state: null });
  assert.equal(another.status, 'completed', another.error);
  tasks = new TaskStore(storage, () => 1001);
  const resumed = await run({ action: 'task-resume', id: 'frozen-question', steps: 1 }, another.conversation);
  assert.equal(resumed.status, 'completed', resumed.error);
  const task = object(object(resumed.value).task);
  assert.equal(task.position, 'report');
  assert.equal(firstFact(task).amountCents, 901);
  assert.deepEqual(firstFact(task).rowIds, ['sep-online']);
  assert.equal(resumed.conversation, undefined, 'task progress cannot append its old question into the newly selected conversation');
});

import { mcpScopeProject } from '../src/lib/project-course/mcp-http-projects';
test('the MCP stage retains paired conversation and task recovery while only actual queries connect', async () => {
  let database=emptyTaskDatabase();
  const storage={async transact<T>(change:(current:typeof database)=>T){const draft=structuredClone(database),value=change(draft);database=draft;return structuredClone(value);},async lock(){return()=>{};}};
  let tasks=new TaskStore(storage,()=>1000);
  const run=(input:unknown,conversation?:ConversationSnapshot)=>executeSandbox({project:mcpScopeProject,input,data,conversation,budget:projectModelBudget},{task:tasks.handler(mcpScopeProject,{mode:'simulated',model:null,configured:true}),simulatedModel:simulateProjectModel});
  const first=await run('2026-10华东线上销售额',{id:'mcp-task-context',revision:0,state:null});
  assert.equal(first.status,'completed',first.error);
  assert.ok(first.conversation,'MCP retains the paired history from S3');
  assert.equal(firstFact(first.value).amountCents,1201);
  assert.ok(first.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
  const followup=await run('那上个月呢',first.conversation);
  assert.equal(followup.status,'completed',followup.error);assert.equal(firstFact(followup.value).amountCents,901);
  const start=await run({action:'task-start',id:'mcp-restored',question:'那上个月呢'},first.conversation);
  assert.equal(start.status,'completed',start.error);assert.equal(start.events?.some(event=>event.kind==='mcp-message'||event.kind==='model-request'),false);
  tasks=new TaskStore(storage,()=>1001);
  const query=await run({action:'task-resume',id:'mcp-restored',steps:1});
  assert.equal(query.status,'completed',query.error);assert.equal(firstFact(object(query.value).task).amountCents,901);
  assert.ok(query.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
  const composed=await run({action:'task-resume',id:'mcp-restored',steps:1});
  assert.equal(composed.status,'completed',composed.error);assert.equal(object(object(composed.value).task).position,'approval');
  assert.equal(composed.events?.some(event=>event.kind==='mcp-message'),false,'saved facts do not reconnect to MCP for report composition');
  const inspect=await run({action:'task-inspect',id:'mcp-restored'});
  assert.equal(inspect.status,'completed',inspect.error);assert.equal(inspect.events?.some(event=>event.kind==='mcp-message'||event.kind==='model-request'),false);
});

test('MCP historical observations use the selected real query path before saving a preference record',async()=>{
 let database=emptyPreferenceDatabase();
 const preferences=new PreferenceStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);}},()=>1000);
 const result=await executeSandbox({project:mcpScopeProject,input:{action:'remember-observation',id:'mcp-observed',question:'2026-10华东线上销售额',keywords:['销售','报告'],explicit:true,reusable:true,ttlMs:60000},data,budget:projectModelBudget},{preference:preferences.handler(mcpScopeProject.id,'observation-session'),simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);
 assert.ok(result.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
 const stored=(object(database.projects[mcpScopeProject.id].state).entries as Record<string,unknown>[]).find(value=>value.id==='mcp-observed');
 assert.equal(object(stored?.value).amountCents,1201);assert.deepEqual(object(stored?.value).rowIds,['oct-online']);
 assert.equal(object(stored?.source).kind,'tool-observation');
});

import { analysisProject } from '../src/lib/project-course/analysis-projects';
test('the analysis stage retains MCP chat and actually analyzes the resolved follow-up scope',async()=>{
 const first=await executeSandbox({project:analysisProject,input:'2026-10华东线上销售额',data,conversation:{id:'analysis-followup',revision:0,state:null},budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 assert.equal(first.status,'completed',first.error);assert.ok(first.conversation);
 assert.ok(first.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
 const next=await executeSandbox({project:analysisProject,input:'那上个月也分析一下并生成JSON产物',data,conversation:first.conversation,budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 assert.equal(next.status,'completed',next.error);assert.equal(firstFact(next.value).amountCents,901);assert.deepEqual(firstFact(next.value).rowIds,['sep-online']);
 assert.equal(object((object(next.value).facts as unknown[])[0]).kind,'regions');
 assert.ok(next.events?.some(event=>event.kind==='analysis-result'&&object(event.output).status==='completed'));
 const request=object(next.events?.find(event=>event.kind==='model-request')?.input);
 assert.ok(JSON.stringify(request.input).includes('那上个月也分析一下并生成JSON产物'),'the real model request retains the learner question');
 const sameMonth=await executeSandbox({project:analysisProject,input:'那同月线下也分析',data,conversation:next.conversation,budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 assert.equal(sameMonth.status,'completed',sameMonth.error);assert.equal(firstFact(sameMonth.value).amountCents,99999);assert.deepEqual(firstFact(sameMonth.value).rowIds,['sep-offline']);
});

import { analysisPersonalBefore, analysisPersonalAfter } from './analysis-continuity';
test('personal MCP code adds analysis without replacing prior task, memory, query or main implementations',async()=>{
 for(const file of ['src/main.ts','src/task-run.ts','src/report.ts','src/memory.ts','src/sales-query.ts','src/sales-data.ts'])assert.equal(analysisPersonalAfter.files[file],analysisPersonalBefore.files[file],file);
 const run=(input:unknown)=>executeSandbox({project:analysisPersonalAfter,input,budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 const query=await run('2026-10华东线上销售额');assert.equal(query.status,'completed',query.error);assert.equal(firstFact(query.value).amountCents,125000);assert.ok(query.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
 const analysis=await run('分析2026-10华东线上销售额，生成JSON产物');assert.equal(analysis.status,'completed',analysis.error);assert.equal(firstFact(analysis.value).amountCents,125000);assert.ok(analysis.events?.some(event=>event.kind==='analysis-result'));
 const denied=await run('私密问题');assert.equal(denied.status,'failed');assert.match(denied.error!,/personal_input_guard/);assert.equal(denied.events?.some(event=>event.kind==='model-request'||event.kind==='mcp-message'),false);
});

import { analysisRepairProject } from '../src/lib/project-course/analysis-repair-projects';
test('a verified analysis repair keeps its first error but can complete a report and saved task',async()=>{
 let database=emptyTaskDatabase();const tasks=new TaskStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const run=(input:unknown)=>executeSandbox({project:analysisRepairProject,input,data,budget:projectModelBudget},{task:tasks.handler(analysisRepairProject,{mode:'simulated',model:null,configured:true}),simulatedModel:simulateProjectModel});
 const question='分析2026-10华东线上销售额，生成JSON产物',answer=await run(question);
 assert.equal(answer.status,'completed',answer.error);assert.equal(answer.events?.filter(event=>event.kind==='analysis-result').length,2);
 assert.equal(firstFact(answer.value).amountCents,1201);assert.equal(object((object(answer.value).errors as unknown[])[0]).code,'analysis_validation');
 const report=await run({action:'preview-report',question});assert.equal(report.status,'completed',report.error);assert.equal(firstFact(object(report.value).report).amountCents,1201);
 assert.equal((await run({action:'task-start',id:'repaired-task',question})).status,'completed');
 const queried=await run({action:'task-resume',id:'repaired-task',steps:1});assert.equal(queried.status,'completed',queried.error);assert.equal(object(object(queried.value).task).position,'report');
 assert.equal(queried.events?.filter(event=>event.kind==='analysis-result').length,2);assert.ok(queried.events?.some(event=>event.kind==='tool-result'&&object(event.output).code==='analysis_validation'));
 const composed=await run({action:'task-resume',id:'repaired-task',steps:1});assert.equal(composed.status,'completed',composed.error);assert.equal(object(object(composed.value).task).position,'approval');assert.equal(composed.events?.some(event=>event.kind==='analysis-result'||event.kind==='tool-call'),false);
});

test('repair claims and an independent failed query cannot advance a report or task',async()=>{
 for(const fault of ['claim','other-query'] as const){
  let database=emptyTaskDatabase();const tasks=new TaskStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
  const run=(input:unknown)=>{let injected=false;return executeSandbox({project:analysisRepairProject,input,data:{...data,failRegion:'华南'},budget:projectModelBudget},{task:tasks.handler(analysisRepairProject,{mode:'simulated',model:null,configured:true}),simulatedModel:async(request,context)=>{
   const result=await simulateProjectModel(request,context,fault==='claim'?'repair-claim':'normal');
   if(fault==='other-query'&&!injected&&result.output.some(item=>item.type==='function_call'&&item.name==='analyze_sales')){injected=true;return{...result,output:[...result.output,{type:'function_call',call_id:'independent-failure',name:'query_sales',arguments:JSON.stringify({month:'2026-10',region:'华南',channel:'online'})}]};}
   return result;
  }});};
  const question='分析2026-10华东线上销售额，生成JSON产物';
  const report=await run({action:'preview-report',question});assert.equal(report.status,'failed',fault);assert.match(report.error!,/report_incomplete/);
  assert.equal((await run({action:'task-start',id:'incomplete-'+fault,question})).status,'completed');
  const queried=await run({action:'task-resume',id:'incomplete-'+fault,steps:1});assert.equal(queried.status,'completed',queried.error);assert.equal(object(object(queried.value).task).position,'blocked',fault);assert.equal(object(object(queried.value).task).report,null);
  assert.equal(queried.events?.filter(event=>event.kind==='analysis-result').length,fault==='claim'?1:2);
  if(fault==='other-query')assert.ok(queried.events?.some(event=>event.callId==='independent-failure'&&event.kind==='error'));
 }
});

import { repairPersonalBefore, repairPersonalAfter } from './repair-continuity';
test('personal analysis code continues to bounded repair and report completion without replacing its preceding business paths',async()=>{
 for(const file of ['src/main.ts','src/task-run.ts','src/memory.ts','src/sales-query.ts','src/sales-data.ts','src/mcp-client.ts'])assert.equal(repairPersonalAfter.files[file],repairPersonalBefore.files[file],file);
 const run=(input:unknown)=>executeSandbox({project:repairPersonalAfter,input,budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 const report=await run({action:'preview-report',question:'分析2026-10华东线上销售额并修复错误'});
 assert.equal(report.status,'completed',report.error);assert.equal(firstFact(object(report.value).report).amountCents,125000);assert.equal(report.events?.filter(event=>event.kind==='analysis-result').length,2);
 assert.match(object(report.events?.filter(event=>event.kind==='model-request').at(-1)?.input).instructions as string,/我的报告先写范围/);
 const chat=await run('2026-10华东线上销售额');assert.equal(chat.status,'completed',chat.error);assert.equal(firstFact(chat.value).amountCents,125000);assert.ok(chat.events?.some(event=>event.kind==='mcp-message'&&object(object(event.output).message).method==='tools/call'));
 const denied=await run('私密问题');assert.equal(denied.status,'failed');assert.match(denied.error!,/personal_input_guard/);assert.equal(denied.events?.some(event=>event.kind==='model-request'),false);
});
