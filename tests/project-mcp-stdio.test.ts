import assert from 'node:assert/strict';
import test from 'node:test';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, writeFile, readFile, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createProjectArchive } from '../src/lib/project-course/export';
import { mcpProbeProject, mcpProbeData } from './mcp-fixtures';

test('an exported project uses actual SDK stdio initialization, discovery, query and close',async()=>{
  const directory=await mkdtemp(join(tmpdir(),'mcp-stdio-'));
  await writeFile(join(directory,'project.tar'),await createProjectArchive(mcpProbeProject));execFileSync('tar',['-xf','project.tar'],{cwd:directory});
  const install=spawn('pnpm',['install','--ignore-scripts','--offline'],{cwd:directory,stdio:'ignore'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);
  const probe=join(directory,'process-probe.jsonl');
  for(const [name,kind] of [['mcp-server.mjs','service'],['mcp-query-worker.mjs','query']]) {
    const path=join(directory,name),code=await readFile(path,'utf8');
    const prefix=`import {appendFileSync as probeWrite} from 'node:fs'; probeWrite(${JSON.stringify(probe)},JSON.stringify({kind:${JSON.stringify(kind)},pid:process.pid,snapshot:process.argv[2],keys:Object.keys(process.env).sort(),hasSyntheticSecret:!!process.env.MCP_TEST_SECRET})+'\\n');\n`;
    await writeFile(path,prefix+code);
  }
  const server=spawn(process.execPath,['server.mjs'],{cwd:directory,env:{NODE_ENV:'test',PORT:'0',HOME:process.env.HOME,PATH:process.env.PATH,MCP_TEST_SECRET:'synthetic-do-not-forward',OPENAI_API_KEY:'synthetic-not-a-credential'},stdio:['ignore','pipe','pipe']});
  try {
    const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('server startup timeout')),10000);server.stdout.on('data',chunk=>{const value=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(value){clearTimeout(timer);resolve(value[0]);}});server.once('exit',()=>{clearTimeout(timer);reject(new Error('server exited'));});});
    const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'mcp-probe',input:'probe',data:mcpProbeData})});
    const result=await response.json();assert.equal(result.status,'completed',result.error);
    assert.equal(result.value.initialized.transport,'stdio');assert.equal(result.value.result.structuredContent.amountCents,7100);assert.equal(result.value.closed.closed,true);
    assert.ok(result.events.some((event:{kind:string;output?:{transport?:string}})=>event.kind==='mcp-message'&&event.output?.transport==='stdio'));
    const entries=async()=>String(await readFile(probe,'utf8')).trim().split('\n').map(line=>JSON.parse(line));
    const first=await entries();assert.ok(first.some(item=>item.kind==='service'&&item.keys.includes('HOME')));
    assert.ok(first.every(item=>!item.hasSyntheticSecret&&!item.keys.includes('OPENAI_API_KEY')));
    assert.ok(first.filter(item=>item.kind==='query').every(item=>item.keys.every((key:string)=>key==='__CF_USER_TEXT_ENCODING')));
    for(const item of first){assert.throws(()=>process.kill(item.pid,0));if(item.snapshot)await assert.rejects(access(item.snapshot));}
    const source=join(directory,'project/src/mcp-service.ts'),original=await readFile(source,'utf8');
    await writeFile(source,original.replace('execute:(args)=>querySales(data,querySchema.parse(args))','execute:(args)=>{while(true){}}'));
    const pending=fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'mcp-stop',input:'probe'})}).then(value=>value.json());
    const deadline=Date.now()+8000;
    while((await entries()).length<first.length+3){assert.ok(Date.now()<deadline,'query process did not start');await new Promise(resolve=>setTimeout(resolve,30));}
    await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal((await fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'mcp-stop'})})).status,200);
    assert.equal((await pending).status,'stopped');
    for(const item of await entries()){assert.throws(()=>process.kill(item.pid,0));if(item.snapshot)await assert.rejects(access(item.snapshot));}
    const timeout=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'mcp-timeout',input:'probe'})}).then(value=>value.json());
    assert.ok(['failed','limited'].includes(timeout.status),timeout.error);if(timeout.status==='failed')assert.match(timeout.error,/mcp_timeout/);assert.ok(!timeout.events.some((event:{kind:string})=>event.kind==='final'));
    for(const item of await entries()){assert.throws(()=>process.kill(item.pid,0));if(item.snapshot)await assert.rejects(access(item.snapshot));}
    await writeFile(source,original);
    const rerun=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'mcp-rerun',input:'probe',data:mcpProbeData})}).then(value=>value.json());
    assert.equal(rerun.status,'completed',rerun.error);assert.equal(rerun.value.result.structuredContent.amountCents,7100);
  }finally{if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
});
