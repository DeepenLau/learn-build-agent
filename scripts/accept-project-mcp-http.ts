import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createProjectArchive} from '../src/lib/project-course/export';
import {mcpHttpPersonalAfter} from '../tests/mcp-http-continuity';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import type {ProjectSource,ProjectScenario,SandboxResult} from '../src/lib/execution/types';
async function main(){
 const directory=await mkdtemp(join(tmpdir(),'accept-mcp-http-'));
 await writeFile(join(directory,'project.tar'),process.argv[2]?await readFile(process.argv[2]):await createProjectArchive(mcpHttpPersonalAfter));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const manifest=JSON.parse(await readFile(join(directory,'project.json'),'utf8'));
 const project:ProjectSource={id:manifest.id,version:manifest.version,entry:manifest.entry,files:{}};
 for(const path of manifest.files)project.files[path]=await readFile(join(directory,'project',path),'utf8');
 assert.deepEqual(project.files,mcpHttpPersonalAfter.files,'downloaded personal source must preserve every byte');
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
 try{
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
  let sequence=0;const run=async(input:string,scenario:ProjectScenario='normal'):Promise<SandboxResult>=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:`mcp-${++sequence}`,input,scenario})});assert.equal(response.status,200);return response.json();};
  const cases=[];
  for(const transport of ['http','stdio'] as const){
   const code=project.files['src/mcp-transport.ts'].replace("= 'http'",`= '${transport}'`);await writeFile(join(directory,'project/src/mcp-transport.ts'),code);
   const current={...project,files:{...project.files,'src/mcp-transport.ts':code}};
   for(const input of ['2026-10 华东线上销售额','2026-10 全部地区线上排名','比较2026-09和2026-10华东线上销售额'])for(const scenario of ['normal','loop-reversed','loop-sequential'] as const){
    const local=await run(input,scenario),shared=await executeSandbox({project:current,input,scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
    assert.equal(local.status,'completed',local.error);assert.equal(shared.status,'completed',shared.error);assert.deepEqual(local.value,shared.value);
    assert.ok(local.events?.some(event=>event.kind==='mcp-message'&&(event.output as {transport:string}).transport===transport));
    if(transport==='http')assert.ok(local.events?.some(event=>event.kind==='mcp-state'&&(event.output as {terminated?:boolean}).terminated===true));
    if(input==='2026-10 华东线上销售额')assert.equal((local.value as {facts:{amountCents:number}[]}).facts[0].amountCents,125000);
    cases.push({transport,input,scenario,status:local.status,value:local.value});
   }
   for(const [scenario,code] of [['mcp-protocol-error','mcp_protocol'],['mcp-tool-failure','data_unavailable'],['mcp-disconnect','mcp_connection'],['mcp-wrong-scope','invalid_result'],['mcp-wrong-dataset','invalid_result'],['mcp-poisoned-description','unknown_tool'],['mcp-poisoned-result','invalid_result'],['mcp-document-injection','mcp_permission'],['mcp-page-injection','unknown_tool']] as const){
    const result=await run('2026-10 华东线上销售额',scenario);assert.equal(result.status,'completed',`${transport}/${scenario}: ${result.error}`);const value=result.value as {facts:unknown[];errors:{code:string}[]};assert.deepEqual(value.facts,[]);assert.equal(value.errors[0].code,code);cases.push({transport,scenario,status:result.status,value});
   }
   const denied=await run('2026-11 华东线上销售额');assert.equal((denied.value as {errors:{code:string}[]}).errors[0].code,'mcp_permission');
  }
  await writeFile(join(directory,'project/src/mcp-transport.ts'),project.files['src/mcp-transport.ts']);
  const original=project.files['src/sales-query.ts'];const changed=original.replace('export function querySales(input: unknown, query: Query): QueryFact {',"export function querySales(input: unknown, query: Query): QueryFact {\n  if (query.month === '2026-10') throw new Error('my_http_query_guard');");assert.notEqual(changed,original);await writeFile(join(directory,'project/src/sales-query.ts'),changed);assert.equal((await run('2026-10 华东线上销售额')).value&&((await run('2026-10 华东线上销售额')).value as {errors:{code:string}[]}).errors[0].code,'data_unavailable');
  await writeFile(join(directory,'project/src/sales-query.ts'),original);assert.deepEqual((await run('2026-10 华东线上销售额')).value,cases[0].value);
  const report={directory,archive:process.argv[2]??'generated personal continuation',sourceFiles:manifest.files.length,sourceBytesEqual:true,cleanOfflineInstall:true,transports:['actual SDK Streamable HTTP','actual SDK stdio'],cases,permissionMonthChecks:2,editedImportedQuery:true,liveProviders:false};
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
