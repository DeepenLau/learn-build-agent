import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { mcpHttpPersonalAfter } from './mcp-http-continuity';

test('the personal cumulative MCP export restores an original follow-up task and applies the corrected report preference in a new process',{timeout:60000},async()=>{
 const project=mcpHttpPersonalAfter,directory=await mkdtemp(join(tmpdir(),'course-cumulative-export-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(project));
 execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 for(const [file,source]of Object.entries(project.files))assert.equal(await readFile(join(directory,'project',file),'utf8'),source,file);
 await symlink(resolve('node_modules'),join(directory,'node_modules'),'dir');
 async function start(){
  const child=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0'},stdio:['ignore','pipe','pipe']});let stderr='';child.stderr.on('data',chunk=>stderr+=chunk);
  const url=await new Promise<string>((done,fail)=>{const timer=setTimeout(()=>fail(new Error(stderr||'server startup timeout')),10000);child.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);done(match[0]);}});child.once('exit',code=>{clearTimeout(timer);fail(new Error('server exited '+code+': '+stderr));});});
  return{url,stop:async()=>{if(child.exitCode===null&&child.signalCode===null){child.kill('SIGTERM');await new Promise(done=>child.once('exit',done));}}};
 }
 let server=await start();
 const call=async(path:string,body?:unknown)=>{const response=await fetch(server.url+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});assert.equal(response.status,200);return response.json();};
 let selected=(await call('/api/conversations')).record.selected;
 const run=(input:unknown)=>call('/api/run',{runId:crypto.randomUUID(),input,conversationId:selected});
 try{
  const preference={kind:'preference',key:'report_length',keywords:['报告','销售'],explicit:true,reusable:true,ttlMs:600000};
  assert.equal((await run({...preference,action:'remember',id:'brief',value:'brief'})).status,'completed');
  const original=await run('2026-10华东线上销售额');assert.equal(original.status,'completed',original.error);assert.equal(original.value.facts[0].amountCents,125000);
  const before=await run({action:'preview-report',question:'2026-10华东线上销售额'});assert.equal(before.status,'completed',before.error);
  const started=await run({action:'task-start',id:'followup-task',question:'那上个月呢'});assert.equal(started.status,'completed',started.error);assert.ok(!started.events.some((event:{kind:string})=>event.kind==='mcp-message'||event.kind==='model-request'));
  selected=(await call('/api/conversations',{action:'create'})).record.selected;
  assert.equal((await run({...preference,action:'correct-memory',id:'detailed',oldIds:['brief'],value:'detailed'})).status,'completed');
  const unrelated=await run('2026-09华东线下销售额');assert.equal(unrelated.status,'completed',unrelated.error);assert.equal(unrelated.value.facts[0].amountCents,50000);
  const conversationBefore=await readFile(join(directory,'.project-conversations.json'),'utf8');
  await server.stop();server=await start();
  const queried=await run({action:'task-resume',id:'followup-task',steps:1});assert.equal(queried.status,'completed',queried.error);assert.equal(queried.value.task.position,'report');assert.equal(queried.value.task.facts[0].amountCents,100000);assert.deepEqual(queried.value.task.facts[0].rowIds,['s1']);
  assert.ok(queried.events.some((event:{kind:string;output?:{transport?:string;message?:{method?:string}}})=>event.kind==='mcp-message'&&event.output?.transport==='http'&&event.output.message?.method==='tools/call'));
  assert.equal(await readFile(join(directory,'.project-conversations.json'),'utf8'),conversationBefore);
  await server.stop();server=await start();
  const composed=await run({action:'task-resume',id:'followup-task',steps:1});assert.equal(composed.status,'completed',composed.error);assert.equal(composed.value.task.position,'approval');assert.ok(!composed.events.some((event:{kind:string})=>event.kind==='mcp-message'||event.kind==='tool-call'));
  assert.notEqual(composed.value.task.report.body,before.value.report.body);
  const request=composed.events.find((event:{kind:string})=>event.kind==='model-request').input;
  const memory=request.input.filter((item:{role:string})=>item.role==='assistant').map((item:{content:string})=>JSON.parse(item.content)).find((item:{kind:string})=>item.kind==='retrieved_memory');
  assert.deepEqual(memory.entries.map((entry:{id:string})=>entry.id),['detailed']);
  assert.equal(await readFile(join(directory,'.project-conversations.json'),'utf8'),conversationBefore);
  const pending=await run({action:'task-resume',id:'followup-task',steps:1});assert.equal(pending.status,'completed',pending.error);const approval=pending.value.task.approval;
  await call('/api/reports/review',{id:approval.id,binding:approval.binding,decision:'approved'});
  const delivered=await run({action:'task-resume',id:'followup-task',steps:2});assert.equal(delivered.status,'completed',delivered.error);assert.equal(delivered.value.task.position,'complete');
  const artifact=JSON.parse(await readFile(join(directory,'.course-reports',delivered.value.task.approval.effect.filename),'utf8'));
  assert.deepEqual(artifact.report,composed.value.task.report);assert.equal(artifact.report.facts[0].amountCents,100000);
  assert.equal(await readFile(join(directory,'.project-conversations.json'),'utf8'),conversationBefore);
 }finally{await server.stop();await rm(directory,{recursive:true,force:true});}
});
