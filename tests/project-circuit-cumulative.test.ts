import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {projectModelBudget} from '../src/lib/models/project';
import {circuitProject,circuitProbeProject} from '../src/lib/project-course/circuit-projects';
import {queryReadMetrics} from '../src/lib/execution/query-activity';
import {TaskStore,emptyTaskDatabase} from '../src/lib/project-course/task-store';
const object=(value:unknown)=>value as Record<string,unknown>;
const fact=(value:unknown)=>object((object(value).facts as unknown[])[0]);
const data={dataset:'circuit-cumulative',rows:[
 {id:'a',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:1701,quantity:4},
 {id:'b',month:'2026-09',region:'华东',channel:'online',product:'A',amountCents:901,quantity:3},
 {id:'c',month:'2026-10',region:'华南',channel:'online',product:'A',amountCents:7100,quantity:2},
 {id:'d',month:'2026-10',region:'华东',channel:'offline',product:'A',amountCents:9900,quantity:1},
 {id:'e',month:'2026-09',region:'华南',channel:'online',product:'A',amountCents:4800,quantity:2},
]};
const query={month:'2026-10',region:'华东',channel:'online'};
const calls=(events:NonNullable<Awaited<ReturnType<typeof executeSandbox>>['events']>)=>events.filter(e=>e.kind==='mcp-message'&&object(e.output).direction==='sent'&&object(object(e.output).message).method==='tools/call');
test('circuit keeps ordinary cached MCP chat, paired follow-ups and explicit report commands',async()=>{
 const run=(input:unknown,conversation?:Parameters<typeof executeSandbox>[0]['conversation'])=>executeSandbox({project:circuitProject,input,data,conversation,budget:projectModelBudget},{simulatedModel:simulateProjectModel});
 const first=await run('2026-10华东线上销售额',{id:'circuit-chat',revision:0,state:null});assert.equal(first.status,'completed',first.error);assert.equal(fact(first.value).amountCents,1701);assert.ok(first.conversation);assert.equal(calls(first.events!).length,1);assert.equal(queryReadMetrics(first.events).reads,1);
 const followup=await run('那上个月呢',first.conversation);assert.equal(followup.status,'completed',followup.error);assert.equal(fact(followup.value).amountCents,901);
 const cached=await run('实验 '+JSON.stringify({queries:[query,query]}));assert.equal(cached.status,'completed',cached.error);assert.equal(calls(cached.events!).length,1);assert.equal(queryReadMetrics(cached.events).reused,1);
 const preview=await run({action:'preview-report',question:'2026-10华东线上销售额'});assert.equal(preview.status,'completed',preview.error);assert.equal(object(object(preview.value).report).completeness,'complete');assert.equal(fact(object(preview.value).report).amountCents,1701);
});
test('different cache keys exercise the actual half-open probe and following healthy MCP read',async()=>{
 const [a,b,c,d,e]=data.rows.map(row=>({month:row.month,region:row.region,channel:row.channel}));
 const input='熔断实验 '+JSON.stringify({steps:[{query:a},{query:b},{waitMs:650},{parallel:[c,d]}]});
 const result=await executeSandbox({project:circuitProbeProject,input,data,scenario:'mcp-circuit-recover',budget:projectModelBudget},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed',result.error);
 const circuit=object(object(result.value).circuit);assert.equal(circuit.phase,'closed');assert.equal(circuit.probes,1);assert.equal(circuit.remoteAttempts,3);assert.equal(calls(result.events!).length,3);assert.equal(queryReadMetrics(result.events).reused,0);
 const observations=circuit.observations as Record<string,unknown>[];assert.equal(observations.filter(row=>row.route==='probe').length,1);assert.ok(observations.some(row=>row.code==='circuit_probe_busy'));const after=await executeSandbox({project:circuitProbeProject,input:'熔断实验 '+JSON.stringify({steps:[{query:a},{query:b},{waitMs:650},{query:c},{query:e}]}),data,scenario:'mcp-circuit-recover',budget:projectModelBudget},{simulatedModel:simulateProjectModel});assert.equal(after.status,'completed',after.error);assert.equal(calls(after.events!).length,4);assert.equal(queryReadMetrics(after.events).reused,0);const state=object(object(after.value).circuit);assert.equal(state.phase,'closed');assert.equal(state.probes,1);assert.ok((state.observations as Record<string,unknown>[]).some(row=>row.route==='primary'&&row.ok===true&&object(row.query).month==='2026-09'&&object(row.query).region==='华南'));
});
test('verified repair remains complete under circuit task evidence and survives a fresh task store',async()=>{
 let database=emptyTaskDatabase();const storage={async transact<T>(change:(state:typeof database)=>T){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}};let tasks=new TaskStore(storage,()=>1000);
 const run=(input:unknown)=>executeSandbox({project:circuitProject,input,data,budget:projectModelBudget},{simulatedModel:simulateProjectModel,task:tasks.handler(circuitProject,{mode:'simulated',model:null,configured:true})});
 assert.equal((await run({action:'task-start',id:'r',question:'分析2026-10华东线上销售额'})).status,'completed');
 const queried=await run({action:'task-resume',id:'r'});assert.ok(queried.status==='completed'||queried.status==='limited'&&queried.error?.includes('输出'),queried.error);assert.equal(queried.events?.filter(e=>e.kind==='analysis-result').length,2);if(queried.status==='limited')assert.equal(queried.events?.some(e=>e.kind==='final'),false);
 tasks=new TaskStore(storage,()=>1001);const inspected=await run({action:'task-inspect',id:'r'});assert.equal(inspected.status,'completed',inspected.error);const saved=object(object(inspected.value).task);assert.equal(saved.position,'report');assert.deepEqual(saved.missing,[]);assert.equal(object(saved.retry).status,'ready');assert.equal(object(object(saved.retry).firstError).code,'analysis_validation');
 const resumed=await run({action:'task-resume',id:'r'});assert.equal(resumed.status,'completed',resumed.error);assert.equal(object(object(resumed.value).task).position,'approval');assert.equal(calls(resumed.events!).length,0);assert.equal(resumed.events?.some(e=>e.kind==='analysis-start'),false);
});
test('a limit before checkpoint settlement keeps running intent and recovery hands off without replay',async()=>{
 let database=emptyTaskDatabase();const storage={async transact<T>(change:(state:typeof database)=>T){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}};let tasks=new TaskStore(storage,()=>1000);
 const run=(input:unknown,large=false)=>executeSandbox({project:circuitProject,input,data,budget:projectModelBudget},{task:tasks.handler(circuitProject,{mode:'simulated',model:null,configured:true}),simulatedModel:async(request,context)=>{
  const response=await simulateProjectModel(request,context);
  if(large&&response.output.some(item=>item.type==='message')){const value=JSON.parse(response.output_text);value.answer+='x'.repeat(4000);const text=JSON.stringify(value);return{...response,output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};}
  return response;
 }});
 assert.equal((await run({action:'task-start',id:'unsettled',question:'分析2026-10华东线上销售额'})).status,'completed');
 const limited=await run({action:'task-resume',id:'unsettled'},true);assert.equal(limited.status,'limited');
 tasks=new TaskStore(storage,()=>1001);const inspected=await run({action:'task-inspect',id:'unsettled'});assert.equal(inspected.status,'completed',inspected.error);const before=object(object(inspected.value).task);assert.equal(before.position,'query');assert.equal(object(before.retry).status,'running');assert.equal(fact(object(before.retry)).quantity,4);
 const resumed=await run({action:'task-resume',id:'unsettled'});assert.equal(resumed.status,'completed',resumed.error);const saved=object(object(resumed.value).task);assert.equal(object(saved.retry).status,'handoff');assert.equal(object(object(saved.retry).handoff).costUncertain,true);assert.equal(fact(object(saved.retry)).quantity,4);assert.equal(resumed.events?.some(e=>e.kind==='model-request'||e.kind==='mcp-message'||e.kind==='analysis-start'),false);
});
test('parallel query receipts serialize checkpoint writes when storage completion is asynchronous',async()=>{
 let database=emptyTaskDatabase(),queue=Promise.resolve();
 const storage={transact<T>(change:(state:typeof database)=>T):Promise<T>{const work=queue.then(async()=>{await new Promise(resolve=>setTimeout(resolve,30));const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);});queue=work.then(()=>{},()=>{});return work;},async lock(){return()=>{};}};
 const tasks=new TaskStore(storage,()=>1000);
 const run=(input:unknown)=>executeSandbox({project:circuitProject,input,data,budget:projectModelBudget},{simulatedModel:simulateProjectModel,task:tasks.handler(circuitProject,{mode:'simulated',model:null,configured:true})});
 assert.equal((await run({action:'task-start',id:'parallel-save',question:'2026-10华东和华南线上销售额'})).status,'completed');
 const queryResult=await run({action:'task-resume',id:'parallel-save'});assert.equal(queryResult.status,'completed',queryResult.error);const state=object(object(queryResult.value).task);assert.equal(state.position,'report',JSON.stringify(state));assert.equal((state.facts as unknown[]).length,2);assert.deepEqual(state.missing,[]);
 const inspected=await run({action:'task-inspect',id:'parallel-save'});assert.equal(inspected.status,'completed',inspected.error);assert.deepEqual(object(object(inspected.value).task).facts,state.facts);
});
import {PreferenceStore,emptyPreferenceDatabase} from '../src/lib/project-course/preference-store';
test('the partial task also completes with the real empty preference capability supplied by both hosts',async()=>{
 let database=emptyTaskDatabase(),memory=emptyPreferenceDatabase();
 const tasks=new TaskStore({async transact(change){const next=structuredClone(database),value=change(next);database=next;return structuredClone(value);},async lock(){return()=>{};}},()=>1000);
 const preferences=new PreferenceStore({async transact(change){const next=structuredClone(memory),value=change(next);memory=next;return structuredClone(value);}},()=>1000);
 const run=(input:unknown)=>executeSandbox({project:circuitProject,input,data:{primary:data,backup:null},scenario:'mcp-circuit-region',budget:projectModelBudget},{task:tasks.handler(circuitProject,{mode:'simulated',model:null,configured:true}),preference:preferences.handler(circuitProject.id,'empty'),simulatedModel:(request,context)=>simulateProjectModel(request,context,'mcp-circuit-region')});
 assert.equal((await run({action:'task-start',id:'with-memory',question:'2026-10华东和华南线上销售额'})).status,'completed');
 const query=await run({action:'task-resume',id:'with-memory'});assert.equal(query.status,'completed',query.error);assert.equal(object(object(query.value).task).position,'partial-report',JSON.stringify(query.value));assert.equal((object(object(query.value).task).facts as unknown[]).length,1);
});
