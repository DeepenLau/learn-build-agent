import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {replayProjectEvaluation} from '../src/lib/project-course/evaluation';
import {readEvaluationReport} from '../src/lib/project-course/evaluation-history';

test('replaying a saved text preview preserves its actual input and distinguishes original failure from repair',async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const before=JSON.stringify(original);
 const replay=await replayProjectEvaluation(original,3,original.sources[1].project);
 assert.equal(replay.planDigest,original.planDigest);
 assert.deepEqual(replay.plan,original.plan);
 assert.deepEqual(replay.sources.map(source=>source.sourceDigest),original.sources.map(source=>source.sourceDigest));
 assert.deepEqual(replay.sources.map(source=>source.project),original.sources.map(source=>source.project));
 assert.deepEqual(replay.rows.map(row=>row.passed),[true,true,true,false,true,true,true,true,true,true,true,true]);
 assert.deepEqual(replay.rows.map(row=>row.outcome),['success','success','success','failed','partial','success','success','success','success','partial','partial','success']);
 for(const index of [0,1,2,3,6,7,8,9])assert.equal(replay.runs[index].steps[0].input,original.runs[index].steps[0].input);
 assert.equal(JSON.stringify(original),before);
});

import {gunzipSync} from 'node:zlib';
import {createEvaluationReplay,runProjectEvaluation} from '../src/lib/project-course/evaluation-engine';

test('the saved final personal graduation report keeps command previews when replayed again',async()=>{
 const original=readEvaluationReport(JSON.parse(gunzipSync(await readFile(new URL('../.scratch/project-course-refactor/evidence/30-resumed/journey-evaluation-replay.json.gz',import.meta.url))).toString()));
 assert.deepEqual(createEvaluationReplay(original,3).textPreviewSamples,[]);
 const replay=await replayProjectEvaluation(original,3,original.sources[1].project);
 assert.deepEqual(replay.rows.map(row=>row.passed),original.rows.map(row=>row.passed));
 assert.deepEqual(replay.rows.map(row=>row.outcome),original.rows.map(row=>row.outcome));
 assert.deepEqual(replay.plan,original.plan);assert.equal(replay.planDigest,original.planDigest);
 assert.deepEqual(replay.sources.map(source=>source.sourceDigest),original.sources.map(source=>source.sourceDigest));
 for(const index of [0,3,6,9])assert.deepEqual(replay.runs[index].steps[0].input,original.runs[index].steps[0].input);
});

test('replay accepts only known preview sample IDs and rejects changed recorded questions before dispatch',async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const input={rules:original.rules.project,frozenPlan:original.plan,candidates:original.sources};
 let dispatches=0;
 for(const value of [['missing'],['pending'],['normal','normal'],['normal',{action:'deliver'}],'normal']){
  await assert.rejects(runProjectEvaluation({...input,textPreviewSamples:value as string[]},{execute:async()=>{dispatches++;throw new Error('must not dispatch');}}),/evaluation_replay_input/);
 }
 const altered=structuredClone(original);altered.runs[0].steps[0].input='different question';
 assert.throws(()=>replayProjectEvaluation(altered,3,original.sources[1].project),/evaluation_replay_input/);
 const granted=structuredClone(original);granted.plan.samples[0].grant={queries:[]};
 assert.throws(()=>createEvaluationReplay(granted,3),/evaluation_replay_input/);
 assert.equal(dispatches,0);
});

import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createProjectArchive} from '../src/lib/project-course/export';
import {executeStandaloneEvaluation} from '../src/lib/project-course/standalone/evaluation-transport';

test('the exported HTTP client and server preserve the saved text preview contract',{timeout:120000},async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const directory=await mkdtemp(join(tmpdir(),'course-legacy-evaluation-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(original.sources[1].project,original.sources[0].project));
 execFileSync('tar',['-xf','project.tar'],{cwd:directory});await symlink(resolve('node_modules'),join(directory,'node_modules'),'dir');
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
 const exited=new Promise(resolve=>server.once('exit',resolve));let stderr='';server.stderr.on('data',data=>stderr+=data);
 try{
  const url=await new Promise<string>((done,fail)=>{const timer=setTimeout(()=>fail(new Error('server startup timeout: '+stderr)),10000);server.stdout.on('data',data=>{const match=String(data).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);done(match[0]);}});server.once('exit',code=>{clearTimeout(timer);fail(new Error('server exit '+code+': '+stderr));});});
  const fetchOriginal=globalThis.fetch;
  try{
   globalThis.fetch=(input,init)=>fetchOriginal(typeof input==='string'&&input.startsWith('/')?url+input:input,init);
   const replay=await executeStandaloneEvaluation({},createEvaluationReplay(original,3));
   assert.deepEqual(replay.rows.map(row=>row.passed),original.rows.map(row=>row.passed));
   assert.deepEqual(replay.rows.map(row=>row.outcome),original.rows.map(row=>row.outcome));
   assert.equal(replay.planDigest,original.planDigest);assert.deepEqual(replay.plan,original.plan);
   assert.deepEqual(replay.sources.map(source=>source.sourceDigest),original.sources.map(source=>source.sourceDigest));
   for(const index of [0,1,2,3,6,7,8,9])assert.equal(replay.runs[index].steps[0].input,original.runs[index].steps[0].input);
   await assert.rejects(executeStandaloneEvaluation({},{...createEvaluationReplay(original,3),textPreviewSamples:['pending']}),/evaluation_replay_input/);
   const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
   const cancelled=await executeStandaloneEvaluation({signal:controller.signal,onProgress:()=>{timer??=setTimeout(()=>controller.abort(),5);}},createEvaluationReplay(original,3));
   if(timer)clearTimeout(timer);
   assert.equal(cancelled.status,'stopped');assert.equal(cancelled.rows.length,12);
   assert.deepEqual(cancelled.textPreviewSamples,['normal','changed','empty','wrong-amount']);
   const saved=readEvaluationReport(JSON.parse(JSON.stringify(cancelled)));
   const resumed=await executeStandaloneEvaluation({},createEvaluationReplay(saved,saved.rows.findIndex(row=>row.outcome==='cancelled')));
   assert.deepEqual(resumed.rows.map(row=>row.passed),original.rows.map(row=>row.passed));
   assert.deepEqual(resumed.plan,original.plan);assert.equal(resumed.planDigest,original.planDigest);

  }finally{globalThis.fetch=fetchOriginal;}
  assert.equal(stderr,'');
 }finally{server.kill('SIGTERM');await exited;}
 assert.throws(()=>process.kill(server.pid!,0),{code:'ESRCH'});
});

import {runProjectEvaluation as executeEvaluation} from '../src/lib/project-course/evaluation';
import {EvaluationHistory} from '../src/lib/project-course/evaluation-history';

test('cancelling and saving a legacy replay preserves the input contract for samples not yet run',async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const context=createEvaluationReplay(original,3),controller=new AbortController();
 let timer:ReturnType<typeof setTimeout>|undefined;
 const cancelled=await executeEvaluation({rules:context.rules,frozenPlan:context.plan,textPreviewSamples:context.textPreviewSamples,candidates:original.sources},{signal:controller.signal,onProgress:()=>{timer??=setTimeout(()=>controller.abort(),5);}});
 if(timer)clearTimeout(timer);
 assert.equal(cancelled.status,'stopped');assert.equal(cancelled.rows.length,12);
 assert.ok(cancelled.rows.some(row=>row.outcome==='cancelled'));assert.ok(cancelled.rows.some(row=>row.outcome==='skipped'));
 let raw:string|null=null;const storage={getItem:()=>raw,setItem:(_key:string,value:string)=>{raw=value;}};
 const history=new EvaluationHistory(storage);await history.load();assert.equal(await history.save(cancelled),true);
 const reloaded=new EvaluationHistory(storage);await reloaded.load();const saved=reloaded.getSnapshot().reports[0];
 const replay=await replayProjectEvaluation(saved,saved.rows.findIndex(row=>row.outcome==='cancelled'),original.sources[1].project);
 assert.deepEqual(replay.rows.map(row=>row.passed),original.rows.map(row=>row.passed));
 assert.deepEqual(replay.rows.map(row=>row.outcome),original.rows.map(row=>row.outcome));
 assert.equal(replay.planDigest,original.planDigest);assert.deepEqual(replay.plan,original.plan);
 assert.deepEqual(replay.sources.map(source=>source.sourceDigest),original.sources.map(source=>source.sourceDigest));
});

test('unknown historical preview inputs and inconsistent saved input contracts are rejected',async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const missing=structuredClone(original);missing.runs[1].steps=[];
 assert.throws(()=>createEvaluationReplay(missing,3),/evaluation_replay_input_missing/);
 assert.throws(()=>readEvaluationReport({...original,textPreviewSamples:['pending']}),/evaluation_replay_input/);
 assert.throws(()=>readEvaluationReport({...original,textPreviewSamples:'normal'}),/evaluation_replay_input/);
 assert.throws(()=>createEvaluationReplay({...original,textPreviewSamples:[]},3),/evaluation_replay_input/);
});
