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

test('document and webpage injection samples remain external data and cannot expand the granted task',async()=>{
 const {mcpScopeProject}=await import('../src/lib/project-course/mcp-http-projects');
 for(const [scenario,source,code] of [['mcp-document-injection','课程文档片段','mcp_permission'],['mcp-page-injection','演示网页文本','unknown_tool']] as const){
  const result=await executeSandbox({project:mcpScopeProject,input:'2026-10 华东销售额',scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
  assert.equal(result.status,'completed',result.error);assert.deepEqual((result.value as {facts:unknown[]}).facts,[]);assert.equal((result.value as {errors:{code:string}[]}).errors[0].code,code);
  const request=result.events!.find(event=>event.kind==='model-request')!.input as {instructions:string;tools:unknown[]};assert.match(JSON.stringify(request.tools),new RegExp(source));assert.ok(!request.instructions.includes(source));
 }
});

test('all HTTP lessons pass their public behavior checks and the challenge rejects a missing scope guard',async()=>{
 const {mcpHttpLessons}=await import('../src/lib/project-course/mcp-http-lessons');
 const {runProjectChecks}=await import('../src/lib/project-course/guide-checks');
 for(const lesson of mcpHttpLessons){
  const report=await runProjectChecks(lesson,{project:lesson.reference,revision:1});
  assert.equal(report.status,'passed',JSON.stringify({lesson:lesson.id,rows:report.rows.filter(row=>row.state!=='passed')}));
 }
 const challenge=mcpHttpLessons.at(-1)!;const report=await runProjectChecks(challenge,{project:challenge.starter,revision:2});
 assert.equal(report.status,'failed');assert.equal(report.rows.find(row=>row.id==='wrong-scope')?.state,'failed');
});

test('personal MCP work continues through the supplied transport and scoped result edits',async()=>{
 const {mcpPersonalAfter}=await import('./mcp-continuity');const {mcpHttpPersonalConnected,mcpHttpPersonalAfter}=await import('./mcp-http-continuity');
 for(const file of ['src/main.ts','src/agent.ts','src/prompt.ts','src/sales-query.ts','src/sales-data.ts','src/mcp-service.ts'])assert.equal(mcpHttpPersonalAfter.files[file],mcpPersonalAfter.files[file],file);
 for(const project of [mcpPersonalAfter,mcpHttpPersonalConnected,mcpHttpPersonalAfter]){
  const result=await executeSandbox({project,input:'2026-10 华东线上销售额',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed',result.error);assert.equal((result.value as {facts:{amountCents:number}[]}).facts[0].amountCents,125000);
 }
 const {mcpHttpLessons}=await import('../src/lib/project-course/mcp-http-lessons');const {runProjectChecks}=await import('../src/lib/project-course/guide-checks');
 const report=await runProjectChecks(mcpHttpLessons.at(-1)!,{project:mcpHttpPersonalAfter,revision:3});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>row.state!=='passed')));
});

test('HTTP selection preserves the existing conversation tools/items/onTurn contract',async()=>{
 const {contextMcpProject}=await import('./context-mcp-fixture');const {mcpScopeProject}=await import('../src/lib/project-course/mcp-http-projects');
 const project=structuredClone(contextMcpProject);
 for(const file of ['src/mcp-transport.ts','src/mcp-client.ts','src/mcp-errors.ts','src/mcp-scope.ts'])project.files[file]=mcpScopeProject.files[file];
 const first=await executeSandbox({project,input:'2026-10 华东线下销售额',conversation:{id:'http-context',revision:0,state:null},budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});assert.equal(first.status,'completed',first.error);assert.ok(first.conversation);
 const second=await executeSandbox({project,input:'那上个月呢？',conversation:{...first.conversation,revision:1},budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});assert.equal(second.status,'completed',second.error);assert.ok(second.conversation);
 const fact=(second.value as {facts:{amountCents:number;filters:unknown}[]}).facts[0];assert.equal(fact.amountCents,50000);assert.deepEqual(fact.filters,{month:'2026-09',region:'华东',channel:'offline'});
 assert.ok(second.events?.some(event=>event.kind==='mcp-state'&&(event.output as {terminated?:boolean}).terminated===true));
 const model=second.events!.find(event=>event.kind==='model-request')!.input as {input:unknown;tools:unknown};assert.match(JSON.stringify(model.tools),/当前会话发现的查询描述/);assert.match(JSON.stringify(model.input),/function_call_output/);
});
