import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,appendFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {startStandaloneExecution} from '../src/lib/project-course/standalone/transport';
import {createProjectArchive} from '../src/lib/project-course/export';
import {queryCachePersonalAfter} from '../tests/query-cache-continuity';
import {queryCacheLessons} from '../src/lib/project-course/query-cache-lessons';
import {queryCacheCheckPlan} from '../src/lib/project-course/query-cache-checks';
import {queryReadMetrics} from '../src/lib/execution/query-activity';
import {runExerciseChecks} from '../src/lib/execution/check';
import type {ProjectSource,SandboxRequest,SandboxResult,ExecutionOptions} from '../src/lib/execution/types';
async function main(){
 const directory=await mkdtemp(join(tmpdir(),'accept-query-cache-'));
 await writeFile(join(directory,'project.tar'),process.argv[2]?await readFile(process.argv[2]):await createProjectArchive(queryCachePersonalAfter));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const manifest=JSON.parse(await readFile(join(directory,'project.json'),'utf8'));const project:ProjectSource={id:manifest.id,version:manifest.version,entry:manifest.entry,files:{}};
 for(const file of manifest.files)project.files[file]=await readFile(join(directory,'project',file),'utf8');assert.deepEqual(project.files,queryCachePersonalAfter.files,'all actual downloaded source bytes match the incremental personal project');
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const probe=join(directory,'worker-pids.txt');await appendFile(probe,'');for(const name of ['worker.mjs','mcp-server.mjs','mcp-http-server.mjs','mcp-query-worker.mjs']){const worker=join(directory,name);await writeFile(worker,`import {appendFileSync as recordWorker} from 'node:fs';recordWorker(${JSON.stringify(probe)},String(process.pid)+'\\n');\n`+await readFile(worker,'utf8'));}
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
 try{
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
  const execute=async(request:SandboxRequest,options:ExecutionOptions={}):Promise<SandboxResult>=>{
   const originalFetch=globalThis.fetch;
   globalThis.fetch=(input,init)=>{
    const target=new URL(String(input),url);
    if(target.pathname==='/api/run'&&Object.hasOwn(request,'data'))init={...init,body:JSON.stringify({...JSON.parse(String(init?.body)),data:request.data})};
    return originalFetch(target,init);
   };
   const execution=startStandaloneExecution(request.input,request.scenario??'normal',{onEvent:options.onEvent});
   const stop=()=>execution.stop();options.signal?.addEventListener('abort',stop,{once:true});if(options.signal?.aborted)stop();
   try{return await execution.result;}finally{options.signal?.removeEventListener('abort',stop);globalThis.fetch=originalFetch;}
  };
  const lesson=queryCacheLessons.at(-1)!;const report=await runExerciseChecks(queryCacheCheckPlan(lesson),{project,revision:1,lessonId:lesson.id,lessonVersion:lesson.version,stage:lesson.stage},{execute});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>row.state!=='passed')));
  const normal=await execute({project,input:'2026-10 华东线上销售额'});assert.equal(normal.status,'completed',normal.error);assert.equal((normal.value as {facts:{amountCents:number;dataset:string}[]}).facts[0].amountCents,125000);
  const query=join(directory,'project/src/sales-query.ts'),original=await readFile(query,'utf8');const edited=original.replace('export function querySales(input: unknown, query: Query): QueryFact {',"export function querySales(input: unknown, query: Query): QueryFact {\n  if (query.month === '2026-10') throw new Error('my_cache_query_guard');");assert.notEqual(original,edited);await writeFile(query,edited);
  const changed=await execute({project,input:'2026-10 华东线上销售额'});assert.equal((changed.value as {errors:{code:string}[]}).errors[0].code,'data_unavailable');await writeFile(query,original);const restored=await execute({project,input:'2026-10 华东线上销售额'});assert.deepEqual(restored.value,normal.value);
  const pids=String(await readFile(probe,'utf8')).trim().split('\n').map(Number);const alive=(pid:number)=>{try{process.kill(pid,0);return true;}catch{return false;}};const deadline=Date.now()+1500;while(pids.some(alive)&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));assert.ok(pids.length>=report.rows.length*2&&pids.every(pid=>!alive(pid)));
  const result={directory,archive:process.argv[2]??'generated personal continuation',sourceFiles:manifest.files.length,sourceBytesEqual:true,cleanOfflineInstall:true,checks:report.rows.map(row=>({id:row.id,state:row.state,status:row.resultStatus,evidence:row.evidence,metrics:queryReadMetrics(row.events),...(['repeat','ttl','cancel-queued','stop-task'].includes(row.id)?{events:row.events}:{})})),normal:normal.value,editedImportedQuery:true,restored:true,ownedProcessPids:pids,allOwnedProcessesExited:true,slowReads:'explicit delay before the actual selected MCP TypeScript reader; timers execute' ,liveProviders:false};
  if(process.argv[3])await writeFile(process.argv[3],JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
