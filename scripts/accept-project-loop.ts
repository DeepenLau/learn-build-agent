import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { personalLoopContinuation } from '../tests/loop-continuation';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario, ProjectSource, SandboxResult } from '../src/lib/execution/types';

async function main() {
  const directory=await mkdtemp(join(tmpdir(),'course-loop-'));
  const archive=process.argv[2]?await readFile(process.argv[2]):await createProjectArchive(personalLoopContinuation().at(-1)!);
  await writeFile(join(directory,'project.tar'),archive);execFileSync('tar',['-xf','project.tar'],{cwd:directory});
  const manifest=JSON.parse(await readFile(join(directory,'project.json'),'utf8'));
  const project:ProjectSource={id:manifest.id,version:manifest.version,entry:manifest.entry,files:{}};
  for(const file of manifest.files) project.files[file]=await readFile(join(directory,'project',file),'utf8');
  const install=spawn('pnpm',['install','--ignore-scripts'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
  const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});server.stderr.on('data',chunk=>process.stderr.write(chunk));
  try {
    const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('standalone startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',code=>{clearTimeout(timer);reject(new Error('server exited '+code));});});
    let sequence=0;
    const run=async(input:string,scenario:ProjectScenario='normal',data?:unknown):Promise<SandboxResult>=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:`loop-${++sequence}`,input,scenario,...(data===undefined?{}:{data})})});assert.equal(response.status,200);return response.json();};
    const row=(id:string,region:string,amountCents:number)=>({id,region,amountCents,month:'2026-10',channel:'online',product:'A',quantity:1});
    const data={dataset:'local-loop-v2',rows:[row('east-local','华东',7100),row('south-local','华南',9300)]};const input='2026-10 华东和华南销售额';
    const evidence=[];
    for(const scenario of ['normal','loop-reversed','loop-sequential'] as const) for(const failRegion of [undefined,'华南']) {
      const fixture={...data,...(failRegion?{failRegion}:{})};const local=await run(input,scenario,fixture);
      const shared=await executeSandbox({project,input,data:fixture,scenario,budget:{timeMs:5000}},{simulatedModel:(request,context)=>simulateProjectModel(request,context,scenario)});
      assert.equal(local.status,'completed',local.error);assert.deepEqual(local.value,shared.value);
      const value=local.value as {facts:{amountCents:number}[];errors:unknown[]};assert.deepEqual(value.facts.map(f=>f.amountCents).sort((a,b)=>a-b),failRegion?[7100]:[7100,9300]);assert.equal(value.errors.length,failRegion?1:0);
      assert.equal(local.events!.filter(e=>e.kind==='tool-call').length,2);assert.equal(local.events!.filter(e=>e.kind==='model-request').length,scenario==='loop-sequential'?3:2);
      evidence.push({scenario,failRegion:failRegion??null,status:local.status,facts:value.facts,errors:value.errors});
    }
    for(const [scenario,code,tools] of [['loop-empty','invalid_response',0],['loop-duplicate-id','call_id_conflict',0],['loop-reused-id','call_id_conflict',1],['loop-no-final','request_limit',3],['loop-many-tools','tool_limit',4]] as const){const result=await run(input,scenario,data);assert.equal(result.status,'failed');assert.ok(result.error?.includes(code),result.error);assert.equal(result.events!.filter(e=>e.kind==='tool-call').length,tools);assert.equal(result.events!.some(e=>e.kind==='final'),false);evidence.push({scenario,status:result.status,tools,error:code});}
    await writeFile(join(directory,'project/src/limits.ts'),'export const limits = {modelRequests:3,toolCalls:4,steps:2};');const limited=await run(input,'normal',data);assert.match(limited.error!,/step_limit/);assert.equal(limited.events!.filter(e=>e.kind==='tool-result').length,1);await writeFile(join(directory,'project/src/limits.ts'),project.files['src/limits.ts']);
    const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json',accept:'application/x-ndjson'},body:JSON.stringify({runId:'stop-after-fact',input:'2026-10 华东销售额',data,scenario:'loop-slow-final'})});
    const reader=response.body!.getReader(),decoder=new TextDecoder();let buffer='',stopped=false,terminal:SandboxResult|undefined;const kinds:string[]=[];
    for(;;){const part=await reader.read();if(part.done)break;buffer+=decoder.decode(part.value,{stream:true});let boundary;while((boundary=buffer.indexOf('\n'))>=0){const item=JSON.parse(buffer.slice(0,boundary));buffer=buffer.slice(boundary+1);if(item.type==='event'){assert.equal(terminal,undefined,'no event after terminal');kinds.push(item.event.kind);if(!stopped&&item.event.kind==='tool-result'){stopped=true;await fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'stop-after-fact'})});}}else if(item.type==='result')terminal=item.result;}}
    assert.equal(terminal?.status,'stopped');assert.ok(kinds.includes('tool-result'));assert.equal(kinds.includes('final'),false);
    await new Promise(resolve=>setTimeout(resolve,100));
    try {const children=execFileSync('pgrep',['-P',String(server.pid)],{encoding:'utf8'}).trim();assert.equal(children,'','stopped worker must exit');} catch(error){if((error as {status?:number}).status!==1)throw error;}
    const timeout=await run('2026-10 华东销售额','loop-slow-final',data);assert.equal(timeout.status,'limited',timeout.error);assert.equal(timeout.events!.filter(e=>e.kind==='tool-result').length,1);assert.equal(timeout.events!.some(e=>e.kind==='final'),false);
    await writeFile(join(directory,'project/src/sales-data.ts'),'export const salesFixture = '+JSON.stringify({...data,rows:[row('edited-source','华东',87654)]})+';');const edited=await run('2026-10 华东销售额');assert.equal(edited.status,'completed',edited.error);assert.equal((edited.value as {facts:{amountCents:number}[]}).facts[0].amountCents,87654);
    console.log(JSON.stringify({directory,archive:process.argv[2]?'browser download':'personal continued project',install:'passed',sameCore:true,cases:evidence,stepLimit:'one successful tool retained',stop:'worker exited; result retained; no late final',timeout:'limited; fact retained',editedSource:87654,liveProviders:false},null,2));
  } finally {if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
