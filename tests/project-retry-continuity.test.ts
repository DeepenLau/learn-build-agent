import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {projectModelBudget} from '../src/lib/models/project';
import {retryTaskProject} from '../src/lib/project-course/retry-projects';
import {TaskStore,emptyTaskDatabase} from '../src/lib/project-course/task-store';
import type {ConversationSnapshot,ModelHandler,ProjectSource} from '../src/lib/execution/types';
import {ModelError} from '../src/lib/models/config';
const data={dataset:'retry-cumulative',rows:[
 {id:'oct',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:1701,quantity:4},
 {id:'sep',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:901,quantity:3},
 {id:'other',month:'2026-09',region:'华东',channel:'offline',product:'A',amountCents:99000,quantity:1},
]};
const object=(value:unknown)=>value as Record<string,unknown>;
const task=(value:unknown)=>object(object(value).task);
const fact=(value:unknown)=>object((object(value).facts as unknown[])[0]);
function fixture(project:ProjectSource=retryTaskProject){
 let database=emptyTaskDatabase();
 const storage={async transact<T>(change:(value:typeof database)=>T){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}};
 let tasks=new TaskStore(storage,()=>1000);
 const run=(input:unknown,conversation?:ConversationSnapshot,model:ModelHandler=simulateProjectModel)=>executeSandbox({project,input,data,conversation,budget:projectModelBudget},{task:tasks.handler(project,{mode:'simulated',model:null,configured:true}),simulatedModel:model});
 return{run,reopen(){tasks=new TaskStore(storage,()=>1001);}};
}
test('retry keeps MCP chat and frozen follow-up context across a failed request and fresh task store',async()=>{
 const f=fixture(),first=await f.run('2026-10华东线上销售额',{id:'retry-chat',revision:0,state:null});
 assert.equal(first.status,'completed',first.error);assert.equal(fact(first.value).amountCents,1701);assert.ok(first.conversation);
 assert.ok(first.events?.some(e=>e.kind==='mcp-message'),'the selected query still reaches MCP');
 const started=await f.run({action:'task-start',id:'followup',question:'那上个月呢'},first.conversation);assert.equal(started.status,'completed',started.error);
 f.reopen();let calls=0;
 const queried=await f.run({action:'task-resume',id:'followup',steps:1},undefined,async(request,context)=>{if(++calls===1)throw new ModelError('network');return simulateProjectModel(request,context);});
 assert.equal(queried.status,'completed',queried.error);assert.equal(task(queried.value).position,'report');assert.equal(fact(task(queried.value)).amountCents,901);assert.deepEqual(fact(task(queried.value)).rowIds,['sep']);
 assert.equal(queried.events?.filter(e=>e.kind==='wait-start').length,1);assert.ok(queried.events?.some(e=>e.kind==='mcp-message'));assert.equal(queried.conversation,undefined);
 f.reopen();const composed=await f.run({action:'task-resume',id:'followup',steps:1});assert.equal(composed.status,'completed',composed.error);assert.equal(task(composed.value).position,'approval');assert.equal(fact(task(composed.value)).amountCents,901);assert.equal(composed.events?.some(e=>e.kind==='mcp-message'),false);
});
test('retry preserves first repair failure while verified repair advances and is never rerun for composition',async()=>{
 const f=fixture();assert.equal((await f.run({action:'task-start',id:'repaired',question:'分析2026-10华东线上销售额并修复错误'})).status,'completed');
 const query=await f.run({action:'task-resume',id:'repaired',steps:1});assert.equal(query.status,'completed',JSON.stringify({error:query.error,events:query.events?.map(e=>({kind:e.kind,label:e.label,chars:JSON.stringify(e.output??'').length}))}));assert.equal(task(query.value).position,'report',JSON.stringify({value:query.value,events:query.events?.map(e=>({kind:e.kind,label:e.label,error:e.error,chars:JSON.stringify(e.output??'').length}))}));assert.equal(fact(task(query.value)).quantity,4);
 const ledger=object(task(query.value).retry);assert.equal(ledger.status,'ready');assert.equal(object(ledger.firstError).code,'analysis_validation');assert.equal(object(ledger.used).maxAnalysisAttempts,2);assert.equal(query.events?.filter(e=>e.kind==='analysis-result').length,2);
 f.reopen();const composed=await f.run({action:'task-resume',id:'repaired',steps:1});assert.equal(composed.status,'completed',composed.error);assert.equal(task(composed.value).position,'approval');assert.equal(composed.events?.some(e=>e.kind==='analysis-start'),false);assert.equal(object(object(task(composed.value).retry).used).maxAnalysisAttempts,2);
});
test('a larger final response can still hit the real cap while the saved repair fact survives recovery',async()=>{
 const f=fixture();await f.run({action:'task-start',id:'large',question:'分析2026-10华东线上销售额'});
 const result=await f.run({action:'task-resume',id:'large'},undefined,async(request,context)=>{
  const response=await simulateProjectModel(request,context);
  if(response.output.some(item=>item.type==='message')){
   const value=JSON.parse(response.output_text);value.answer+='x'.repeat(4000);const text=JSON.stringify(value);
   return {...response,output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
  }
  return response;
 });
 assert.equal(result.status,'limited');assert.equal(result.events?.some(e=>e.kind==='final'),false);
 f.reopen();const restored=await f.run({action:'task-resume',id:'large'});assert.equal(restored.status,'completed',restored.error);
 const ledger=object(task(restored.value).retry);assert.equal(ledger.status,'handoff');assert.equal(object(ledger.handoff).costUncertain,true);assert.equal(fact(ledger).quantity,4);assert.equal(restored.events?.some(e=>e.kind==='analysis-start'||e.kind==='model-request'),false);
});
