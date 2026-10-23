import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn,execFileSync } from 'node:child_process';
import { mkdtemp,readFile,writeFile,symlink,readdir,rm } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { continuedReportProject } from '../scripts/fixtures/project-report-personal';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';

test('exported report commands use the same core, persist approval and deduplicate concurrent delivery across server restarts',{timeout:60000},async()=>{
 const project=continuedReportProject(),directory=await mkdtemp(join(tmpdir(),'course-report-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(project));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 for(const [file,source]of Object.entries(project.files))assert.equal(await readFile(join(directory,'project',file),'utf8'),source);
 await symlink(resolve('node_modules'),join(directory,'node_modules'),'dir');
 async function start(){
  const child=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
  const url=await new Promise<string>((ok,fail)=>{const timer=setTimeout(()=>fail(new Error('startup timeout')),10000);child.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);ok(match[0]);}});child.once('exit',code=>{clearTimeout(timer);fail(new Error('server exited '+code));});});
  return {url,stop:async()=>{if(child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await new Promise(done=>child.once('exit',done));}}};
 }
 let server=await start(),sequence=0;
 const request=async(path:string,body?:unknown)=>{const response=await fetch(server.url+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(response.status,200,await response.clone().text());return response.json();};
 const question='比较2026-09和2026-10华东线上销售额',data=salesQueryCheckData;
 const run=(input:unknown,scenario='normal')=>request('/api/run',{runId:'report-'+(++sequence),input,data,scenario});
 try{
  const invalid=await run({action:'prepare',id:'invalid',requestId:'invalid-request',question},'report-wrong-amount');assert.equal(invalid.status,'failed');assert.match(invalid.error,/report_facts/);assert.equal((await request('/api/reports')).length,0);
  const prepared=await run({action:'prepare',id:'persistent',requestId:'approval',question});assert.equal(prepared.status,'completed',prepared.error);
  const artifact=JSON.parse(prepared.value.record.state.subject.artifact);
  const shared=await executeSandbox({project,input:{action:'preview-report',question},data,budget:{timeMs:5000,outputChars:32000}},{simulatedModel:simulateProjectModel});assert.equal(shared.status,'completed',shared.error);assert.deepEqual(artifact.report,(shared.value as {report:unknown}).report);
  assert.equal(artifact.project.sourceDigest,prepared.projectSnapshot.sourceDigest);
  assert.match((await run({action:'deliver',id:'persistent'})).error,/report_not_approved/);
  await request('/api/reports/review',{id:'persistent',binding:prepared.value.record.binding,decision:'approved'});assert.equal((await run({action:'approve',id:'persistent'})).status,'completed');
  const deliveries=await Promise.all([run({action:'deliver',id:'persistent'}),run({action:'deliver',id:'persistent'})]);
  assert.ok(deliveries.every(result=>result.status==='completed'),JSON.stringify(deliveries.map(result=>result.error)));
  assert.equal(deliveries.filter(result=>result.value.delivery.fresh).length,1);
  const delivered=deliveries.find(result=>result.value.delivery.fresh)!.value.delivery.receipt;
  assert.equal(delivered.status,'confirmed');assert.equal(await readFile(join(directory,'.course-reports',delivered.filename),'utf8'),prepared.value.record.state.subject.artifact);
  assert.equal((await readdir(join(directory,'.course-reports'))).filter(name=>name.startsWith('report-')).length,1);
  await server.stop();server=await start();
  const repeated=await run({action:'deliver',id:'persistent'});assert.equal(repeated.status,'completed',repeated.error);assert.equal(repeated.value.delivery.fresh,false);assert.equal(repeated.value.delivery.receipt.key,delivered.key);
  const downloaded=await fetch(server.url+'/api/reports/file/'+delivered.key);assert.equal(downloaded.status,200);assert.equal(await downloaded.text(),prepared.value.record.state.subject.artifact);
  await request('/api/reports/review',{id:'persistent',binding:prepared.value.record.binding,decision:'revoked'});assert.equal((await run({action:'revoke',id:'persistent'})).status,'completed');assert.match((await run({action:'deliver',id:'persistent'})).error,/report_not_approved/);
  const renewed=await run({action:'request',id:'persistent',requestId:'short-approval',ttlMs:1000});assert.equal(renewed.status,'completed');await request('/api/reports/review',{id:'persistent',binding:renewed.value.record.binding,decision:'approved'});await run({action:'approve',id:'persistent'});await new Promise(done=>setTimeout(done,1100));assert.match((await run({action:'deliver',id:'persistent'})).error,/report_expired/);
  const source=join(directory,'project/src/prompt.ts');await writeFile(source,project.files['src/prompt.ts']+'\n// modified after approval\n');assert.match((await run({action:'deliver',id:'persistent'})).error,/report_source_changed/);
  const hostile=await fetch(server.url+'/api/reports/review',{method:'POST',headers:{'content-type':'application/json',origin:'https://unrelated.example'},body:JSON.stringify({id:'persistent',binding:prepared.value.record.binding,decision:'approved'})});assert.equal(hostile.status,403);
  const names=execFileSync('tar',['-tf','project.tar'],{cwd:directory,encoding:'utf8'});assert.ok(!names.includes('.course-reports'));assert.ok(!names.includes('.project-conversations.json'));
 }finally{await server.stop();await rm(directory,{recursive:true,force:true});}
});
