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

test('concurrent MCP work is bounded before more isolated queries are started',async()=>{
 const service=mcpProbeProject.files['src/mcp-service.ts'].replace('execute:(args)=>querySales(data,querySchema.parse(args))','execute:()=>new Promise(()=>{})');
 const project={...mcpProbeProject,files:{...mcpProbeProject.files,'src/mcp-service.ts':service,'src/mcp-probe.ts':`export async function run(input,adapters){await adapters.mcp({method:'initialize'});await adapters.mcp({method:'tools/list'});const calls=Array.from({length:5},()=>adapters.mcp({method:'tools/call',params:{name:'query_sales',arguments:{month:'2026-10'}}}).catch(error=>error.message));return {last:await calls[4]};}`}};
 const result=await executeSandbox({project,input:'probe',budget:{timeMs:5000}});
 assert.equal(result.status,'completed',result.error);assert.match((result.value as {last:string}).last,/mcp_protocol/);
 const frames=result.events!.filter(event=>event.kind==='mcp-message').map(event=>(event.output as {message:{error?:{code:number}}}).message);assert.ok(frames.some(message=>message.error?.code===-32004));
 const next=await executeSandbox({project:mcpProbeProject,input:'probe',data:mcpProbeData,budget:{timeMs:5000}});assert.equal(next.status,'completed',next.error);
});

test('DELETE 405 is not reported as confirmed HTTP session termination',async()=>{
 const {createServer}=await import('node:http');const {Server}=await import('@modelcontextprotocol/sdk/server/index.js');
 const {StreamableHTTPServerTransport}=await import('@modelcontextprotocol/sdk/server/streamableHttp.js');
 const {createHttpMcpClient}=await import('../src/lib/mcp/http-client');
 const transport=new StreamableHTTPServerTransport({sessionIdGenerator:()=>crypto.randomUUID()});
 const sdk=new Server({name:'no-delete-fixture',version:'1'},{capabilities:{tools:{}}});await sdk.connect(transport);
 let deletes=0;const http=createServer(async(req,res)=>{if(req.method==='DELETE'){deletes++;res.writeHead(405).end();return;}await transport.handleRequest(req,res);});
 await new Promise<void>(resolve=>http.listen(0,'127.0.0.1',resolve));const address=http.address();assert.ok(address&&typeof address!=='string');
 const connection=createHttpMcpClient(`http://127.0.0.1:${address.port}/mcp`,'synthetic',async()=>{});const context={signal:new AbortController().signal,onMessage:()=>{},timeMs:1500};
 try{await connection.request({method:'initialize',transport:'http'},context);await assert.rejects(connection.request({method:'terminate'},context),/mcp_termination/);assert.equal(deletes,1);}
 finally{await connection.close();await sdk.close();http.closeAllConnections();await new Promise<void>(resolve=>http.close(()=>resolve()));}
});
