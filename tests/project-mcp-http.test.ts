import assert from 'node:assert/strict';
import test from 'node:test';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {ProjectSource} from '../src/lib/execution/types';
import {createProjectArchive} from '../src/lib/project-course/export';
import {mcpProbeProject,mcpProbeData} from './mcp-fixtures';

const httpBase:ProjectSource=mcpProbeProject;
export const httpProbeProject:ProjectSource={...httpBase,files:{...httpBase.files,[httpBase.entry]:httpBase.files[httpBase.entry].replace("{method:'initialize'}","{method:'initialize',transport:'http'}").replace("const closed=await", "const terminated=await adapters.mcp({method:'terminate'}); const closed=await").replace('result,closed','result,terminated,closed')}};

test('the exported current query uses real Streamable HTTP and explicitly terminates its session',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'mcp-http-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(httpProbeProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'ignore'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
 try {
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
  const result=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'http-query',input:'probe',data:mcpProbeData})}).then(value=>value.json());
  assert.equal(result.status,'completed',result.error);
  assert.equal(result.value.initialized.transport,'http');assert.equal(result.value.result.structuredContent.amountCents,7100);
  assert.equal(result.value.terminated.terminated,true);assert.equal(result.value.closed.closed,true);
  assert.ok(result.events.some((event:{kind:string;output?:{transport?:string}})=>event.kind==='mcp-message'&&event.output?.transport==='http'));
  const disconnected=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'http-disconnect',input:'probe',data:mcpProbeData,scenario:'mcp-disconnect'})}).then(value=>value.json());
  assert.equal(disconnected.status,'failed');assert.match(disconnected.error,/mcp_connection/);assert.ok(disconnected.elapsedMs<3000,'connection loss must not wait for the request deadline');
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
});

test('HTTP sessions are isolated and SDK close alone is distinct from DELETE termination',async()=>{
 const {fork}=await import('node:child_process');
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js');
 const {StreamableHTTPClientTransport}=await import('@modelcontextprotocol/sdk/client/streamableHttp.js');
 const directory=await mkdtemp(join(tmpdir(),'mcp-http-sessions-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(httpProbeProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'ignore'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const snapshot=join(directory,'snapshot.json');await writeFile(snapshot,JSON.stringify({project:httpProbeProject,hasData:true,data:mcpProbeData}));
 const child=fork(join(directory,'mcp-http-server.mjs'),[snapshot],{cwd:directory,env:{} as NodeJS.ProcessEnv,stdio:['ignore','ignore','pipe','ipc'],execArgv:[]});
 const exited=new Promise(resolve=>child.once('exit',resolve));
 const clients:InstanceType<typeof Client>[]=[];
 try{
  const ready=await new Promise<{url:string;credential:string}>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('HTTP child startup timeout')),5000);child.once('message',message=>{clearTimeout(timer);resolve(message as {url:string;credential:string});});child.once('error',reject);});
  const headers={authorization:`Bearer ${ready.credential}`};
  const a=new StreamableHTTPClientTransport(new URL(ready.url),{requestInit:{headers},reconnectionOptions:{initialReconnectionDelay:1000,maxReconnectionDelay:1000,reconnectionDelayGrowFactor:1,maxRetries:0}});
  const b=new StreamableHTTPClientTransport(new URL(ready.url),{requestInit:{headers},reconnectionOptions:{initialReconnectionDelay:1000,maxReconnectionDelay:1000,reconnectionDelayGrowFactor:1,maxRetries:0}});
  for(const [index,transport] of [a,b].entries()){const client=new Client({name:'session-'+index,version:'1'},{capabilities:{},enforceStrictCapabilities:true});clients.push(client);await client.connect(transport,{timeout:3000});await client.listTools();}
  assert.ok(a.sessionId&&b.sessionId&&a.sessionId!==b.sessionId);
  const aId=a.sessionId!,bId=b.sessionId!,version=a.protocolVersion!;
  assert.equal((await fetch(ready.url,{headers:{accept:'text/event-stream','mcp-session-id':aId}})).status,401);
  assert.equal((await fetch(ready.url,{method:'POST',headers:{...headers,'content-type':'application/json',accept:'application/json, text/event-stream'},body:JSON.stringify({jsonrpc:'2.0',id:90,method:'tools/list'})})).status,400);
  assert.equal((await fetch(ready.url,{headers:{...headers,accept:'text/event-stream','mcp-session-id':'00000000-0000-0000-0000-000000000000','mcp-protocol-version':version}})).status,404);
  await a.terminateSession();assert.equal(a.sessionId,undefined);
  assert.equal((await fetch(ready.url,{headers:{...headers,accept:'text/event-stream','mcp-session-id':aId,'mcp-protocol-version':version}})).status,404);
  const fact=await clients[1].callTool({name:'query_sales',arguments:{month:'2026-10',region:'华东'}});assert.equal((fact.structuredContent as {amountCents:number}).amountCents,7100);
  await clients[1].close();
  const controller=new AbortController();
  const stillThere=await fetch(ready.url,{headers:{...headers,accept:'text/event-stream','mcp-session-id':bId,'mcp-protocol-version':version},signal:controller.signal});assert.equal(stillThere.status,200);controller.abort();
  assert.equal((await fetch(ready.url,{method:'DELETE',headers:{...headers,'mcp-session-id':bId,'mcp-protocol-version':version}})).status,200);
  await Promise.all(clients.map(client=>client.close()));
  child.send({type:'close'});await exited;
  await assert.rejects(fetch(ready.url));
 }finally{await Promise.all(clients.map(client=>client.close()));if(child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await exited;}}
});
