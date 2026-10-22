import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build } from 'esbuild';
import { createProjectArchive } from '../src/lib/project-course/export';
import { structuredAnswerProject } from '../src/lib/project-course/structured';

async function main() {
  for (const provider of ['openai','deepseek']) {
    const directory = await mkdtemp(join(tmpdir(), `project-model-${provider}-`));
    const key = `synthetic-${provider}-process-key`;
    const archive = process.argv[2] ? await readFile(process.argv[2]) : await createProjectArchive(structuredAnswerProject);
    assert.equal(archive.includes(Buffer.from(key)), false);
    await writeFile(join(directory, 'project.tar'), archive); execFileSync('tar', ['-xf','project.tar'], { cwd: directory });
    const install = spawn('pnpm',['install','--ignore-scripts'], { cwd: directory, stdio: 'inherit' });
    assert.equal(await new Promise(resolve => install.once('exit',resolve)), 0);
    await build({ entryPoints:['tests/model-fixture.ts'], outfile:join(directory,'fixture.mjs'), bundle:true, platform:'node', format:'esm' });
    const worker = await readFile(join(directory,'worker.mjs'),'utf8');
    await writeFile(join(directory,'worker.mjs'), `if (process.env.OPENAI_API_KEY || process.env.DEEPSEEK_API_KEY) throw new Error('credential environment reached worker');\n` + worker);
    await writeFile(join(directory,'.env'), `MODEL_PROVIDER=${provider}\nMODEL_NAME=fixture-model\n${provider === 'openai' ? 'OPENAI_API_KEY' : 'DEEPSEEK_API_KEY'}=${key}\n`);
    await writeFile(join(directory,'fixture-server.mjs'), `import {createStandaloneServer} from './server.mjs';\nimport {createModelFixture} from './fixture.mjs';\nimport {writeFileSync} from 'node:fs';\nconst fixture=createModelFixture(${JSON.stringify(key)},()=>writeFileSync('fixture-counts.json',JSON.stringify(fixture.stats)));\nconst transport=fixture.transport;\nwriteFileSync('fixture-counts.json',JSON.stringify(fixture.stats));\nconst server=createStandaloneServer({transport});\nserver.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port));\nprocess.on('SIGTERM',()=>server.close());\n`);
    const server=spawn(process.execPath,['--env-file=.env','fixture-server.mjs'], {cwd:directory,env:{NODE_ENV:'test'},stdio:['ignore','pipe','pipe']});
    server.stderr.on('data',chunk=>process.stderr.write(chunk));
    try {
      const url=await new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('start timeout')),10000);server.stdout.on('data',chunk=>{const match=String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});server.once('exit',code=>{clearTimeout(timer);reject(new Error('server exit '+code));});});
      const counts=async()=>JSON.parse(await readFile(join(directory,'fixture-counts.json'),'utf8'));
      const configuration=await (await fetch(url+'/api/model-config')).json();
      assert.deepEqual(configuration,{configured:true,identity:{provider,model:'fixture-model'}});assert.equal((await counts()).calls,0);
      const run=async(id:string,input:string,mode='real')=>{const response=await fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:id,input,mode})});assert.equal(response.status,200);return response.json();};
      const simulated=await run('sim',JSON.stringify({region:'模拟',amountCents:1,source:'fixture'}),'simulated');assert.equal(simulated.status,'completed');assert.equal((await counts()).calls,0);
      const complete=await run('real',JSON.stringify({region:'用户输入',amountCents:47000,source:'given'}));
      assert.equal(complete.status,'completed',complete.error);assert.deepEqual(complete.value.answer,{region:`${provider} fixture`,amountCents:47001,source:'fixture-[密钥已移除]'});
      assert.equal(complete.projectSnapshot.mode,'real');assert.equal(complete.projectSnapshot.model.provider,provider);assert.equal(JSON.stringify(complete).includes(key),false);
      const model=complete.events.find((event:{kind:string})=>event.kind==='model-response');assert.equal(model.output.usage.input_tokens,12);assert.equal(model.output.usage.output_tokens_details.reasoning_tokens,4);
      for (const [marker,code] of [['fail-auth','authentication'],['fail-permission','permission'],['fail-balance','balance'],['fail-limit','rate_limit'],['fail-timeout','timeout'],['fail-network','network'],['fail-format','response_format'],['fail-cut','stream_interrupted']]) {
        const before=(await counts()).calls;const result=await run(marker,JSON.stringify({region:marker,amountCents:1,source:'fixture'}));
        assert.equal(result.status,'failed');assert.ok(result.error.includes(code),result.error);assert.equal((await counts()).calls,before+1);assert.equal(JSON.stringify(result).includes(key),false);assert.equal(result.projectSnapshot.mode,'real');
      }
      const beforeStop = await counts();
      const pending = fetch(url+'/api/run',{method:'POST',headers:{'content-type':'application/json',accept:'application/x-ndjson'},body:JSON.stringify({runId:'held',input:JSON.stringify({region:'hold',amountCents:1,source:'fixture'}),mode:'real'})});
      const heldResponse = await pending; const reader = heldResponse.body!.getReader(); const decoder = new TextDecoder(); let content = '';
      while (!content.includes('text-delta')) { const part = await reader.read(); assert.equal(part.done,false,'stream ended before first delta'); content += decoder.decode(part.value); }
      await fetch(url+'/api/stop',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({runId:'held'})});
      for (;;) {const part=await reader.read();if(part.done)break;content+=decoder.decode(part.value);}
      const terminal=content.trim().split('\n').map(line=>JSON.parse(line)).find(item=>item.type==='result').result;
      assert.equal(terminal.status,'stopped'); assert.ok(terminal.outputText.length); assert.equal(terminal.events.some((event:{kind:string})=>event.kind==='model-response'||event.kind==='final'),false);
      await new Promise(resolve=>setTimeout(resolve,150));
      assert.equal((await counts()).aborted,beforeStop.aborted+1,'stop reaches upstream transport');
      assert.equal((await counts()).calls,beforeStop.calls+1,'stop causes no late request');
      const rerun=await run('after-stop',JSON.stringify({region:'new input',amountCents:2,source:'fixture'})); assert.equal(rerun.status,'completed',rerun.error);
      await writeFile(join(directory,'project/src/main.ts'), `export async function run(input,adapters){ const first=await adapters.model({input:'tool probe',tools:[{type:'function',name:'lookup',parameters:{type:'object',properties:{}}}],max_output_tokens:512}); const next=await adapters.model({input:[...first.output,{type:'function_call_output',call_id:'call_fixture',output:'receipt'}],max_output_tokens:512}); return {text:next.output_text,process:typeof process,network:typeof fetch}; }`);
      const context=await run('context','context');assert.equal(context.status,'completed',context.error);assert.deepEqual(context.value,{text:'context paired',process:'undefined',network:'undefined'});assert.equal(JSON.stringify(context).includes(key),false);
      console.log(JSON.stringify({provider,directory,configurationRequests:0,realMode:'SDK transport fixture only',calls:(await counts()).calls,context:'paired',childEnvironment:'no credentials',export:'no credential',errors:'eight safe categories',stop:'upstream aborted; no late completion; rerun completed'},null,2));
    } finally {if(server.exitCode===null&&server.signalCode===null){server.kill('SIGTERM');await new Promise(resolve=>server.once('exit',resolve));}}
  }
}
void main().catch(error=>{console.error(error);process.exitCode=1;});
