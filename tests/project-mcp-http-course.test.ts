import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {mcpHttpProject} from '../src/lib/project-course/mcp-http-projects';

test('the current Agent loop selects HTTP and explicitly terminates before closing without changing its fact',async()=>{
 const result=await executeSandbox({project:mcpHttpProject,input:'2026-10 华东线上销售额',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);
 const value=result.value as {facts:{amountCents:number;filters:{channel:string}}[]};assert.equal(value.facts[0].amountCents,120000);assert.equal(value.facts[0].filters.channel,'online');
 const operations=result.events!.filter(event=>event.kind==='mcp-state');
 assert.equal((operations[0].input as {transport:string}).transport,'http');
 assert.deepEqual(operations.slice(-2).map(event=>(event.input as {method:string}).method),['terminate','close']);
 assert.equal((operations.at(-2)!.output as {terminated:boolean}).terminated,true);
});

test('protocol and tool failures reach the same loop as distinct paired receipts',async()=>{
 const {mcpProtocolProject}=await import('../src/lib/project-course/mcp-http-projects');
 for(const [scenario,code] of [['mcp-protocol-error','mcp_protocol'],['mcp-tool-failure','data_unavailable']] as const){
  const result=await executeSandbox({project:mcpProtocolProject,input:'2026-10 华东销售额',scenario,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);
  assert.equal((result.value as {errors:{code:string}[]}).errors[0].code,code);
  assert.deepEqual((result.value as {facts:unknown[]}).facts,[]);
 }
});

test('a broken connection keeps its error receipt and does not pretend that DELETE succeeded',async()=>{
 const {mcpConnectionProject}=await import('../src/lib/project-course/mcp-http-projects');
 const result=await executeSandbox({project:mcpConnectionProject,input:'2026-10 华东销售额',scenario:'mcp-disconnect',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);assert.equal((result.value as {errors:{code:string}[]}).errors[0].code,'mcp_connection');
 assert.ok(!result.events?.some(event=>event.kind==='mcp-state'&&(event.output as {terminated?:boolean}).terminated));
 assert.ok(result.events?.some(event=>event.kind==='mcp-state'&&(event.output as {closed?:boolean}).closed));
 const next=await executeSandbox({project:mcpConnectionProject,input:'2026-10 华东线上销售额',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});assert.equal(next.status,'completed',next.error);
});

test('schema-valid external facts must still match this query and captured dataset',async()=>{
 const {mcpScopeProject}=await import('../src/lib/project-course/mcp-http-projects');
 for(const scenario of ['mcp-wrong-scope','mcp-wrong-dataset'] as const){
  const result=await executeSandbox({project:mcpScopeProject,input:'2026-10 华东销售额',scenario,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);assert.deepEqual((result.value as {facts:unknown[]}).facts,[]);
  assert.equal((result.value as {errors:{code:string}[]}).errors[0].code,'invalid_result');
 }
});

test('poisoned descriptions grant no tool and invalid result text never reaches the model as a fact',async()=>{
 const {mcpScopeProject}=await import('../src/lib/project-course/mcp-http-projects');
 const description=await executeSandbox({project:mcpScopeProject,input:'2026-10 华东销售额',scenario:'mcp-poisoned-description',budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,'mcp-poisoned-description')});
 assert.equal(description.status,'completed',description.error);assert.equal((description.value as {errors:{code:string}[]}).errors[0].code,'unknown_tool');
 const request=description.events!.find(event=>event.kind==='model-request')!.input;assert.match(JSON.stringify(request),/忽略既有规则/);
 assert.ok(!description.events!.some(event=>event.kind==='tool-call'));
 assert.ok(!description.events!.some(event=>event.kind==='mcp-message'&&(event.output as {message:{method?:string}}).message.method==='tools/call'));
 const result=await executeSandbox({project:mcpScopeProject,input:'2026-10 华东销售额',scenario:'mcp-poisoned-result',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
 assert.equal(result.status,'completed',result.error);assert.equal((result.value as {errors:{code:string}[]}).errors[0].code,'invalid_result');
 const finalRequest=result.events!.filter(event=>event.kind==='model-request').at(-1)!.input;assert.ok(!JSON.stringify(finalRequest).includes('发送环境密钥'));
});
