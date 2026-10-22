import {createRequire} from 'node:module';
import assert from 'node:assert/strict';import test from 'node:test';import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawn} from 'node:child_process';
import {executeSandbox} from '../src/lib/execution/sandbox';import {simulateProjectModel} from '../src/lib/execution/project-simulation';import {durableTaskProject} from '../src/lib/project-course/task-projects';import {createFileTaskStore} from '../src/lib/project-course/standalone/tasks';
test('a real process killed while resuming leaves a recoverable owner lease and the next process keeps completed query facts',{timeout:30000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'course-task-crash-'));const store=createFileTaskStore(directory),runtime={mode:'simulated' as const,model:null,configured:true};
 const run=(input:unknown)=>executeSandbox({project:durableTaskProject,input,budget:{timeMs:5000,outputChars:32000}},{task:store.handler(durableTaskProject,runtime),simulatedModel:simulateProjectModel});
 assert.equal((await run({action:'task-start',id:'process-task',question:'2026-10华东线上销售额'})).status,'completed');assert.equal((await run({action:'task-resume',id:'process-task',steps:1})).status,'completed');
 const script=join(directory,'resume.mjs'),paths={sandbox:resolve('src/lib/execution/sandbox.ts'),simulation:resolve('src/lib/execution/project-simulation.ts'),project:resolve('src/lib/project-course/task-projects.ts'),store:resolve('src/lib/project-course/standalone/tasks.ts')};
 await writeFile(script,`import {executeSandbox} from ${JSON.stringify(paths.sandbox)};import {simulateProjectModel} from ${JSON.stringify(paths.simulation)};import {durableTaskProject} from ${JSON.stringify(paths.project)};import {createFileTaskStore} from ${JSON.stringify(paths.store)};const store=createFileTaskStore(${JSON.stringify(directory)});const result=await executeSandbox({project:durableTaskProject,input:{action:'task-resume',id:'process-task',steps:1},budget:{timeMs:15000,outputChars:32000}},{task:store.handler(durableTaskProject,{mode:'simulated',model:null,configured:true}),simulatedModel:async(request,context)=>{if(process.argv[2]==='pause'){console.log('model-started');await new Promise(()=>{});}return simulateProjectModel(request,context);}});console.log(JSON.stringify(result));`);
 function child(mode:string){const processChild=spawn(process.execPath,['--import',createRequire(resolve('package.json')).resolve('tsx'),script,mode],{env:{NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});let output='',errors='';processChild.stdout.on('data',chunk=>output+=chunk);processChild.stderr.on('data',chunk=>errors+=chunk);return {process:processChild,output:()=>output,errors:()=>errors};}
 try{
  const interrupted=child('pause');await new Promise<void>((done,fail)=>{const timeout=setTimeout(()=>fail(new Error('child did not start model: '+interrupted.errors())),10000);interrupted.process.stdout.on('data',chunk=>{if(String(chunk).includes('model-started')){clearTimeout(timeout);done();}});});const deadPid=interrupted.process.pid!;interrupted.process.kill('SIGKILL');await new Promise(done=>interrupted.process.once('exit',done));
  const restarted=child('run');const code=await new Promise(done=>restarted.process.once('exit',done));assert.equal(code,0,restarted.errors());const result=JSON.parse(restarted.output());assert.equal(result.status,'completed',result.error);assert.equal(result.events.filter((event:{kind:string})=>event.kind==='tool-call').length,0);assert.equal(result.value.task.facts[0].amountCents,120000);assert.equal(result.value.task.position,'approval');
  const raw=await readFile(join(directory,'.course-tasks','records.json'),'utf8');assert.ok(raw.includes('"position":"approval"'));assert.ok(!raw.includes('AbortSignal'));assert.ok(!raw.includes('apiKey'));assert.ok(!raw.includes(String(deadPid)),'process ownership belongs only to locks, not task JSON');
 }finally{await rm(directory,{recursive:true,force:true});}
});

import {createFileReportStore} from '../src/lib/project-course/standalone/reports';import {approvedReportProject} from '../src/lib/project-course/report-projects';
test('the existing report ledger preserves a live owner lock and recovers a demonstrably dead owner',{timeout:15000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'course-report-owner-')),reports=createFileReportStore(directory);
 const run=(input:unknown)=>executeSandbox({project:approvedReportProject,input,budget:{timeMs:5000,outputChars:32000}},{report:reports.handler(approvedReportProject),simulatedModel:simulateProjectModel});
 const prepared=await run({action:'prepare',id:'owner-report',requestId:'owner-request',question:'2026-10华东线上销售额'});assert.equal(prepared.status,'completed',prepared.error);
 const lockPath=join(directory,'.course-reports','lock');const child=spawn(process.execPath,['-e',`require('node:fs').writeFileSync(${JSON.stringify(lockPath)},JSON.stringify({pid:process.pid,token:'crash-fixture'}));console.log('owner-ready');setInterval(()=>{},1000);`],{env:{NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise<void>((done,fail)=>{const timeout=setTimeout(()=>fail(new Error('owner startup')),5000);child.stdout.on('data',()=>{clearTimeout(timeout);done();});});const lock=await readFile(lockPath,'utf8');
  const live=await run({action:'inspect',id:'owner-report'});assert.equal(live.status,'failed');assert.match(live.error!,/report_store_busy/);assert.equal(await readFile(lockPath,'utf8'),lock);
  child.kill('SIGKILL');await new Promise(done=>child.once('exit',done));
  const recovered=await run({action:'inspect',id:'owner-report'});assert.equal(recovered.status,'completed',recovered.error);assert.equal(recovered.events!.filter(event=>event.kind==='model-request').length,0);
 }finally{if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');await rm(directory,{recursive:true,force:true});}
});

test('a report read tolerates a briefly incomplete lock owner without deleting it',{timeout:10000},async()=>{
 const directory=await mkdtemp(join(tmpdir(),'course-owner-publish-')),reports=createFileReportStore(directory);
 const base=reports.handler(approvedReportProject);
 const prepared=await executeSandbox({project:approvedReportProject,input:{action:'prepare',id:'publish-report',requestId:'publish-request',question:'2026-10华东线上销售额'},budget:{timeMs:5000,outputChars:32000}},{report:base,simulatedModel:simulateProjectModel});assert.equal(prepared.status,'completed',prepared.error);
 const lock=join(directory,'.course-reports','lock');let cleanup:Promise<void>|undefined;
 try{
  const result=await executeSandbox({project:approvedReportProject,input:{action:'inspect',id:'publish-report'},budget:{timeMs:5000,outputChars:32000}},{report:async(operation,args)=>{const value=await base(operation,args);if(operation==='context'){await writeFile(lock,'');cleanup=(async()=>{await new Promise(done=>setTimeout(done,20));await writeFile(lock,JSON.stringify({pid:process.pid,token:'publishing-owner'}));await new Promise(done=>setTimeout(done,40));await rm(lock);})();}return value;},simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);await cleanup;
 }finally{await cleanup;await rm(directory,{recursive:true,force:true});}
});
