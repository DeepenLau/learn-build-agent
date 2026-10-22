import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { analysisProject } from '../src/lib/project-course/analysis-projects';
import type { ModelRequest } from '../src/lib/execution/types';

test('the learner agent executes model-provided analysis and returns independently checked artifact facts to the same call', async () => {
  const data = { dataset: 'analysis-course-check', rows: [
    { id: 'online-one', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 2900, quantity: 1 },
    { id: 'online-two', month: '2026-10', region: '华东', channel: 'online', product: 'B', amountCents: 4000, quantity: 2 },
    { id: 'offline-noise', month: '2026-10', region: '华东', channel: 'offline', product: 'A', amountCents: 900000, quantity: 1 },
  ] };
  const result = await executeSandbox({ project: analysisProject, input: '分析2026-10华东线上销售额，生成JSON产物', data, budget: { timeMs: 5000, outputChars: 32000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  const expected = { kind: 'regions', rowCount: 2, quantity: 3, groups: [{ region: '华东', amountCents: 6900, rowCount: 2, quantity: 3, rowIds: ['online-one','online-two'] }], status: 'found', amountCents: 6900, rowIds: ['online-one','online-two'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: data.dataset, unit: '分' };
  assert.deepEqual((result.value as { facts: unknown[] }).facts, [expected]);
  const event = result.events!.find(event => event.kind === 'analysis-result'); assert.ok(event, 'actual child runtime must produce the artifact');
  const analysis = event.output as { artifact: { id: string; content: string; sha256: string }; snapshot: { rowCount: number } };
  assert.deepEqual(JSON.parse(analysis.artifact.content), expected); assert.equal(analysis.snapshot.rowCount, 2);
  const requests = result.events!.filter(event => event.kind === 'model-request').map(event => event.input as ModelRequest);
  const receipt = (requests.at(-1)!.input as { type?: string; call_id?: string; output?: string }[]).find(item => item.type === 'function_call_output' && item.call_id === event.callId);
  assert.ok(receipt); const returned = JSON.parse(receipt.output!);
  assert.deepEqual(returned.fact, expected); assert.equal(returned.artifact.id, analysis.artifact.id); assert.equal(returned.artifact.sha256, analysis.artifact.sha256);
});

test('analysis groups permitted rows and independently distinguishes cents, row counts and item quantities', async () => {
  const data = { dataset: 'analysis-groups', rows: [
    { id: 'east-one', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 200, quantity: 5 },
    { id: 'east-two', month: '2026-10', region: '华东', channel: 'online', product: 'B', amountCents: 100, quantity: 2 },
    { id: 'south', month: '2026-10', region: '华南', channel: 'online', product: 'A', amountCents: 700, quantity: 3 },
    { id: 'offline-noise', month: '2026-10', region: '华南', channel: 'offline', product: 'A', amountCents: 900000, quantity: 100 },
  ] };
  const result = await executeSandbox({ project: analysisProject, input: '分析2026-10全部地区线上销售额，生成JSON产物', data, budget: { timeMs: 5000, outputChars: 32000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual((result.value as { facts: unknown[] }).facts[0], { kind: 'regions', status: 'found', amountCents: 1000, rowCount: 3, quantity: 10, rowIds: ['east-one','east-two','south'], groups: [
    { region: '华南', amountCents: 700, rowCount: 1, quantity: 3, rowIds: ['south'] },
    { region: '华东', amountCents: 300, rowCount: 2, quantity: 7, rowIds: ['east-one','east-two'] },
  ], filters: { month: '2026-10', channel: 'online' }, dataset: data.dataset, unit: '分' });
});


test('analysis refuses well-shaped invented money, quantities and source ids and reports ordinary stderr separately', async () => {
  const variants = ['analysis-wrong-amount', 'analysis-wrong-quantity', 'analysis-wrong-source', 'analysis-missing-field'] as const;
  for (const scenario of variants) {
    const result = await executeSandbox({ project: analysisProject, input: '分析2026-10华东线上销售额', scenario, budget: { timeMs: 5000, outputChars: 32000 } }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'completed', result.error);
    assert.deepEqual((result.value as { facts: unknown[] }).facts, [], scenario);
    assert.deepEqual((result.value as { errors: unknown[] }).errors, [{ callId: 'analysis_call', code: 'analysis_validation' }], scenario);
    assert.equal(result.events!.filter(event => event.kind === 'analysis-result').length, 1);
  }
  const result = await executeSandbox({ project: analysisProject, input: '分析2026-10华东线上销售额', scenario: 'analysis-log', budget: { timeMs: 5000, outputChars: 32000 } }, { simulatedModel: (request, context) => simulateProjectModel(request, context, 'analysis-log') });
  assert.equal(result.status, 'completed', result.error);
  assert.equal((result.value as { facts: unknown[] }).facts.length, 1);
  assert.ok(result.events!.some(event => event.kind === 'analysis-log' && JSON.stringify(event.output).includes('这是一条日志')));
});

import { createModelHandler } from '../src/lib/models/client';
import { handleModelRequest } from '../src/lib/models/server';
import { projectModelBudget, projectModelTarget } from '../src/lib/models/project';
import { simulatedAnalysisCode } from '../src/lib/execution/analysis-simulation';

test('real mode sends SDK-produced code through the same analysis boundary and returns its actual receipt without simulation fallback', async () => {
  const config={provider:'openai' as const,apiKey:'synthetic-analysis-sdk-secret',model:'fixture-model'};
  let calls=0;
  const model=createModelHandler(config,projectModelTarget,projectModelBudget,(_url,init)=>handleModelRequest(new Request('http://localhost/api/model',{method:'POST',headers:{'content-type':'application/json'},body:String(init?.body)}),async(_url,init)=>{
    calls++;
    const request=JSON.parse(String(init?.body));
    let output:unknown[];
    if(calls===1) output=[{type:'function_call',call_id:'sdk-analysis-call',name:'analyze_sales',arguments:JSON.stringify({filters:{month:'2026-10',channel:'online'},code:simulatedAnalysisCode.replaceAll('grouped','buckets')})}];
    else {
      const receipt=request.input.find((item:{type?:string;call_id?:string})=>item.type==='function_call_output'&&item.call_id==='sdk-analysis-call');assert.ok(receipt);
      const result=JSON.parse(receipt.output);assert.equal(result.fact.amountCents,12345);assert.ok(result.artifact.sha256);
      output=[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({answer:'供应商传输夹具按实际分析回执作答',facts:[result.fact],errors:[]})}]}];
    }
    const text=calls===1?'':(output[0] as {content:{text:string}[]}).content[0].text;
    const delta=text?'data: '+JSON.stringify({type:'response.output_text.delta',delta:text})+'\n\n':'';
    return new Response(delta+'data: '+JSON.stringify({type:'response.completed',response:{status:'completed',output,usage:{output_tokens:40}}})+'\n\n',{headers:{'content-type':'text/event-stream'}});
  }));
  const result=await executeSandbox({project:analysisProject,mode:'real',input:'汇总这份授权数据',data:{dataset:'sdk-data',rows:[{id:'sdk-new',month:'2026-10',region:'华北',channel:'online',product:'X',amountCents:12345,quantity:7}]},budget:projectModelBudget},{model,simulatedModel:async()=>{throw new Error('unexpected simulation');}});
  assert.equal(result.status,'completed',result.error);assert.equal(calls,2);
  assert.ok(result.events?.some(event=>event.kind==='analysis-result'&&event.callId==='sdk-analysis-call'));
  assert.equal(JSON.stringify(result).includes(config.apiKey),false);
});
