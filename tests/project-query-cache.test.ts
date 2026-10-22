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
 const progress=new ProjectProgressStore(()=>storage);progress.load();assert.equal(progress.recordCheck(report),true);const reopened=new ProjectProgressStore(()=>storage);reopened.load();assert.deepEqual(reopened.getSnapshot().record,progress.getSnapshot().record);
 const events=JSON.stringify(reopened.getSnapshot().record);assert.match(events,/wait-start/);assert.match(events,/wait-end/);assert.match(events,/tool-reuse/);
});
