import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

test('records actual model and multiple tool calls with associated results and snapshot source lines', async () => {
  const result = await executeSandbox({ runId: 'trace-case', code: `interface Answer {\n  total: number;\n}\nconst response = await course.model({input: 'query'});\nconst results = await Promise.all(response.output.map(async call => course.tool(call.name, JSON.parse(call.arguments), call.call_id)));\nreturn results;`, simulation: { modelResponses: [{ response: { output_text: '', output: [{ type: 'function_call', call_id: 'east', name: 'echo', arguments: '{"region":"华东"}' }, { type: 'function_call', call_id: 'south', name: 'echo', arguments: '{"region":"华南"}' }] } }], tools: { echo: { kind: 'echo' } } } });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, [{region:'华东'}, {region:'华南'}]);
  assert.equal(result.events?.find(e=>e.kind==='model-request')?.source?.line, 4);
  assert.deepEqual(result.events?.filter(e=>e.kind==='tool-result').map(e=>e.callId), ['east', 'south']);
});

test('stream preserves real partial text and fails without final success', async () => {
  const result=await executeSandbox({code:'let text=""; for await (const delta of course.stream({input:"hello"})) { text += delta; console.log(delta); } return text;', simulation:{modelResponses:[{deltas:['华东','销售额','1800元'],error:'stream_interrupted',failAfterChunks:2,delayMs:1}]}});
  assert.equal(result.status,'failed'); assert.equal(result.outputText,'华东销售额'); assert.deepEqual(result.logs,['华东','销售额']); assert.ok(!result.events?.some(e=>e.kind==='final'));
});

test('caught budget errors cannot resume dispatch and pending cancellation retains events', async () => {
  const fixture={modelResponses:[{response:{output_text:'ok',output:[]},delayMs:1},{response:{output_text:'later',output:[]},delayMs:1}]};
  const limited=await executeSandbox({code:'for(let i=0;i<20;i++) { try { await course.model({input:"x"}); } catch {} } return "forged";',simulation:fixture,budget:{maxRequests:1}});
  assert.equal(limited.status,'limited'); assert.equal(limited.events?.filter(e=>e.kind==='model-request').length,1);
  const controller=new AbortController();
  const cancelled=await executeSandbox({code:'for await (const x of course.stream({input:"x"})) console.log(x);',simulation:{modelResponses:[{deltas:['first','second','third'],delayMs:5}]}},{signal:controller.signal,onEvent:event=>{if(event.kind==='text-delta')controller.abort();}});
  assert.equal(cancelled.status,'stopped');assert.equal(cancelled.outputText,'first');assert.ok(!cancelled.events?.some(e=>e.kind==='final'));
});

test('budgets stop steps, token output, never-resolving promises and infinite microtasks', async () => {
  const common={simulation:{modelResponses:[{response:{output_text:'long-output',output:[]},delayMs:1}],tools:{echo:{kind:'echo' as const}}}};
  const steps=await executeSandbox({...common,code:'await course.tool("echo",{});await course.tool("echo",{});',budget:{maxSteps:1}});assert.equal(steps.status,'limited');
  const tokens=await executeSandbox({...common,code:'await course.model({input:"x"});',budget:{maxOutputTokens:2}});assert.equal(tokens.status,'limited');
  for(const code of ['await new Promise(()=>{});','while(true) await Promise.resolve();']) assert.equal((await executeSandbox({code,budget:{timeMs:40}})).status,'limited');
});

test('function arguments and authoritative usage obey token budgets', async () => {
  for(const response of [
    {output_text:'',output:[{type:'function_call',call_id:'a',name:'echo',arguments:'{"value":"long generated arguments"}'}]},
    {output_text:'ok',output:[],usage:{output_tokens:100}},
  ]) {
    const result=await executeSandbox({code:'return await course.model({input:"x"});',budget:{maxOutputTokens:10},simulation:{modelResponses:[{response,delayMs:1}]}});
    assert.equal(result.status,'limited');assert.equal(result.events?.filter(e=>e.kind==='model-response').length,0);
  }
});

test('breaking a stream cancels that request before later work and emits no extra text', async () => {
  const result=await executeSandbox({code:'for await (const delta of course.stream({input:"x"})) { console.log(delta); break; } await course.tool("wait",{}); return "done";',simulation:{modelResponses:[{deltas:['first','second','third'],delayMs:10}],tools:{wait:{kind:'echo',delayMs:60}}}});
  assert.equal(result.status,'completed');assert.equal(result.outputText,'first');assert.deepEqual(result.logs,['first']);
});

test('trace capacity is a sticky limit, never silent successful truncation', async () => {
  const result=await executeSandbox({code:'return await course.model({input:"x",stream:true});',budget:{timeMs:3000},simulation:{modelResponses:[{deltas:Array(530).fill('x'),delayMs:0}]}});
  assert.equal(result.status,'limited');assert.match(result.error!,/事件/);
  assert.ok(result.events!.length<=512);assert.equal(result.outputText,result.events!.filter(e=>e.kind==='text-delta').map(e=>e.output).join(''));
});

test('cancellation racing with completion leaves one terminal result and rejects late callbacks', async () => {
  const controller=new AbortController();const observed:string[]=[];
  const result=await executeSandbox({code:'return await course.tool("echo",{ok:true});',simulation:{modelResponses:[],tools:{echo:{kind:'echo',delayMs:1}}}},{signal:controller.signal,onEvent:event=>{observed.push(event.id);if(event.kind==='tool-result')controller.abort();}});
  assert.equal(result.status,'stopped');const count=observed.length;
  await new Promise(resolve=>setTimeout(resolve,20));assert.equal(observed.length,count);
  assert.equal((await executeSandbox({code:'return 7'})).value,7);
});

test('closing a real-mode stream aborts its host request and never exposes raw handler errors', async () => {
  let aborted=false;
  const response=await executeSandbox({mode:'real',code:'for await(const text of course.stream({input:"x"})) { break; } await course.tool("wait",{});return "done";',simulation:{modelResponses:[],tools:{wait:{kind:'echo',delayMs:10}}}},{model:async (_input,{signal,onDelta})=>{onDelta('first');await new Promise<void>((resolve,reject)=>{signal.addEventListener('abort',()=>{aborted=true;reject(new Error('credential-sentinel'));},{once:true});});return {output_text:'unreachable',output:[]};}});
  assert.equal(response.status,'completed');assert.equal(aborted,true);assert.doesNotMatch(JSON.stringify(response),/credential-sentinel/);
});

test('tool dispatch only accepts explicitly configured own names', async () => {
  const result=await executeSandbox({code:'return await course.tool("constructor",{});',simulation:{modelResponses:[],tools:{echo:{kind:'echo'}}}});
  assert.equal(result.status,'failed');assert.match(result.error!,/unknown_tool/);
});
