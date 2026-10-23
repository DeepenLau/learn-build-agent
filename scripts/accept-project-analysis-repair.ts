import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { repairPersonalAfter as analysisRepairProject } from '../tests/repair-continuity';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario, SandboxResult, TraceEvent } from '../src/lib/execution/types';
import type { AnalysisResult } from '../src/lib/analysis/types';
async function main(){
 const directory=await mkdtemp(join(tmpdir(),'course-analysis-repair-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(analysisRepairProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 for(const [file,source] of Object.entries(analysisRepairProject.files))assert.equal(await readFile(join(directory,'project',file),'utf8'),source);
 const install=spawn('pnpm',['install','--offline','--ignore-scripts'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 let server:ReturnType<typeof spawn>;
 const start=async()=>{server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0',PATH:process.env.PATH,ANALYSIS_TEST_SECRET:'synthetic-local-analysis-secret'},stdio:['ignore','pipe','pipe']});server.stderr!.on('data',chunk=>process.stderr.write(chunk));return await new Promise<string>((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout!.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timeout);resolve(match[0]);}});server.once('exit',code=>{clearTimeout(timeout);reject(new Error('exit '+code));});});};
 const stop=async()=>{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}};
 let url=await start(),runs=0;const results:unknown[]=[];
 const input='分析2026-10华东线上销售额并修复错误',data=salesQueryCheckData;
 const run=async(scenario:ProjectScenario='normal')=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'analysis-'+(++runs),input,data,scenario})});assert.equal(response.status,200);return await response.json() as SandboxResult;};
 const artifacts=(result:SandboxResult)=>result.events?.filter(event=>event.kind==='analysis-result').map(event=>(event.output as AnalysisResult).artifact).filter(file=>!!file)??[];
 const artifact=(result:SandboxResult)=>artifacts(result).at(-1);
 try{
  for(const scenario of ['normal','repair-compile','repair-runtime','repair-current-only','repair-repeat-error','repair-stale','repair-outside','repair-budget','repair-data','repair-permission','repair-command','repair-unchanged','repair-ambiguous','repair-unrelated','repair-claim','repair-capability','repair-resource'] as const){
   const local=await run(scenario);const shared=await executeSandbox({project:analysisRepairProject,input,data,scenario,budget:{timeMs:5000,outputChars:16000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
   assert.equal(local.status,shared.status,scenario+': '+local.error);assert.deepEqual(local.value,shared.value,scenario);assert.equal(JSON.stringify(local).includes('synthetic-local-analysis-secret'),false);
   const files=artifacts(local),sharedFiles=artifacts(shared);assert.deepEqual(files.map(file=>file.content),sharedFiles.map(file=>file.content));
   const file=artifact(local);
   for(const [index,generated] of files.entries()){assert.equal(createHash('sha256').update(generated.content).digest('hex'),generated.sha256);await writeFile(join(directory,scenario+'-'+index+'.json'),generated.content);assert.deepEqual(JSON.parse(await readFile(join(directory,scenario+'-'+index+'.json'),'utf8')),JSON.parse(generated.content));}
   if(file){assert.equal(createHash('sha256').update(file.content).digest('hex'),file.sha256);await writeFile(join(directory,scenario+'.json'),file.content);assert.deepEqual(JSON.parse(await readFile(join(directory,scenario+'.json'),'utf8')),JSON.parse(file.content));}
   results.push({scenario,status:local.status,failure:(local.events?.find(event=>event.kind==='analysis-result')?.output as AnalysisResult)?.failure,artifact:file?{sha256:file.sha256,bytes:Buffer.byteLength(file.content)}:null});
  }
  const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json',accept:'application/x-ndjson'},body:JSON.stringify({runId:'stop-analysis',input,data,scenario:'repair-resource'})});
  const reader=response.body!.getReader();let buffer='',stopped:SandboxResult|undefined;const events:TraceEvent[]=[];let observedPid:number|undefined;let started=0;
  while(true){const chunk=await reader.read();if(chunk.done)break;buffer+=new TextDecoder().decode(chunk.value);let newline;while((newline=buffer.indexOf('\n'))>=0){const message=JSON.parse(buffer.slice(0,newline));buffer=buffer.slice(newline+1);if(message.type==='event'){events.push(message.event);if(message.event.kind==='analysis-start' && ++started===2){const line=execFileSync('ps',['-axo','pid=,ppid=,command='],{encoding:'utf8'}).split('\n').find(line=>{const parts=line.trim().split(/\s+/);return Number(parts[1])===server.pid && line.includes('worker.mjs');});assert.ok(line);observedPid=Number(line.trim().split(/\s+/)[0]);const stoppedResponse=await fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'stop-analysis'})});assert.equal(stoppedResponse.status,200);}}if(message.type==='result')stopped=message.result;}}
  assert.equal(stopped?.status,'stopped');assert.equal(events.filter(e=>e.kind==='analysis-result').length,1);assert.equal(events.some(e=>e.kind==='final'),false);assert.ok(observedPid);
  for(let attempt=0;attempt<20;attempt++){try{process.kill(observedPid,0);}catch{break;}await new Promise(resolve=>setTimeout(resolve,25));}
  assert.throws(()=>process.kill(observedPid!,0));assert.equal((await run()).status,'completed');
  await stop();url=await start();const restarted=await run();assert.equal(restarted.status,'completed');assert.equal(artifact(restarted)?.sha256,createHash('sha256').update(await readFile(join(directory,'normal.json'))).digest('hex'));
  for(const [file,source] of Object.entries(analysisRepairProject.files))assert.equal(await readFile(join(directory,'project',file),'utf8'),source);
  console.log(JSON.stringify({directory,sourceKind:'personal-cumulative',sourceVersion:analysisRepairProject.version,sourceUnchangedAfterRepairs:true,exactSourceFiles:Object.keys(analysisRepairProject.files).length,cases:results,stop:{childPid:observedPid,childExited:true,noLateArtifact:true,nextRun:'completed'},newProcess:'completed',liveProviders:false},null,2));
 }finally{await stop();}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
