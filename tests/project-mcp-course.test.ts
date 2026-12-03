import assert from 'node:assert/strict';
import test from 'node:test';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {mcpQueryProject,mcpValidatedProject} from '../src/lib/project-course/mcp-projects';
import {mcpProbeData} from './mcp-fixtures';

test('the same question loop uses discovered MCP descriptions and returns the local query fact',async()=>{
  const remote=await executeSandbox({project:mcpQueryProject,input:'2026-10 华东销售额',data:mcpProbeData,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(remote.status,'completed',remote.error);
  assert.equal((remote.value as {facts:{amountCents:number}[]}).facts[0].amountCents,7100);
  const model=remote.events?.find(event=>event.kind==='model-request')?.input as {tools:{name:string;description:string}[]};
  const discovered=remote.events?.find(event=>event.kind==='mcp-state'&&(event.input as {method?:string})?.method==='tools/list')?.output as {tools:{name:string;description:string}[]};
  assert.equal(model.tools.find(tool=>tool.name==='query_sales')!.description,discovered.tools[0].description);
  const local={...mcpValidatedProject,files:{...mcpValidatedProject.files,'src/mcp-mode.ts':"export const queryTransport: 'local' | 'mcp' = 'local';\n"}};
  const result=await executeSandbox({project:local,input:'2026-10 华东销售额',data:mcpProbeData,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);assert.deepEqual(result.value,remote.value);
  assert.ok(!result.events?.some(event=>event.kind==='mcp-message'));
});

test('invalid MCP facts retain invalid_result instead of being presented as unavailable data',async()=>{
  const {Server}=await import('@modelcontextprotocol/sdk/server/index.js');
  const {InMemoryTransport}=await import('@modelcontextprotocol/sdk/inMemory.js');
  const {ListToolsRequestSchema,CallToolRequestSchema}=await import('@modelcontextprotocol/sdk/types.js');
  const {createMcpClient}=await import('../src/lib/mcp/client');
  for(const mode of ['text','mismatch','bad-json','is-error']) {
    const server=new Server({name:'fixture',version:'1'},{capabilities:{tools:{}}});
    server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:[{name:'query_sales',description:'从真实 SDK 发现的描述',inputSchema:{type:'object',properties:{month:{type:'string'},region:{type:'string'}},required:['month']}}]}));
    const fact={status:'found',amountCents:7100,rowIds:['mcp-row'],filters:{month:'2026-10',region:'华东'},dataset:'mcp-test-v1',unit:'分'};
    server.setRequestHandler(CallToolRequestSchema,async()=> mode==='is-error'?{isError:true,content:[{type:'text',text:'{"ok":false,"code":"data_unavailable"}'}]}:{content:[{type:'text',text:mode==='bad-json'?'{':JSON.stringify(mode==='mismatch'?{...fact,amountCents:999}:fact)}],...(mode==='text'?{}:{structuredContent:fact})});
    const [local,remote]=InMemoryTransport.createLinkedPair();await server.connect(remote);
    const connection=createMcpClient(local,'memory',()=>server.close());
    try {
      const result=await executeSandbox({project:mcpValidatedProject,input:'2026-10 华东销售额',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel,mcp:connection.request});
      assert.equal(result.status,'completed',result.error);
      const value=result.value as {facts:unknown[];errors:{code:string}[]};
      if(mode==='text')assert.deepEqual(value.facts,[fact]);
      else {assert.deepEqual(value.facts,[]);assert.equal(value.errors[0].code,mode==='is-error'?'data_unavailable':'invalid_result');}
    } finally {await connection.close();}
  }
});

test('all five MCP references pass unified checks and the challenge exposes dropped filters',async()=>{
  const {mcpLessons}=await import('../src/lib/project-course/mcp-lessons');
  const {runProjectChecks}=await import('../src/lib/project-course/guide-checks');
  const {collectLessonCodeAnchors,isConversationalLesson,referenceCode,resolveCodeAnchor}=await import('../src/lib/project-course/guide');
  for(const lesson of mcpLessons){
    if(isConversationalLesson(lesson))for(const anchor of collectLessonCodeAnchors(lesson.conversation))assert.equal(resolveCodeAnchor(lesson,anchor).ok,true);
    else for(const block of lesson.blocks)if(block.kind==='code')assert.ok(referenceCode(lesson,block));
    const report=await runProjectChecks(lesson,{project:lesson.reference,revision:0});
    assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));
  }
  const challenge=mcpLessons.at(-1)!;
  const failed=await runProjectChecks(challenge,{project:challenge.starter,revision:0});
  assert.equal(failed.status,'failed');assert.equal(failed.rows.find(row=>row.id==='source')?.passed,false);
});

test('a customized preceding project keeps its own query, input guard, prompt and comparison facts across MCP wiring',async()=>{
  const {mcpPersonalBefore,mcpPersonalSupplied,mcpPersonalAfter}=await import('./mcp-continuity');
  assert.equal(mcpPersonalSupplied.files['src/main.ts'],mcpPersonalBefore.files['src/main.ts']);
  for(const path of ['src/prompt.ts','src/sales-data.ts','src/sales-query.ts','src/sales-query-contract.ts'])assert.equal(mcpPersonalAfter.files[path],mcpPersonalBefore.files[path]);
  for(const input of ['2026-10 华东线上销售额','2026-10 全部地区线上排名','比较2026-09和2026-10华东线上销售额']){
    const before=await executeSandbox({project:mcpPersonalBefore,input,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
    const after=await executeSandbox({project:mcpPersonalAfter,input,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
    assert.equal(before.status,'completed',before.error);assert.equal(after.status,'completed',after.error);assert.deepEqual(after.value,before.value);
    const sent=after.events?.find(event=>event.kind==='model-request')?.input as {tools:{name:string;description:string}[]};
    assert.match(sent.tools.find(tool=>tool.name==='query_sales')!.description,/我的 MCP 查询说明/);
  }
  const invalid=await executeSandbox({project:mcpPersonalAfter,input:' ',budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.match(invalid.error!,/my_input_required/);assert.ok(!invalid.events?.some(event=>event.kind==='mcp-message'));
});
