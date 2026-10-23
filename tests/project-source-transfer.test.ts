import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, writeFile, readFile, symlink, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { POST } from '../src/app/api/project-export/route';
import { createProjectArchive } from '../src/lib/project-course/export';
import { minimalProject } from '../src/lib/project-course/minimal';
import { projectPairRequestBytes, projectSourceLimits } from '../src/lib/project-course/source';
import { evaluationPlanMaxChars, readEvaluationPlan } from '../src/lib/project-course/evaluation-engine';

function escapedProject(){
 const code='export function run(){return "ok";}',files:Record<string,string>={};
 for(let index=0;index<projectSourceLimits.files;index++)files['a'.repeat(70)+'/'+'b'.repeat(70)+'/'+String(index).padStart(3,'0')+'c'.repeat(92)+'.ts']='export {};';
 const entry=Object.keys(files)[0];files[entry]=code;
 const used=Object.values(files).reduce((sum,source)=>sum+Buffer.byteLength(source),0);
 files[entry]='/*'+'\u0001'.repeat(projectSourceLimits.codeBytes-used-4)+'*/'+code;
 return{id:'b'.repeat(80),version:'v'.repeat(80),entry,files};
}

test('the Web export endpoint preserves two full legal sources at worst JSON expansion',async()=>{
 const current=escapedProject(),baseline={...current,version:'baseline'},body=JSON.stringify({...current,baseline});
 assert.ok(Buffer.byteLength(body)>2_000_000);
 assert.ok(Buffer.byteLength(body)<=projectPairRequestBytes);
 const response=await POST(new Request('http://localhost/api/project-export',{method:'POST',body}));
 assert.equal(response.status,200);
 const directory=await mkdtemp(join(tmpdir(),'course-escaped-export-'));
 try{
  await writeFile(join(directory,'project.tar'),Buffer.from(await response.arrayBuffer()));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
  for(const [path,source]of Object.entries(current.files)){assert.equal(await readFile(join(directory,'project',path),'utf8'),source);assert.equal(await readFile(join(directory,'base',path),'utf8'),source);}
 }finally{await rm(directory,{recursive:true,force:true});}
 const rejected=await POST(new Request('http://localhost/api/project-export',{method:'POST',body:'x'.repeat(projectPairRequestBytes+1)}));assert.equal(rejected.status,413);
});

test('the standalone replay accepts two maximum sources plus its frozen UTF-8 plan and rejects a truly larger body',{timeout:30000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'course-escaped-replay-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(minimalProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});await symlink(resolve('node_modules'),join(directory,'node_modules'),'dir');
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});let errors='';server.stderr.on('data',chunk=>errors+=chunk);
 try{
  const url=await new Promise<string>((done,fail)=>{const timer=setTimeout(()=>fail(new Error(errors||'startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);done(match[0]);}});server.once('exit',code=>{clearTimeout(timer);fail(new Error('exit '+code+': '+errors));});});
  const source=escapedProject(),plan=readEvaluationPlan({version:'v1',rulesVersion:'v1',samples:[{id:'preserved-disabled-sample',label:'中'.repeat(23000),input:'scope',data:null,scenario:'normal',expectedFacts:[],enabled:false}]});
  assert.ok(JSON.stringify(plan).length<=evaluationPlanMaxChars);
  const response=await fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'source-transfer',replay:{source,rules:source,plan}})});
  assert.equal(response.status,200);
  const messages=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));
  assert.equal(messages.at(-1).type,'result');const report=messages.at(-1).report;
  assert.equal(report.status,'complete');assert.deepEqual(report.plan,plan);assert.deepEqual(report.rules.project,source);assert.deepEqual(report.sources[0].project,source);
  assert.ok(report.rows.every((row:{outcome:string})=>row.outcome==='skipped'));
  const rejected=await fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:'x'.repeat(projectPairRequestBytes+evaluationPlanMaxChars*3+1025)});assert.equal(rejected.status,413);
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(done=>server.once('exit',done));}await rm(directory,{recursive:true,force:true});}
});
