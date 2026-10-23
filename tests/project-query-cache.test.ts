import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import type {ProjectSource} from '../src/lib/execution/types';
const source=(code:string):ProjectSource=>({id:'query-cache-probe',version:'1',entry:'src/main.ts',files:{'src/main.ts':code}});

test('a project wait lasts beyond one second and remains inside the original execution deadline',async()=>{
 const project=source(`export async function run(input,adapters){await adapters.wait(1150);adapters.registerTool('read',()=>7);return adapters.tool('read',{},'after-wait');}`);
 const complete=await executeSandbox({project,input:'wait',budget:{timeMs:3000}});
 assert.equal(complete.status,'completed',complete.error);assert.equal(complete.value,7);
 const call=complete.events!.find(event=>event.kind==='tool-call')!;assert.ok(call.elapsedMs>=1120,`wait ended early: ${call.elapsedMs}`);
 const limited=await executeSandbox({project,input:'wait',budget:{timeMs:500}});assert.equal(limited.status,'limited');assert.ok(!limited.events?.some(event=>event.kind==='tool-call'));
});

test('a completed tool receipt can be reused for another call id without executing the tool again',async()=>{
 const project=source(`export async function run(input,adapters){let calls=0;adapters.registerTool('read',()=>({amountCents:7100,calls:++calls}));const first=await adapters.toolReceipt('read',{},'first');const second=await adapters.reuseToolResult(first.operationId,'second');return {first:first.value,second};}`);
 const result=await executeSandbox({project,input:'reuse',budget:{timeMs:2000}});assert.equal(result.status,'completed',result.error);assert.deepEqual(result.value,{first:{amountCents:7100,calls:1},second:{amountCents:7100,calls:1}});
 assert.equal(result.events!.filter(event=>event.kind==='tool-call').length,1);
 const reused=result.events!.find(event=>event.kind==='tool-reuse')!;assert.equal(reused.callId,'second');assert.equal((reused.output as {sourceOperationId:string}).sourceOperationId,result.events!.find(event=>event.kind==='tool-call')!.operationId);
 const forged=await executeSandbox({project:source(`export async function run(input,a){return a.reuseToolResult('invented','fake');}`),input:'fake'});assert.equal(forged.status,'failed');assert.ok(!forged.events?.some(event=>event.kind==='tool-reuse'));
});

test('stopping a real wait prevents subsequent dispatch and leaves no late event writes',async()=>{
 const abort=new AbortController();let started=false;
 const project=source(`export async function run(input,a){await a.wait(2000);a.registerTool('read',()=>7);return a.tool('read',{},'late');}`);
 const result=await executeSandbox({project,input:'stop',budget:{timeMs:3000}},{signal:abort.signal,onEvent:event=>{if(event.kind==='wait-start'){started=true;setTimeout(()=>abort.abort(),30);}}});
 assert.ok(started);assert.equal(result.status,'stopped');assert.ok(!result.events!.some(event=>event.kind==='tool-call'));
 const serialized=JSON.stringify(result);await new Promise(resolve=>setTimeout(resolve,100));assert.equal(JSON.stringify(result),serialized);
 const recovered=await executeSandbox({project:source(`export async function run(input,a){await a.wait(1);return 7;}`),input:'next'});assert.equal(recovered.value,7);
});

test('a failed operation cannot be reused and successful reuse events survive real check persistence',async()=>{
 const failed=await executeSandbox({project:source(`export async function run(input,a){let failed;a.registerTool('read',(args,context)=>{failed=context.operationId;throw new Error('read-failed');});try{await a.tool('read',{},'bad');}catch{}return a.reuseToolResult(failed,'fake');}`),input:'failure'});assert.equal(failed.status,'failed');assert.ok(!failed.events!.some(event=>event.kind==='tool-reuse'));
 const {runExerciseChecks}=await import('../src/lib/execution/check');const {ProjectProgressStore}=await import('../src/lib/project-course/progress');
 const project=source(`export async function run(input,a){await a.wait(1);a.registerTool('read',()=>7100);const first=await a.toolReceipt('read',{},'one');return a.reuseToolResult(first.operationId,'two');}`);
 const report=await runExerciseChecks({version:'1',checksVersion:'1',checks:[{id:'reuse',label:'successful reuse',input:'read',verify:result=>({passed:result.value===7100,evidence:'7100'})}]},{project,revision:1,lessonId:'query-cache-capabilities',lessonVersion:'1',stage:'S8'});
 assert.equal(report.status,'passed');const records=new Map<string,string>(),storage={getItem:(key:string)=>records.get(key)??null,setItem:(key:string,value:string)=>{records.set(key,value);}};
 const progress=new ProjectProgressStore(()=>storage);await progress.load();assert.equal(await progress.recordCheck(report),true);const reopened=new ProjectProgressStore(()=>storage);await reopened.load();assert.deepEqual(reopened.getSnapshot().record,progress.getSnapshot().record);
 const events=JSON.stringify(reopened.getSnapshot().record);assert.match(events,/wait-start/);assert.match(events,/wait-end/);assert.match(events,/tool-reuse/);
});

test('the learner query cache performs one actual read for sequential equal queries and keeps each call id',async()=>{
 const {queryCacheProject}=await import('../src/lib/project-course/query-cache-projects');
 const result=await executeSandbox({project:queryCacheProject,input:'实验 '+JSON.stringify({queries:[{month:'2026-10',region:'华东'},{month:'2026-10',region:'华东'}]}),budget:{timeMs:3000,outputChars:24000}});
 assert.equal(result.status,'completed',result.error);const value=result.value as {facts:{amountCents:number}[];receipts:{callId:string}[]};assert.deepEqual(value.facts.map(fact=>fact.amountCents),[180000,180000]);assert.deepEqual(value.receipts.map(receipt=>receipt.callId),['lab_0','lab_1']);
 assert.equal(result.events!.filter(event=>event.kind==='tool-call'&&event.label==='query_sales_read').length,1);assert.equal(result.events!.filter(event=>event.kind==='tool-reuse').length,1);
});

test('the same cache first hits and then actually reads after its TTL expires',async()=>{
 const {queryTtlProject}=await import('../src/lib/project-course/query-cache-projects');const query={month:'2026-10',region:'华东'};
 const result=await executeSandbox({project:queryTtlProject,input:'实验 '+JSON.stringify({steps:[{query},{query},{waitMs:1200},{query}]}),budget:{timeMs:3000,outputChars:24000}});
 assert.equal(result.status,'completed',result.error);assert.equal(result.events!.filter(event=>event.kind==='tool-call'&&event.label==='query_sales_read').length,2);assert.equal(result.events!.filter(event=>event.kind==='tool-reuse').length,1);
});

const cacheData={dataset:'cache-check',rows:[{id:'east',month:'2026-10',region:'华东',channel:'online',product:'a',quantity:1,amountCents:7100},{id:'south',month:'2026-10',region:'华南',channel:'offline',product:'b',quantity:1,amountCents:3300}]};
test('one filled cache binds data versions and grants and refuses changed data under the old version',async()=>{
 const {queryVersionProject}=await import('../src/lib/project-course/query-cache-projects');const query={month:'2026-10',region:'华东'};const changed={...cacheData,rows:cacheData.rows.map(row=>row.id==='east'?{...row,amountCents:9000}:row)};
 const execute=(steps:unknown[])=>executeSandbox({project:queryVersionProject,input:'实验 '+JSON.stringify({steps}),data:cacheData,budget:{timeMs:3000,outputChars:32000}});
 const version=await execute([{query},{query},{source:{version:'2'}},{query},{source:{scope:{id:'new-grant'}}},{query},{source:{scope:{regions:['华南']}}},{query}]);
 assert.equal(version.status,'completed',version.error);const value=version.value as {facts:unknown[];receipts:{result:{ok:boolean;fact?:{amountCents:number};code?:string}}[]};assert.deepEqual(value.receipts.filter(item=>item.result.ok).map(item=>item.result.fact!.amountCents),[7100,7100,7100,7100]);assert.equal(value.receipts.at(-1)!.result.code,'query_permission');assert.deepEqual(value.facts,[]);assert.equal(version.events!.filter(event=>event.kind==='tool-call'&&event.label==='query_sales_read').length,3);
 const stale=await execute([{query},{query},{source:{data:changed}},{query}]);assert.equal(stale.status,'completed',stale.error);const staleValue=stale.value as {facts:unknown[];receipts:{result:{code?:string}}[]};assert.equal(staleValue.receipts.at(-1)!.result.code,'cache_version_conflict');assert.deepEqual(staleValue.facts,[]);
});

function readPeak(events:NonNullable<Awaited<ReturnType<typeof executeSandbox>>['events']>){const reads=new Set<string>(),active=new Set<string>();let peak=0;for(const event of events){if(event.kind==='tool-call'&&event.label==='query_sales_read'){reads.add(event.operationId!);active.add(event.operationId!);peak=Math.max(peak,active.size);}else if(reads.has(event.operationId!)&&(event.kind==='tool-result'||event.kind==='error'))active.delete(event.operationId!);}return {peak,reads:reads.size,active:active.size};}
test('different keys genuinely overlap but no more than two reads run at once',async()=>{
 const {queryPoolProject}=await import('../src/lib/project-course/query-cache-projects');
 const parallel=[{month:'2026-10',region:'华东'},{month:'2026-10',region:'华南'},{month:'2026-10'},{month:'2026-09'}];
 const result=await executeSandbox({project:queryPoolProject,input:'实验 '+JSON.stringify({parallel}),data:cacheData,budget:{timeMs:3000,outputChars:24000}});assert.equal(result.status,'completed',result.error);assert.deepEqual(readPeak(result.events!),{peak:2,reads:4,active:0});
});

test('concurrent equal keys share actual work and a failed shared promise is removed before retry',async()=>{
 const {querySingleflightProject}=await import('../src/lib/project-course/query-cache-projects');const query={month:'2026-10',region:'华东'};
 const result=await executeSandbox({project:querySingleflightProject,input:'实验 '+JSON.stringify({parallel:[query,query,query]}),data:cacheData,budget:{timeMs:3000,outputChars:24000}});assert.equal(result.status,'completed',result.error);assert.deepEqual(readPeak(result.events!),{peak:1,reads:1,active:0});assert.equal(result.events!.filter(event=>event.kind==='tool-reuse').length,2);
 const failure=await executeSandbox({project:querySingleflightProject,input:'实验 '+JSON.stringify({steps:[{parallel:[query,query,query]},{query}]}),data:{...cacheData,readError:true},budget:{timeMs:3000,outputChars:24000}});assert.equal(failure.status,'completed',failure.error);assert.equal(readPeak(failure.events!).reads,2);const value=failure.value as {facts:{amountCents:number}[];errors:unknown[]};assert.equal(value.errors.length,4);assert.deepEqual(value.facts,[]);
 const recovered=await executeSandbox({project:querySingleflightProject,input:'实验 '+JSON.stringify({queries:[query]}),data:cacheData,budget:{timeMs:3000,outputChars:24000}});assert.equal(recovered.status,'completed',recovered.error);assert.equal((recovered.value as {facts:{amountCents:number}[]}).facts[0].amountCents,7100);
});

test('cancelling queued work prevents its reads, keeps completed facts, and allows a cancelled key to retry',async()=>{
 const {queryCancelProject}=await import('../src/lib/project-course/query-cache-projects');const warm={month:'2026-10',region:'华东',channel:'online'};
 const queued=[{month:'2026-10',region:'华南'},{month:'2026-09'},{month:'2026-10'}];
 const result=await executeSandbox({project:queryCancelProject,input:'实验 '+JSON.stringify({steps:[{query:warm},{parallel:queued,cancelAfterMs:20},{query:warm},{query:queued[2]}]}),data:cacheData,budget:{timeMs:3000,outputChars:32000}});assert.equal(result.status,'completed',result.error);
 const value=result.value as {facts:{amountCents:number|null}[];errors:{result:{code:string}}[];receipts:{result:{fact?:{amountCents:number|null}}}[]};assert.equal(value.errors.length,1);assert.ok(value.errors.every(item=>item.result.code==='query_cancelled'));assert.equal(value.receipts[4].result.fact!.amountCents,7100);assert.equal(value.receipts[5].result.fact!.amountCents,10400);assert.equal(readPeak(result.events!).reads,4);assert.equal(result.events!.filter(event=>event.kind==='tool-reuse').length,1);
});

test('ordinary model-driven independent queries use the same bounded pool and preserve paired receipts',async()=>{
 const {queryCancelProject}=await import('../src/lib/project-course/query-cache-projects');const {simulateProjectModel}=await import('../src/lib/execution/project-simulation');
 const result=await executeSandbox({project:queryCancelProject,input:'2026-10 华东和华南销售额',data:cacheData,budget:{timeMs:4000,outputChars:24000}},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed',result.error);assert.deepEqual(readPeak(result.events!),{peak:2,reads:2,active:0});const value=result.value as {facts:{amountCents:number}[]};assert.deepEqual(value.facts.map(fact=>fact.amountCents).sort((a,b)=>a-b),[3300,7100]);
});

test('user stop while reads are queued preserves a completed fact and starts no late read',async()=>{
 const {queryCancelProject}=await import('../src/lib/project-course/query-cache-projects');const controller=new AbortController();let reads=0,atStop=0;
 const parallel=[{month:'2026-10',region:'华东'},{month:'2026-10',region:'华南'},{month:'2026-10'},{month:'2026-09'},{month:'2026-09',region:'华东'},{month:'2026-09',region:'华南'}];
 const result=await executeSandbox({project:queryCancelProject,input:'实验 '+JSON.stringify({parallel}),data:cacheData,budget:{timeMs:3000,outputChars:24000}},{signal:controller.signal,onEvent:event=>{if(event.kind==='tool-call'&&event.label==='query_sales_read')reads++;if(event.kind==='tool-result'&&event.label==='query_sales 返回'&&!controller.signal.aborted){atStop=reads;controller.abort();}}});
 assert.equal(result.status,'stopped');assert.ok(atStop>0&&atStop<6);assert.equal(reads,atStop);assert.ok(result.events!.some(event=>event.kind==='tool-result'&&event.label==='query_sales 返回'&&[7100,3300,10400,null].includes((event.output as {amountCents:number|null}).amountCents)));const saved=JSON.stringify(result);await new Promise(resolve=>setTimeout(resolve,120));assert.equal(JSON.stringify(result),saved);assert.equal(reads,atStop);
});

test('all cache lessons use actual behavior checks and reject a cross-channel reuse fault',async()=>{
 const {queryCacheLessons}=await import('../src/lib/project-course/query-cache-lessons');const {runProjectChecks}=await import('../src/lib/project-course/guide-checks');
 for(const lesson of queryCacheLessons){const report=await runProjectChecks(lesson,{project:lesson.reference,revision:1});assert.equal(report.status,'passed',JSON.stringify({lesson:lesson.id,rows:report.rows.filter(row=>row.state!=='passed')}));}
 const lesson=queryCacheLessons.at(-1)!;const broken=await runProjectChecks(lesson,{project:lesson.starter,revision:1});assert.equal(broken.status,'failed');assert.equal(broken.rows.find(row=>row.id==='range-channel')!.state,'failed');
 const alternate={...lesson.reference,files:{...lesson.reference.files,'src/query-pool.ts':lesson.reference.files['src/query-pool.ts'].replace('queue.shift()','queue.pop()'),'src/query-cache.ts':lesson.reference.files['src/query-cache.ts'].replaceAll('completed','records')}};
 const valid=await runProjectChecks(lesson,{project:alternate,revision:2});assert.equal(valid.status,'passed',JSON.stringify(valid.rows.filter(row=>row.state!=='passed')));
});

test('an edited cumulative retry project continues through cache wiring while retaining its own query and input guard',async()=>{
 const {queryCachePersonalBefore,queryCachePersonalConnected,queryCachePersonalAfter}=await import('./query-cache-continuity');const {simulateProjectModel}=await import('../src/lib/execution/project-simulation');
 for(const file of ['src/prompt.ts','src/sales-query.ts','src/sales-data.ts'])assert.equal(queryCachePersonalAfter.files[file],queryCachePersonalBefore.files[file]);
 for(const project of [queryCachePersonalBefore,queryCachePersonalConnected,queryCachePersonalAfter]){const result=await executeSandbox({project,input:'2026-10 华东线上销售额',budget:{timeMs:4000,outputChars:24000}},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed',result.error);assert.equal((result.value as {facts:{amountCents:number}[]}).facts[0].amountCents,125000);const empty=await executeSandbox({project,input:'  '});assert.equal(empty.status,'failed');assert.match(empty.error!,/my_input_required/);}
 const {queryCacheLessons}=await import('../src/lib/project-course/query-cache-lessons');const {runProjectChecks}=await import('../src/lib/project-course/guide-checks');const report=await runProjectChecks(queryCacheLessons.at(-1)!,{project:queryCachePersonalAfter,revision:1});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>row.state!=='passed')));
});

test('the ordinary model path also single-flights distinct calls for the same query',async()=>{
 const {queryCancelProject}=await import('../src/lib/project-course/query-cache-projects');const {simulateProjectModel}=await import('../src/lib/execution/project-simulation');
 const result=await executeSandbox({project:queryCancelProject,input:'2026-10 华东线上销售额',data:cacheData,scenario:'query-duplicate-requests',budget:{timeMs:4000,outputChars:24000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,'query-duplicate-requests')});
 assert.equal(result.status,'completed',result.error);assert.deepEqual(readPeak(result.events!),{peak:1,reads:1,active:0});assert.equal(result.events!.filter(event=>event.kind==='tool-reuse').length,2);
 const calls=result.events!.filter(event=>event.kind==='tool-call'&&event.label==='query_sales');assert.equal(new Set(calls.map(event=>event.callId)).size,3);assert.equal((result.value as {facts:{amountCents:number}[]}).facts[0].amountCents,7100);
});

test('analysis keeps its closure-bound operation id and restricted analysis/MCP modes receive no query capabilities',async()=>{
 const project=source(`export async function run(input,a){a.registerTool('probe',async(args,context)=>{const original=context.operationId;context.operationId='forged';return {original,result:await context.analyze({code:input,data:{dataset:'scope',filters:{month:'2026-10'},rows:[]},name:'scope.json'})};});return a.tool('probe',{},'analysis-call');}`);
 const code=`export function analyze(data,second){const root=Function('return this')();return {second:typeof second,adapters:typeof root.__projectAdapters,bridge:typeof root.__courseDispatch};}`;
 const analysis=await executeSandbox({project,input:code,budget:{timeMs:3000,outputChars:24000}});assert.equal(analysis.status,'completed',analysis.error);const value=analysis.value as {original:string;result:{artifact:{content:string}}};assert.deepEqual(JSON.parse(value.result.artifact.content),{second:'undefined',adapters:'undefined',bridge:'undefined'});assert.equal(analysis.events!.find(event=>event.kind==='tool-call')!.operationId,value.original);assert.equal(analysis.events!.find(event=>event.kind==='analysis-start')!.callId,'analysis-call');
 const isolated={...project,files:{...project.files,'src/mcp-service.ts':`const a=globalThis.__projectAdapters;a.registerTool('probe',(_args,context)=>({wait:typeof a.wait,receipt:typeof a.toolReceipt,reuse:typeof a.reuseToolResult,analyze:typeof context.analyze}));export function createMcpTools(){return [{name:'probe',description:'probe',inputSchema:{type:'object'},execute:()=>a.tool('probe',{},'isolated')}];}`}};
 const mcp=await executeSandbox({project:isolated,input:{kind:'call',name:'probe',arguments:{}},budget:{timeMs:3000}},{mcp:null,mcpQuery:true});assert.equal(mcp.status,'completed',mcp.error);assert.deepEqual(mcp.value,{ok:true,value:{wait:'undefined',receipt:'undefined',reuse:'undefined',analyze:'undefined'}});
});
