import assert from 'node:assert/strict';
import test from 'node:test';
import { createModelHandler } from '../src/lib/models/client';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { ModelError } from '../src/lib/models/config';

for(const provider of ['openai','deepseek'] as const) test(`${provider}: run snapshots config, reserves remaining tokens before dispatch and stops without fallback`,async()=>{
  const config={provider,apiKey:'test-credential-sentinel',model:provider==='openai'?'gpt-6-luna':'deepseek-flash'};
  const bodies: Record<string,unknown>[]=[];
  const handler=createModelHandler(config,'0.3',{maxRequests:2,maxOutputTokens:10},async(_url,init)=>{
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({output_text:'ok',output:[],usage:{output_tokens:Math.min(7,JSON.parse(String(init?.body)).request.max_output_tokens)}});
  });
  config.apiKey='changed-secret';
  const context={signal:new AbortController().signal,onDelta:()=>{}};
  await handler({input:'x',max_output_tokens:100},context);
  await handler({input:'y'},context);
  assert.equal(bodies[0].apiKey,'test-credential-sentinel');
  assert.equal((bodies[0].request as {max_output_tokens:number}).max_output_tokens,10);
  assert.equal((bodies[1].request as {max_output_tokens:number}).max_output_tokens,3);
  await assert.rejects(handler({input:'z'},context),/budget/);
  assert.equal(bodies.length,2);
});
test('safe model failure categories survive sandbox while arbitrary errors are redacted',async()=>{
  for(const error of [new ModelError('rate_limit'),new Error('private-secret')]) {
    const result=await executeSandbox({code:'return await course.model({input:"x"})',mode:'real'},{model:async()=>{throw error;}});
    assert.equal(result.status,'failed');
    assert.match(result.error!,error instanceof ModelError?/rate_limit/:/upstream/);
    assert.doesNotMatch(JSON.stringify(result),/private-secret/);
  }
});
test('real execution constrains requested output before calling a model',async()=>{
  const limits:number[]=[];
  const result=await executeSandbox({code:'await course.model({input:"a",max_output_tokens:100});await course.model({input:"b"});',mode:'real',budget:{maxOutputTokens:10}},{model:async(req)=>{limits.push(req.max_output_tokens!);return {output_text:'ok',output:[],usage:{output_tokens:7}};}});
  assert.deepEqual(limits,[10,3]);assert.equal(result.status,'limited');
});

test('a trusted model budget failure remains a sticky execution limit even when guest catches it',async()=>{
  let calls=0;
  const result=await executeSandbox({mode:'real',code:'try { await course.model({input:"a"}); } catch {} try { await course.model({input:"b"}); } catch {} return "forged";'},{model:async()=>{calls++;throw new ModelError('budget');}});
  assert.equal(result.status,'limited');assert.equal(calls,1);assert.ok(!result.events?.some(event=>event.kind==='final'));
});
