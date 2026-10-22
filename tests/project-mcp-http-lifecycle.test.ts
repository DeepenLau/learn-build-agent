import assert from 'node:assert/strict';
import test from 'node:test';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,readFile,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createProjectArchive} from '../src/lib/project-course/export';
import {httpProbeProject} from './mcp-http-fixtures';
import {mcpProbeData} from './mcp-fixtures';

test('actual HTTP cancellation and timeout stop the executing isolated query and release service ports without forwarding credentials',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'mcp-http-lifecycle-'));
 await writeFile(join(directory,'project.tar'),await createProjectArchive(httpProbeProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
 const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'ignore'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
 const probe=join(directory,'process-probe.jsonl');
 for(const [name,kind] of [['mcp-http-server.mjs','service'],['mcp-query-worker.mjs','query']]){
  const path=join(directory,name);let code=await readFile(path,'utf8');
  const prefix=`import {appendFileSync as probeWrite} from 'node:fs';\nconst probe=(value)=>probeWrite(${JSON.stringify(probe)},JSON.stringify(value)+'\\n');\nprobe({kind:${JSON.stringify(kind)},pid:process.pid,snapshot:process.argv[2],keys:Object.keys(process.env).sort(),secretPresent:!!process.env.MCP_TEST_SECRET||!!process.env.OPENAI_API_KEY});\n`;
  if(kind==='query')code=code.replace('mcpQuery: true','mcpQuery: true, onEvent: event => { if(event.kind===\'log\'&&JSON.stringify(event.output).includes(\'query-entered\'))probe({kind:\'query-entered\',pid:process.pid}); }');
  if(kind==='service')code=`const originalSend=process.send.bind(process);process.send=(value,...args)=>{if(value.type==='ready')probe({kind:'ready',pid:process.pid,url:value.url,credentialPresent:typeof value.credential==='string'});return originalSend(value,...args);};\n`+code;
  await writeFile(path,prefix+code);
 }
 const source=join(directory,'project/src/mcp-service.ts'),original=await readFile(source,'utf8');
 const slow=original.replace('execute:(args)=>querySales(data,querySchema.parse(args))',"execute:(args)=>{console.log('query-entered');while(true){}}");assert.notEqual(slow,original);await writeFile(source,slow);
 const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0',MCP_TEST_SECRET:'synthetic-do-not-forward',OPENAI_API_KEY:'synthetic-not-live'},stdio:['ignore','pipe','pipe']});
 try{
  const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('startup timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
  const entries=async()=>{try{return String(await readFile(probe,'utf8')).trim().split('\n').map(line=>JSON.parse(line));}catch{return [];}};
  const run=(id:string)=>fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:id,input:'probe',data:mcpProbeData})}).then(response=>response.json());
  const pending=run('http-stop');const deadline=Date.now()+8000;
  while(!(await entries()).some(item=>item.kind==='query-entered')){assert.ok(Date.now()<deadline,'query did not enter');await new Promise(resolve=>setTimeout(resolve,30));}
  const stop=await fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'http-stop'})});assert.equal(stop.status,200);const stopped=await pending;assert.equal(stopped.status,'stopped');assert.ok(!stopped.events.some((event:{kind:string})=>event.kind==='final'));
  async function verifyClosed(){
   const values=await entries();assert.ok(values.some(item=>item.kind==='ready'&&item.credentialPresent));
   for(const item of values){if(item.pid)assert.throws(()=>process.kill(item.pid,0));if(item.snapshot)await assert.rejects(access(item.snapshot));if(item.url)await assert.rejects(fetch(item.url));if(item.keys)assert.ok(!item.secretPresent&&item.keys.every((key:string)=>key==='__CF_USER_TEXT_ENCODING'));}
  }
  await verifyClosed();
  const timeout=await run('http-timeout');assert.ok(['failed','limited'].includes(timeout.status),timeout.error);if(timeout.status==='failed')assert.match(timeout.error,/mcp_timeout/);assert.ok(!timeout.events.some((event:{kind:string})=>event.kind==='final'));await verifyClosed();
  const entered=(await entries()).filter(item=>item.kind==='query-entered');assert.equal(entered.length,2);
  await writeFile(source,original);const rerun=await run('http-rerun');assert.equal(rerun.status,'completed',rerun.error);assert.equal(rerun.value.result.structuredContent.amountCents,7100);await verifyClosed();
  assert.ok(!JSON.stringify([stopped,timeout,rerun]).includes('synthetic-do-not-forward'));
 }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
});
