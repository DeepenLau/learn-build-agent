import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {mcpProbeProject,mcpProbeData} from './mcp-fixtures';

test('schema-valid queries outside the course month grant never return a fact',async()=>{
 const project={...mcpProbeProject,files:{...mcpProbeProject.files,'src/mcp-probe.ts':mcpProbeProject.files['src/mcp-probe.ts'].replace("month:'2026-10'","month:'2026-11'")}};
 const result=await executeSandbox({project,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});
 assert.equal(result.status,'failed');assert.match(result.error!,/mcp_permission/);
 const response=result.events?.find(event=>event.kind==='mcp-message'&&(event.output as {message:{error?:{code:number}}}).message.error)?.output as {message:{error:{code:number}}};
 assert.equal(response.message.error.code,-32003);assert.ok(!result.events?.some(event=>event.kind==='final'));
});

test('a JSON-RPC error is distinct from a successful protocol response with tool isError',async()=>{
 const protocol=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,scenario:'mcp-protocol-error',budget:{timeMs:5000}});
 assert.equal(protocol.status,'failed');assert.match(protocol.error!,/mcp_protocol/);
 const response=protocol.events?.find(event=>event.kind==='mcp-message'&&(event.output as {message:{error?:unknown}}).message.error)?.output as {message:{error:{code:number}}};assert.equal(response.message.error.code,-32602);
 const tool=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,scenario:'mcp-tool-failure',budget:{timeMs:5000}});
 assert.equal(tool.status,'completed',tool.error);assert.equal((tool.value as {result:{isError:boolean}}).result.isError,true);
});

test('a real HTTP redirect cannot forward the private transport grant to another endpoint',async()=>{
 const {createServer}=await import('node:http');const {createHttpMcpClient}=await import('../src/lib/mcp/http-client');
 let targetRequests=0;
 const target=createServer((_request,response)=>{targetRequests++;response.writeHead(200).end('{}');});
 await new Promise<void>(resolve=>target.listen(0,'127.0.0.1',resolve));const targetAddress=target.address();assert.ok(targetAddress&&typeof targetAddress!=='string');
 const redirect=createServer((_request,response)=>response.writeHead(307,{location:`http://127.0.0.1:${targetAddress.port}/mcp`}).end());
 await new Promise<void>(resolve=>redirect.listen(0,'127.0.0.1',resolve));const redirectAddress=redirect.address();assert.ok(redirectAddress&&typeof redirectAddress!=='string');
 const connection=createHttpMcpClient(`http://127.0.0.1:${redirectAddress.port}/mcp`,'synthetic-transport-grant',async()=>{});
 try {await assert.rejects(connection.request({method:'initialize',transport:'http'},{signal:new AbortController().signal,onMessage:()=>{},timeMs:1500}),/mcp_target/);assert.equal(targetRequests,0);}
 finally{await connection.close();await Promise.all([redirect,target].map(server=>new Promise<void>(resolve=>server.close(()=>resolve()))));}
});
