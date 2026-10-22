import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync,spawn } from 'node:child_process';
import { mkdtemp,readFile,writeFile,symlink,rm } from 'node:fs/promises';
import { join,resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { correctedPreferenceProject } from '../src/lib/project-course/preference-projects';
test('renamed editable memory modules persist across real process/session changes and never copy rejected secrets to disk',{timeout:60000},async()=>{
 const project=structuredClone(correctedPreferenceProject);project.id='MemoryCase-ABC';
 project.files['src/my-memory.ts']=project.files['src/memory.ts'];delete project.files['src/memory.ts'];
 for(const file of Object.keys(project.files))project.files[file]=project.files[file].replaceAll("'./memory'","'./my-memory'");
 const directory=await mkdtemp(join(tmpdir(),'course-preferences-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(project));execFileSync('tar',['-xf','project.tar'],{cwd:directory});await symlink(resolve('node_modules'),join(directory,'node_modules'),'dir');
 async function start(){
  const child=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});
  const url=await new Promise<string>((ok,fail)=>{const timer=setTimeout(()=>fail(new Error('startup timeout')),10000);child.stdout.on('data',chunk=>{const found=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(found){clearTimeout(timer);ok(found[0]);}});child.once('exit',code=>{clearTimeout(timer);fail(new Error('server exited '+code));});});
  return {url,stop:async()=>{if(child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await new Promise(done=>child.once('exit',done));}}};
 }
 let server=await start(),sequence=0;
 const request=async(path:string,body?:unknown)=>{const response=await fetch(server.url+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(response.status,200);return response.json();};
 let sessionId='';const run=(input:unknown)=>request('/api/run',{runId:'preferences-'+(++sequence),input,conversationId:sessionId});
 const base={action:'remember',id:'kept-style',kind:'preference',key:'report_length',value:'brief',keywords:['销售','报告'],explicit:true,reusable:true,ttlMs:60000};
 const file=join(directory,'.course-preferences.json'),secret='sk-test-secret-123';
 try{
  sessionId=(await request('/api/conversations')).record.selected;const firstSession=sessionId;
  const saved=await run(base);assert.equal(saved.status,'completed',saved.error);assert.equal(saved.value.memory.entry.source.sessionId,firstSession);
  const original=await readFile(file,'utf8');assert.ok(!original.includes('reusable'));assert.ok(!original.includes('ttlMs'));
  for(const input of [{...base,id:'bad-value',value:secret},{...base,id:'bad-keywords',keywords:[secret]},{...base,id:'bad-source',source:{text:secret}},{...base,id:secret},{...base,action:'correct-memory',id:'bad-correction',oldIds:[secret]}, {...base,id:'not-explicit',explicit:false}, {...base,id:'transcript',kind:'conversation',transcript:[{role:'user',content:secret}]}]){
   const denied=await run(input);assert.equal(denied.status,'failed');assert.equal(await readFile(file,'utf8'),original);assert.ok(!(await readFile(file,'utf8')).includes(secret));
  }
  await request('/api/conversations',{action:'create'});sessionId=(await request('/api/conversations')).record.selected;assert.notEqual(sessionId,firstSession);
  const recalled=await run({action:'recall-memory',query:'销售报告'});assert.equal(recalled.status,'completed',recalled.error);assert.equal(recalled.value.memory.entries[0].source.sessionId,firstSession);
  const corrected=await run({...base,action:'correct-memory',id:'new-style',oldIds:['kept-style'],value:'detailed'});assert.equal(corrected.status,'completed',corrected.error);assert.deepEqual(corrected.value.memory.entry.supersedes,['kept-style']);
  const afterCorrection=await readFile(file,'utf8');assert.ok(!afterCorrection.includes(secret));
  await server.stop();server=await start();assert.equal((await request('/api/conversations')).record.selected,sessionId);
  await request('/api/conversations',{action:'create'});sessionId=(await request('/api/conversations')).record.selected;
  const restored=await run({action:'recall-memory',query:'销售报告'});assert.equal(restored.status,'completed',restored.error);assert.deepEqual(restored.value.memory.entries.map((entry:{value:string})=>entry.value),['detailed']);
  const query=await run('2026-10华东线上销售额');assert.equal(query.status,'completed',query.error);const first=query.events.find((event:{kind:string})=>event.kind==='model-request').input;
  assert.ok(JSON.stringify(first.input).includes('new-style'));assert.ok(!first.instructions.includes('new-style'));assert.ok(!JSON.stringify(query.conversation.state).includes('retrieved_memory'));assert.equal(await readFile(file,'utf8'),afterCorrection);
  const corrupted=JSON.parse(afterCorrection);const entries=corrupted.projects[project.id].state.entries;entries[1].key='answer_language';entries[1].value='en';const badRaw=JSON.stringify(corrupted,null,2)+'\n';await writeFile(file,badRaw);
  const rejected=await run({action:'list-memory'});assert.equal(rejected.status,'failed');assert.match(rejected.error,/memory_invalid/);assert.equal(await readFile(file,'utf8'),badRaw);
  const stillQueries=await run('2026-10华东线上销售额');assert.equal(stillQueries.status,'completed',stillQueries.error);assert.equal(stillQueries.value.facts[0].amountCents,120000);assert.ok(stillQueries.logs.some((line:string)=>line.includes('memory_invalid')));assert.equal(await readFile(file,'utf8'),badRaw);
  const names=execFileSync('tar',['-tf','project.tar'],{cwd:directory,encoding:'utf8'});assert.ok(!names.includes('.course-preferences.json'));assert.ok(!names.includes('.project-conversations.json'));assert.ok(!names.includes('.course-reports'));
 }finally{await server.stop();await rm(directory,{recursive:true,force:true});}
});
