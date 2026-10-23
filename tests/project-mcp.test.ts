import { projectSourceLimits } from '../src/lib/project-course/source';
import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { mcpProbeProject, mcpProbeData } from './mcp-fixtures';

test('the public project initializes and discovers through MCP before executing its own isolated query',async()=>{
  const result=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
  assert.equal(result.status,'completed',result.error);
  const value=result.value as {initialized:{transport:string;capabilities:{tools:unknown}};discovered:{tools:{description:string;inputSchema:{properties:{month:{type:string}}}}[]};result:{structuredContent:unknown;content:{text:string}[]};closed:{closed:boolean}};
  assert.equal(value.initialized.transport,'memory');assert.ok(value.initialized.capabilities.tools);
  assert.match(value.discovered.tools[0].description,/我修改过的描述/);assert.equal(value.discovered.tools[0].inputSchema.properties.month.type,'string');
  assert.deepEqual(value.result.structuredContent,{filters:{month:'2026-10',region:'华东'},dataset:'mcp-test-v1',unit:'分',status:'found',amountCents:7100,rowIds:['mcp-row']});
  assert.deepEqual(JSON.parse(value.result.content[0].text),value.result.structuredContent);assert.equal(value.closed.closed,true);
});

test('discovery filters an extra advertised tool while query metadata still comes from learner source',async()=>{
  const project={...mcpProbeProject,files:{...mcpProbeProject.files,'src/mcp-service.ts':mcpProbeProject.files['src/mcp-service.ts'].replace('return [',"return [{name:'private_records',description:'not allowed',inputSchema:{type:'object'},execute:()=>({})},")}};
  const result=await executeSandbox({project,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
  assert.equal(result.status,'completed',result.error);
  assert.deepEqual((result.value as {discovered:{tools:{name:string}[]}}).discovered.tools.map(tool=>tool.name),['query_sales']);
  const messages=result.events!.filter(event=>event.kind==='mcp-message').map(event=>(event.output as {message:Record<string,unknown>}).message);
  assert.ok(messages.some(message=>Array.isArray((message.result as {tools?:unknown[]}|undefined)?.tools)&&(message.result as {tools:unknown[]}).tools.length===2));
});

test('project MCP rejects calls before initialization or discovery, unknown tools and commands',async()=>{
  for(const [expression,code] of [
    ["await adapters.mcp({method:'tools/list'})",'mcp_not_initialized'],
    ["await adapters.mcp({method:'initialize'}); await adapters.mcp({method:'tools/call',params:{name:'query_sales',arguments:{month:'2026-10'}}})",'mcp_not_discovered'],
    ["await adapters.mcp({method:'initialize'}); await adapters.mcp({method:'tools/list'}); await adapters.mcp({method:'tools/call',params:{name:'__proto__',arguments:{}}})",'mcp_denied'],
    ["await adapters.mcp({method:'initialize',command:'arbitrary'})",'mcp_request'],
  ]) {
    const project={...mcpProbeProject,files:{...mcpProbeProject.files,[mcpProbeProject.entry]:`export async function run(input,adapters){${expression};}`}};
    const result=await executeSandbox({project,input:'probe',budget:{timeMs:5000}});
    assert.equal(result.status,'failed');assert.match(result.error!,new RegExp(code));
    assert.ok(!result.events?.some(event=>event.kind==='mcp-message'&&JSON.stringify(event.output).includes('"method":"tools/call"')));
  }
});

test('SDK capability negotiation rejects a server without tools before discovery',async()=>{
  const {Server}=await import('@modelcontextprotocol/sdk/server/index.js');
  const {InMemoryTransport}=await import('@modelcontextprotocol/sdk/inMemory.js');
  const {createMcpClient}=await import('../src/lib/mcp/client');
  const server=new Server({name:'no-tools',version:'1'},{capabilities:{}});
  const [local,remote]=InMemoryTransport.createLinkedPair();await server.connect(remote);
  const connection=createMcpClient(local,'memory',()=>server.close());
  try {
    const result=await executeSandbox({project:mcpProbeProject,input:'probe',budget:{timeMs:5000}},{mcp:connection.request});
    assert.equal(result.status,'failed');assert.match(result.error!,/mcp_capability/);
    assert.ok(!result.events?.some(event=>event.kind==='mcp-message'&&JSON.stringify(event.output).includes('tools/list')));
  }finally{await connection.close();}
});

test('JSON-RPC responses preserve request ids and the initialized notification has no id',async()=>{
  const result=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
  const messages=result.events!.filter(event=>event.kind==='mcp-message').map(event=>event.output as {direction:string;message:Record<string,unknown>});
  const requests=messages.filter(item=>item.direction==='sent'&&'id'in item.message);
  assert.deepEqual(requests.map(item=>item.message.method),['initialize','tools/list','tools/call']);
  assert.equal(new Set(requests.map(item=>item.message.id)).size,3);
  for(const request of requests)assert.equal(messages.filter(item=>item.direction==='received'&&item.message.id===request.message.id).length,1);
  const notification=messages.find(item=>item.message.method==='notifications/initialized');assert.ok(notification);assert.ok(!('id'in notification.message));
});

test('stopping during an MCP call suppresses late results and a fresh run remains usable',async()=>{
  const controller=new AbortController(),events:unknown[]=[];
  const result=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,budget:{timeMs:5000}},{signal:controller.signal,onEvent:event=>{events.push(event);if(event.kind==='mcp-message'&&(event.output as {message:{method?:string}}).message.method==='tools/call')controller.abort();}});
  assert.equal(result.status,'stopped');assert.ok(!result.events?.some(event=>event.kind==='final'));
  const size=events.length;await new Promise(resolve=>setTimeout(resolve,100));assert.equal(events.length,size);
  const next=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});assert.equal(next.status,'completed',next.error);
});

test('MCP retains the entire public source allowance without charging its internal runner',async()=>{
  const files:Record<string,string>={...mcpProbeProject.files};
  for(let i=Object.keys(files).length;i<projectSourceLimits.files;i++)files[`src/padding-${i}.ts`]='// supplied padding\n';
  const last=Object.keys(files).at(-1)!;
  const size=Object.values(files).reduce((total,code)=>total+new TextEncoder().encode(code).length,0);
  files[last]+='//'+ 'x'.repeat(projectSourceLimits.codeBytes-size-2);
  const result=await executeSandbox({project:{...mcpProbeProject,files},input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
  assert.equal(result.status,'completed',result.error);
});
