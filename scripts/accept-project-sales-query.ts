import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { salesComparisonProject } from '../src/lib/project-course/sales-query-projects';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario, SandboxResult } from '../src/lib/execution/types';

async function main() {
 const directory=await mkdtemp(join(tmpdir(),'course-sales-query-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(salesComparisonProject));
 execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 for(const [file,source] of Object.entries(salesComparisonProject.files))assert.equal(await readFile(join(directory,'project',file),'utf8'),source);
 const install=spawn('pnpm',['install','--ignore-scripts'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0',PATH:process.env.PATH},stdio:['ignore','pipe','pipe']});
 server.stderr.on('data',chunk=>process.stderr.write(chunk));
 try{
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('独立服务启动超时')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',code=>{clearTimeout(timer);reject(new Error('独立服务退出：'+code));});});
  let runs=0;
  const run=async(options:{input:string;data?:unknown;scenario?:ProjectScenario}):Promise<SandboxResult>=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'sales-query-'+(++runs),...options})});assert.equal(response.status,200);return response.json();};
  const input='比较2026-09和2026-10华东线上销售额',data=salesQueryCheckData;
  const cases:{input:string;data?:unknown;scenario?:ProjectScenario;status?:string}[]=[
   {input:'2026-10华东线上销售额'},
   {input:'2026-10全部地区线上排名',data},
   {input,data},{input,data,scenario:'loop-reversed'},{input,data,scenario:'loop-sequential'},
   {input,data:{...data,rows:data.rows.map(row=>row.id==='f'?{...row,amountCents:0}:row)}},
   {input,data:{...data,rows:data.rows.filter(row=>row.id!=='f')}},
   {input,data:{...data,failMonth:'2026-10'}},
   {input:'2026-10华东线上销售额',data:null},
   {input:'2026-10华东线上销售额',data,scenario:'query-invalid-channel'},
   {input:'2026-10华东线上销售额',data,scenario:'tool-wrong-fact',status:'failed'},
  ];
  const results=[];
  for(const item of cases){
   const local=await run(item);
   const shared=await executeSandbox({project:salesComparisonProject,...item,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,item.scenario)});
   assert.equal(local.status,item.status??'completed',local.error);assert.equal(local.status,shared.status);assert.deepEqual(local.value,shared.value);
   assert.deepEqual(local.events?.filter(event=>event.kind==='model-request').map(event=>event.input),shared.events?.filter(event=>event.kind==='model-request').map(event=>event.input));
   assert.deepEqual(local.events?.filter(event=>event.kind==='tool-result').map(event=>({callId:event.callId,value:event.output})),shared.events?.filter(event=>event.kind==='tool-result').map(event=>({callId:event.callId,value:event.output})));
   results.push({input:item.input,scenario:item.scenario??'normal',injected:Object.hasOwn(item,'data'),status:local.status,value:local.value});
  }
  const changed={...data,rows:data.rows.map(row=>row.id==='a'?{...row,id:'local-changed',amountCents:5000}:row)};
  await writeFile(join(directory,'project/src/sales-data.ts'),'export const salesFixture = '+JSON.stringify(changed)+';\n');
  const edited=await run({input});assert.equal(edited.status,'completed',edited.error);
  const comparison=(edited.value as {facts:Record<string,unknown>[]}).facts.find(fact=>fact.kind==='comparison')!;
  assert.equal(comparison.deltaCents,4500);assert.ok((comparison.rowIds as string[]).includes('local-changed'));
  console.log(JSON.stringify({directory,exactSourceFiles:true,cases:results,changedLocalFixture:comparison,liveProviders:false},null,2));
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
