import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,writeFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {createProjectArchive} from '../src/lib/project-course/export';
import {evaluationPersonalAfter} from './fixtures/project-evaluation-personal';
import {evaluationBaseline as evaluationPersonalBaseline} from '../src/lib/project-course/evaluation-projects';
import {runProjectEvaluation,type ProjectEvaluation} from '../src/lib/project-course/evaluation';
async function main(){
 const captured=process.argv[3]?JSON.parse(await readFile(process.argv[3],'utf8')):null;
 const current=captured?.sources[1].project??evaluationPersonalAfter,baseline=captured?.sources[0].project??evaluationPersonalBaseline;
 const directory=await mkdtemp('/tmp/accept-evaluation-'),archive=process.argv[2]?await readFile(process.argv[2]):await createProjectArchive(current,baseline);
 await writeFile(join(directory,'project.tar'),archive);execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 for(const[path,project]of [['project',current],['base',baseline]] as const){const manifest=JSON.parse(await readFile(join(directory,path+'.json'),'utf8'));assert.deepEqual(manifest.files,Object.keys(project.files));for(const file of manifest.files)assert.equal(await readFile(join(directory,path,file),'utf8'),project.files[file]);}
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const reference=await runProjectEvaluation({rules:current,candidates:[{label:'base 基准版本',project:baseline},{label:'当前工程',project:current}]});
 const compare=(report:ProjectEvaluation)=>{assert.equal(report.planDigest,reference.planDigest);assert.deepEqual(report.sources.map(source=>source.sourceDigest),reference.sources.map(source=>source.sourceDigest));assert.deepEqual(report.rows.map(row=>[row.sampleId,row.passed,row.outcome]),reference.rows.map(row=>[row.sampleId,row.passed,row.outcome]));assert.deepEqual(report.runs.map(run=>run.effects.files.map(file=>file.content)),reference.runs.map(run=>run.effects.files.map(file=>file.content)));};
 const outcomes=[],frozenPlans=[];
 for(let processIndex=0;processIndex<2;processIndex++){
  const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0',EVALUATION_TEST_SECRET:'private-evaluation-canary'},stdio:['ignore','pipe','pipe']});let diagnostics='';server.stderr.on('data',chunk=>{diagnostics+=String(chunk);});
  try{const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error(diagnostics));});});
   if(processIndex===0){const responses=await Promise.all(Array.from({length:5},(_,index)=>fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'parallel-'+index})})));const accepted=responses.flatMap((response,index)=>response.status===200?[index]:[]);await Promise.all(accepted.map(index=>fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'parallel-'+index})})));await Promise.all(responses.map(response=>response.text()));assert.equal(accepted.length,4);assert.equal(responses.filter(response=>response.status===409).length,1);}
   const response=await fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'accept-evaluation-'+processIndex})});assert.equal(response.status,200);const messages=(await response.text()).trim().split('\n').map(line=>JSON.parse(line));const result=messages.at(-1);assert.equal(result.type,'result',JSON.stringify(result));compare(result.report);assert.ok(!JSON.stringify(result).includes('private-evaluation-canary'));outcomes.push(result.report);
   if(processIndex===0){
    const samplePath=join(directory,'project/src/evaluation-samples.ts'),original=await readFile(samplePath,'utf8');
    const evaluate=async(value:unknown)=>{const response=await fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value)});assert.equal(response.status,200);const last=(await response.text()).trim().split('\n').map(line=>JSON.parse(line)).at(-1);assert.equal(last.type,'result',JSON.stringify(last));return last.report as ProjectEvaluation;};
    try{
     await writeFile(samplePath,original+"\nevaluationPlan.samples[0].label += String(Date.now());\n");
     const dynamic=await evaluate({runId:'dynamic-plan'});await writeFile(join(directory,'saved-failure.json'),JSON.stringify(dynamic));const saved=JSON.parse(await readFile(join(directory,'saved-failure.json'),'utf8')) as ProjectEvaluation;
     const replay=await evaluate({runId:'frozen-replay',replay:{rules:saved.rules.project,source:saved.sources[0].project,plan:saved.plan}});
     assert.equal(replay.planDigest,saved.planDigest);assert.equal(JSON.stringify(replay.plan),JSON.stringify(saved.plan));assert.equal(replay.rows[3].passed,false);assert.equal(replay.rows[9].passed,true);frozenPlans.push({original:saved.planDigest,replayed:replay.planDigest,plan:saved.plan});
    }finally{await writeFile(samplePath,original);}
   }
   const guardResponse=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'personal-guard',input:'x'.repeat(401)})});const guard=await guardResponse.json();assert.equal(guard.status,'failed');assert.match(guard.error,/personal_input_limit/);assert.ok(!guard.events.some((event:{kind:string})=>event.kind==='model-request'));
   assert.ok(!(await readdir(directory)).some(name=>name.startsWith('.course')||name.startsWith('.project-conversations')));
   const stop=await fetch(url+'/api/evaluate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'cancel-evaluation'})});const reader=stop.body!.getReader(),first=await reader.read(),chunks:Uint8Array[]=[];if(first.value)chunks.push(first.value);const stopped=fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'cancel-evaluation'})});for(;;){const part=await reader.read();if(part.done)break;chunks.push(part.value);}const tail=Buffer.concat(chunks).toString('utf8');assert.equal((await stopped).status,200);const cancelled=tail.trim().split('\n').map(line=>JSON.parse(line)).findLast(item=>item.type==='result').report;assert.equal(cancelled.status,'stopped');assert.ok(cancelled.rows.some((row:{outcome:string})=>row.outcome==='skipped'));assert.ok(!diagnostics,diagnostics);
  }finally{server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}
 }
 await writeFile(join(directory,'evaluation-evidence.json'),JSON.stringify({reference,outcomes,frozenPlans},null,2));console.log(JSON.stringify({directory,processes:2,frozenReplays:frozenPlans.length,rows:reference.rows.map(row=>({candidate:row.candidate,sample:row.sampleId,passed:row.passed,outcome:row.outcome})),sourceFiles:Object.keys(current.files).length}));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
