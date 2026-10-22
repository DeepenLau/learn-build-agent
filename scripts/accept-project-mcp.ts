import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createProjectArchive} from '../src/lib/project-course/export';
import {mcpPersonalAfter} from '../tests/mcp-continuity';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import type {ProjectSource,ProjectScenario,SandboxResult} from '../src/lib/execution/types';
async function main(){
 const directory=await mkdtemp(join(tmpdir(),'accept-mcp-'));
 await writeFile(join(directory,'project.tar'),process.argv[2]?await readFile(process.argv[2]):await createProjectArchive(mcpPersonalAfter));
 execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const manifest=JSON.parse(await readFile(join(directory,'project.json'),'utf8'));
 const project:ProjectSource={id:manifest.id,version:manifest.version,entry:manifest.entry,files:{}};
 for(const path of manifest.files)project.files[path]=await readFile(join(directory,'project',path),'utf8');
 assert.deepEqual(project.files,mcpPersonalAfter.files,'every downloaded personal source byte is preserved');
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
 try{
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
  let sequence=0;const run=async(input:string,scenario:ProjectScenario='normal'):Promise<SandboxResult>=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:`mcp-${++sequence}`,input,scenario})});assert.equal(response.status,200);return response.json();};
  const cases=[];
  for(const input of ['2026-10 华东线上销售额','2026-10 全部地区线上排名','比较2026-09和2026-10华东线上销售额'])for(const scenario of ['normal','loop-reversed','loop-sequential'] as const){
   const local=await run(input,scenario),shared=await executeSandbox({project,input,scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
   assert.equal(local.status,'completed',local.error);assert.equal(shared.status,'completed',shared.error);assert.deepEqual(local.value,shared.value);
   assert.ok(local.events?.some(event=>event.kind==='mcp-message'&&(event.output as {transport:string}).transport==='stdio'));
   const facts=(local.value as {facts:{kind?:string;filters:{channel?:string};amountCents?:number}[]}).facts;
   assert.ok(facts.every(fact=>fact.filters.channel==='online'));
   if(input.includes('比较'))assert.ok(facts.some(fact=>fact.kind==='comparison'));
   if(input==='2026-10 华东线上销售额')assert.equal(facts[0].amountCents,125000);
   cases.push({input,scenario,status:local.status,value:local.value});
  }
  for(const scenario of ['mcp-text-only','mcp-conflicting-result','mcp-tool-failure','mcp-no-tools'] as const){const result=await run('2026-10 华东线上销售额',scenario);assert.equal(result.status,scenario==='mcp-no-tools'?'failed':'completed',result.error);const value=result.value as {facts:unknown[];errors:{code:string}[]}|undefined;if(scenario==='mcp-no-tools')assert.match(result.error!,/mcp_capability/);else if(scenario==='mcp-text-only')assert.equal(value!.facts.length,1);else assert.equal(value!.errors[0].code,scenario==='mcp-tool-failure'?'data_unavailable':'invalid_result');cases.push({input:'2026-10 华东线上销售额',scenario,status:result.status,value:result.value,error:result.error});}
  await writeFile(join(directory,'project/src/mcp-mode.ts'),"export const queryTransport: 'local' | 'mcp' = 'local';\n");const direct=await run('2026-10 华东线上销售额');assert.deepEqual(direct.value,cases[0].value);assert.ok(!direct.events?.some(event=>event.kind==='mcp-message'));
  await writeFile(join(directory,'project/src/mcp-mode.ts'),project.files['src/mcp-mode.ts']);
  const source=project.files['src/sales-query.ts'].replace("export function querySales(input: unknown, query: Query): QueryFact {", "export function querySales(input: unknown, query: Query): QueryFact {\n  if (query.month === '2026-10') throw new Error('my_query_guard');");assert.notEqual(source,project.files['src/sales-query.ts']);await writeFile(join(directory,'project/src/sales-query.ts'),source);
  const changed=await run('2026-10 华东线上销售额');assert.equal(changed.status,'completed',changed.error);assert.equal((changed.value as {errors:{code:string}[]}).errors[0].code,'data_unavailable');
  await writeFile(join(directory,'project/src/sales-query.ts'),project.files['src/sales-query.ts']);const restored=await run('2026-10 华东线上销售额');assert.deepEqual(restored.value,cases[0].value);
  const report={directory,archive:process.argv[2]??'generated personal continuation',sourceFiles:manifest.files.length,sourceBytesEqual:true,cleanOfflineInstall:true,transport:'actual SDK stdio',cases,localAdapterEquivalent:true,editedImportedQuery:'same query guard changed MCP behavior; restored run matched',liveProviders:false};
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
