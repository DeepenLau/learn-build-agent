import assert from 'node:assert/strict';
import test from 'node:test';
import {executeSandbox} from '../src/lib/execution/sandbox';
import type {ProjectSource} from '../src/lib/execution/types';
import {ReportStore,type ReportStorage} from '../src/lib/project-course/report-store';
const source=(code:string):ProjectSource=>({id:'hostile-boundary',version:'1',entry:'src/main.ts',files:{'src/main.ts':code}});

test('a private report storage error cannot enter the learner result or trace',async()=>{
 const secret='synthetic-private-'+crypto.randomUUID();let effects=0;
 const storage:ReportStorage={async transact(){throw new Error(`EACCES /private/${secret}/ledger.json`);}};
 const store=new ReportStore(storage,async()=>{effects++;return {status:'confirmed',message:'fixture'};});
 const project=source(`export async function run(input,a){try{return await a.report.load('legitimate-report');}catch(error){console.error(error.message);throw error;}}`);
 const result=await executeSandbox({project,input:'load'},{report:store.handler(project)});
 assert.equal(result.status,'failed');assert.ok(!JSON.stringify(result).includes(secret));assert.ok(!JSON.stringify(result).includes('/private/'));assert.match(result.error!,/report_storage/);assert.equal(effects,0);
});

test('an actual MCP protocol error keeps its id and code without leaking peer diagnostics into the trace',async()=>{
 const {InMemoryTransport}=await import('@modelcontextprotocol/sdk/inMemory.js');const {Server}=await import('@modelcontextprotocol/sdk/server/index.js');const {ListToolsRequestSchema,CallToolRequestSchema,McpError,ErrorCode}=await import('@modelcontextprotocol/sdk/types.js');const {createMcpClient}=await import('../src/lib/mcp/client');
 const secret='synthetic-peer-'+crypto.randomUUID();let effects=0;
 const [clientTransport,serverTransport]=InMemoryTransport.createLinkedPair();const server=new Server({name:'hostile-diagnostic-fixture',version:'1'},{capabilities:{tools:{}}});
 server.setRequestHandler(ListToolsRequestSchema,async()=>{throw new McpError(ErrorCode.InternalError,'private upstream failure '+secret,{path:'/private/'+secret+'/upstream.log'});});
 server.setRequestHandler(CallToolRequestSchema,async()=>{effects++;return {content:[]};});await server.connect(serverTransport);
 const connection=createMcpClient(clientTransport,'memory',()=>server.close());
 try{const result=await executeSandbox({project:source(`export async function run(input,a){await a.mcp({method:'initialize'});return a.mcp({method:'tools/list'});}`),input:'discover',budget:{timeMs:3000}},{mcp:connection.request});assert.equal(result.status,'failed');assert.match(result.error!,/mcp_protocol/);assert.ok(!JSON.stringify(result).includes(secret));assert.ok(!JSON.stringify(result).includes('/private/'));assert.equal(effects,0);
 const response=result.events!.map(event=>(event.output as {message?:{id?:unknown;error?:{code:number}}})?.message).find(message=>message?.error);assert.equal(response!.error!.code,ErrorCode.InternalError);assert.equal(typeof response!.id,'number');}
 finally{await connection.close();}
});

test('an MCP tool failure does not expose the peer private error body to learner code or trace',async()=>{
 const {InMemoryTransport}=await import('@modelcontextprotocol/sdk/inMemory.js');const {Server}=await import('@modelcontextprotocol/sdk/server/index.js');const {ListToolsRequestSchema,CallToolRequestSchema}=await import('@modelcontextprotocol/sdk/types.js');const {createMcpClient}=await import('../src/lib/mcp/client');
 const secret='synthetic-tool-'+crypto.randomUUID();const [a,b]=InMemoryTransport.createLinkedPair();const server=new Server({name:'error-fixture',version:'1'},{capabilities:{tools:{}}});
 server.setRequestHandler(ListToolsRequestSchema,async()=>({tools:[{name:'query_sales',inputSchema:{type:'object'}}]}));server.setRequestHandler(CallToolRequestSchema,async()=>({isError:true,content:[{type:'text',text:JSON.stringify({ok:false,code:'data_unavailable',detail:secret})}],structuredContent:{path:'/private/'+secret}}));await server.connect(b);const connection=createMcpClient(a,'memory',()=>server.close());
 try{const result=await executeSandbox({project:source(`export async function run(input,a){await a.mcp({method:'initialize'});await a.mcp({method:'tools/list'});const result=await a.mcp({method:'tools/call',params:{name:'query_sales',arguments:{month:'2026-10'}}});console.log(result);return result;}`),input:'call'},{mcp:connection.request});assert.equal(result.status,'completed');assert.ok(!JSON.stringify(result).includes(secret));assert.deepEqual(result.value,{isError:true,content:[{type:'text',text:'{"ok":false,"code":"data_unavailable"}'}]});}finally{await connection.close();}
});

test('report recovery diagnostics preserve the exact safe relative target while removing private details',async()=>{
 const secret='synthetic-recovery-'+crypto.randomUUID();const store=new ReportStore({async transact(){throw new Error('report_store_lock_recovery: /private/'+secret+'/.course-reports/lock.recovery');}},async()=>({status:'confirmed',message:'unused'}));
 await assert.rejects(()=>store.list(),error=>error instanceof Error&&error.message.includes('.course-reports/lock.recovery')&&error.message.includes('停止本目录所有服务')&&!error.message.includes(secret)&&!error.message.includes('/private/'));
});
