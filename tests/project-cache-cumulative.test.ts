import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {projectModelBudget} from '../src/lib/models/project';
import {queryCancelProject as project} from '../src/lib/project-course/query-cache-projects';
import {queryReadMetrics} from '../src/lib/execution/query-activity';
import {TaskStore,emptyTaskDatabase} from '../src/lib/project-course/task-store';
const data={dataset:'cache-cumulative',rows:[
 {id:'oct',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:7300,quantity:4},
 {id:'sep',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:6800,quantity:3},
]};
const object=(value:unknown)=>value as Record<string,unknown>;
const fact=(value:unknown)=>object((object(value).facts as unknown[])[0]);
const query={month:'2026-10',region:'华东',channel:'online'};
const mcpCalls=(events:NonNullable<Awaited<ReturnType<typeof executeSandbox>>['events']>)=>events.filter(e=>e.kind==='mcp-message'&&object(e.output).direction==='sent'&&object(object(e.output).message).method==='tools/call').length;
test('cache wraps actual MCP reads and keeps paired follow-ups and persisted task commands',async()=>{
 let database=emptyTaskDatabase();const tasks=new TaskStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const run=(input:unknown,conversation?:Parameters<typeof executeSandbox>[0]['conversation'])=>executeSandbox({project,input,data,conversation,budget:projectModelBudget},{simulatedModel:simulateProjectModel,task:tasks.handler(project,{mode:'simulated',model:null,configured:true})});
 const first=await run('2026-10华东线上销售额',{id:'cache-history',revision:0,state:null});assert.equal(first.status,'completed',first.error);assert.equal(fact(first.value).amountCents,7300);assert.equal(mcpCalls(first.events!),1);assert.ok(first.conversation);
 const next=await run('那上个月呢',first.conversation);assert.equal(next.status,'completed',next.error);assert.equal(fact(next.value).amountCents,6800);assert.equal(mcpCalls(next.events!),1);
 const repeated=await run('实验 '+JSON.stringify({queries:[query,query]}));assert.equal(repeated.status,'completed',repeated.error);assert.equal(queryReadMetrics(repeated.events).reads,1);assert.equal(queryReadMetrics(repeated.events).reused,1);assert.equal(mcpCalls(repeated.events!),1);
 assert.equal((await run({action:'task-start',id:'cache-task',question:'那上个月呢'},first.conversation)).status,'completed');
 const resumed=await run({action:'task-resume',id:'cache-task'});assert.equal(resumed.status,'completed',resumed.error);assert.equal(object(object(resumed.value).task).position,'report');assert.equal(fact(object(resumed.value).task).amountCents,6800);assert.equal(mcpCalls(resumed.events!),1);
});
test('changing the lab source cannot replace a captured MCP input and a new run reads the new snapshot',async()=>{
 const changed={...data,rows:data.rows.map(row=>({...row,amountCents:row.amountCents+1000}))};
 const input='实验 '+JSON.stringify({steps:[{query},{source:{version:'2',data:changed}},{query}]});
 const result=await executeSandbox({project,input,data,budget:projectModelBudget},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed',result.error);
 const receipts=object(result.value).receipts as {result:{ok:boolean;code?:string}}[];assert.equal(receipts[1].result.ok,false);assert.equal(receipts[1].result.code,'cache_source_changed');assert.equal(mcpCalls(result.events!),1);assert.deepEqual(object(result.value).facts,[]);
 const restarted=await executeSandbox({project,input:'2026-10华东线上销售额',data:changed,budget:projectModelBudget},{simulatedModel:simulateProjectModel});assert.equal(restarted.status,'completed',restarted.error);assert.equal(fact(restarted.value).amountCents,8300);assert.equal(mcpCalls(restarted.events!),1);
});
