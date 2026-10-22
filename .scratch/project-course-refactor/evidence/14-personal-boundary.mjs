import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
const directory = process.argv[2];
const policy = join(directory, 'project/src/context-policy.ts');
const original = await readFile(policy, 'utf8');
assert.match(original, /maxHistoryTurns: 2/);
await writeFile(policy, original.replace('maxHistoryTurns: 2', 'maxHistoryTurns: 0'));
const child = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
try {
  const url = await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('startup timeout')), 10000); child.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolve(match[0]); } }); child.once('exit', code => { clearTimeout(timer); reject(new Error('server exit '+code)); }); });
  const session = await fetch(url+'/api/conversations').then(r=>r.json());
  const conversationId = session.record.selected;
  const data = { dataset: 'personal-export-check', rows: [{ id:'sep-source', month:'2026-09', region:'华东', channel:'online', amountCents:11, quantity:1, product:'A' }, { id:'oct-source', month:'2026-10', region:'华东', channel:'online', amountCents:15, quantity:1, product:'A' }] };
  const results = [];
  async function run(runId,input,fixture=data) { const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId,input,data:fixture,conversationId})});assert.equal(response.status,200);const result=await response.json();assert.equal(result.status,'completed',result.error);results.push({runId,input,status:result.status,value:result.value,toolCalls:result.events.filter(e=>e.kind==='tool-call').length,firstInput:result.events.find(e=>e.kind==='model-request')?.input.input});return result; }
  await run('known','2026-09 华东线上销售额');
  const failed=await run('unavailable','2026-10 华北线上销售额',{dataset:'unavailable',rows:[],readError:true});assert.deepEqual(failed.value.facts,[]);assert.equal(failed.value.errors[0].code,'data_unavailable');
  const uncertain=await run('uncertain','那上个月呢？');assert.deepEqual(uncertain.value.facts,[]);assert.ok(!uncertain.events.some(e=>e.kind==='tool-call'));
  await run('explicit','2026-10 华东线上销售额');
  const resumed=await run('resumed','那上个月呢？');assert.equal(resumed.value.facts[0].amountCents,11);assert.deepEqual(resumed.value.facts[0].rowIds,['sep-source']);
  const proof={directory,configurationEdit:{file:'project/src/context-policy.ts',from:2,to:0},results};
  await writeFile('/tmp/project-course-14-personal-boundary.json',JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(results.map(({runId,status,toolCalls,value})=>({runId,status,toolCalls,value}))));
} finally { child.kill('SIGTERM'); await new Promise(resolve=>child.once('exit',resolve)); await writeFile(policy,original); }
