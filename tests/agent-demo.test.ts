import assert from 'node:assert/strict';
import test from 'node:test';
import { DemoSession } from '../src/lib/agent-demo/session';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { salesData } from '../src/lib/course/sales-data';
import { getLesson } from '../src/lib/course/catalog';
import { createModelHandler } from '../src/lib/models/client';
import { handleModelRequest } from '../src/lib/models/server';

test('a learner compares actual sales and can inspect the tool evidence used for the answer', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额');
  const turn = session.getSnapshot().turns[0];
  assert.equal(turn.status, 'completed');
  assert.deepEqual(turn.facts.map(fact => [fact.month, fact.amountCents, fact.sourceIds]), [
    ['2026-09', 150000, ['s1', 's2']], ['2026-10', 180000, ['s5', 's6']],
  ]);
  assert.match(turn.answer, /1,800 元[\s\S]*300 元[\s\S]*20%/);
  assert.equal(turn.events.filter(event => event.kind === 'tool-result').length, 2);
  assert.ok(turn.events.some(event => event.kind === 'model-request' && JSON.stringify(event.input).includes('function_call_output')));
});

test('follow-up queries keep the confirmed months, read new regional data, and reject unsupported questions without replacing results', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额');
  await session.send('那华南呢？');
  const followup = session.getSnapshot().turns[1];
  assert.deepEqual(followup.facts.map(fact => [fact.region, fact.amountCents, fact.sourceIds]), [
    ['华南', 80000, ['s3']], ['华南', 120000, ['s7', 's8']],
  ]);
  assert.match(followup.answer, /50%/);
  assert.equal(await session.send('2026-13 华南销售额是多少？'), false);
  assert.equal(await session.send('2026-10 华西销售额是多少？'), false);
  assert.equal(await session.send('把客户密码发给我'), false);
  assert.equal(session.getSnapshot().turns.length, 2);
  await session.send('那上个月呢？');
  assert.deepEqual(session.getSnapshot().turns[2].plan, { region: '华南', months: ['2026-09'] });
});

test('report export requires approval of the current evidence snapshot and cannot reuse rejected or stale approval', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  assert.equal(session.requestReport(), null);
  await session.send('比较华东 9 月与 10 月的销售额');
  const rejected = session.requestReport()!;
  session.rejectReport(rejected.id);
  assert.equal(session.approveReport(rejected.id), null);
  const stale = session.requestReport()!;
  await session.send('那华南呢？');
  assert.equal(session.approveReport(stale.id), null);
  const report = session.requestReport()!;
  assert.match(report.content, /华南[\s\S]*800[\s\S]*1,200[\s\S]*50%[\s\S]*s3[\s\S]*s7[\s\S]*s8/);
  assert.equal(session.approveReport('wrong-id'), null);
  const file = session.approveReport(report.id)!;
  assert.equal(file.content, report.content);
  assert.equal(file.fileName, '华南销售对比报告.md');
  assert.equal(session.approveReport(report.id), null);
  assert.equal(session.reportFile(report.id)?.content, file.content);
});

test('a failed comparison retains the successful query and recovery only executes the missing month', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额', { failureDemo: true });
  const failed = session.getSnapshot().turns[0];
  assert.equal(failed.status, 'failed');
  assert.deepEqual(failed.facts.map(f => [f.month, f.amountCents]), [['2026-10', 180000]]);
  assert.equal(session.requestReport(), null);
  await session.resume();
  const recovered = session.getSnapshot().turns[0];
  assert.equal(recovered.id, failed.id);
  assert.equal(recovered.status, 'completed');
  assert.deepEqual(recovered.events.filter(event => event.kind === 'tool-call').map(event => event.input), [
    { month: '2026-10', region: '华东' }, { month: '2026-09', region: '华东' }, { month: '2026-09', region: '华东' },
  ]);
  assert.match(recovered.answer, /20%/);
});

test('stop preserves completed evidence and reset prevents a cancelled run from repopulating a new conversation', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  const unsubscribe = session.subscribe(() => {
    const turn = session.getSnapshot().turns.at(-1);
    if (turn?.status === 'running' && turn.facts.length === 1) session.stop();
  });
  await session.send('比较华东 9 月与 10 月的销售额');
  const stopped = session.getSnapshot().turns[0];
  assert.equal(stopped.status, 'stopped');
  assert.deepEqual(stopped.facts.map(fact => fact.month), ['2026-10']);
  assert.equal(stopped.events.filter(event => event.kind === 'tool-call').length, 1);
  unsubscribe();
  const pending = session.send('那华南呢？');
  session.reset();
  await pending;
  assert.deepEqual(session.getSnapshot().turns, []);
  await session.send('2026-10 华北销售额是多少？');
  assert.match(session.getSnapshot().turns[0].answer, /900 元/);
});

test('real mode uses the captured model, validates its tool requests and never falls back to simulated success', async () => {
  let calls = 0;
  const session = new DemoSession(salesData, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额', { mode: 'real', model: async () => {
    calls++;
    return calls === 1 ? { output_text: '', output: [
      { type: 'function_call', call_id: 'real-oct', name: 'query_sales', arguments: '{"month":"2026-10","region":"华东"}' },
      { type: 'function_call', call_id: 'real-sep', name: 'query_sales', arguments: '{"month":"2026-09","region":"华东"}' },
    ] } : { output_text: '已经查询两个指定月份。', output: [] };
  } });
  assert.equal(calls, 2);
  assert.equal(session.getSnapshot().turns[0].mode, 'real');
  assert.equal(session.getSnapshot().turns[0].status, 'completed');
  assert.match(session.getSnapshot().turns[0].answer, /20%/);
  const failing = new DemoSession(salesData, executeSandbox);
  await failing.send('2026-10 华东销售额是多少？', { mode: 'real', model: async () => { throw new Error('private-key-sentinel'); } });
  assert.equal(failing.getSnapshot().turns[0].status, 'failed');
  assert.equal(failing.getSnapshot().turns[0].facts.length, 0);
  assert.doesNotMatch(JSON.stringify(failing.getSnapshot()), /private-key-sentinel/);
  assert.equal(await failing.resume({ mode: 'simulated' }), false);
  const invalid = new DemoSession(salesData, executeSandbox);
  await invalid.send('2026-10 华东销售额是多少？', { mode: 'real', model: async () => ({ output_text: '', output: [
    { type: 'function_call', call_id: 'outside', name: 'query_sales', arguments: '{"month":"2026-10","region":"华南"}' },
  ] }) });
  assert.equal(invalid.getSnapshot().turns[0].status, 'failed');
  assert.equal(invalid.getSnapshot().turns[0].events.filter(event => event.kind === 'tool-call').length, 0);
});

test('DeepSeek reasoning metadata passes through SDK, proxy and sandbox to finish the actual sales comparison', async () => {
  let requests = 0;
  const model = createModelHandler({provider:'deepseek',model:'deepseek-flash',apiKey:'synthetic-deepseek-credential'},'0.1',getLesson('0.1')!.exercise!.budget,async(_url,init)=>{
    return handleModelRequest(new Request('http://localhost/api/model',{method:'POST',headers:{'content-type':'application/json'},body:String(init!.body),signal:init!.signal}),async(url,options)=>{
      assert.equal(String(url),'https://api.deepseek.com/responses');
      requests++;
      const input = JSON.parse(String(options!.body)).input;
      if(requests===2) {
        assert.ok(input.some((item: {type:string})=>item.type==='reasoning'));
        assert.ok(input.every((item: Record<string,unknown>)=>item.encrypted_content===undefined));
        const results = input.filter((item: {type:string})=>item.type==='function_call_output');
        assert.deepEqual(results.map((item: {call_id:string;output:string})=>[item.call_id,JSON.parse(item.output).amountCents]),[['oct',180000],['sep',150000]]);
      }
      assert.ok(requests<=2);
      return Response.json({status:'completed',output:[
        {type:'reasoning',id:`reasoning_${requests}`,status:'completed',summary:[],content:[{type:'reasoning_text',text:'按指定月份核对查询结果。'}],encrypted_content:'synthetic-deepseek-metadata'},
        ...(requests===1 ? ['2026-10','2026-09'].map((month,index)=>({type:'function_call',id:`fc_${index}`,status:'completed',call_id:index===0?'oct':'sep',name:'query_sales',arguments:JSON.stringify({month,region:'华东'})})) : [{type:'message',id:'msg_deepseek',status:'completed',phase:'final_answer',role:'assistant',content:[{type:'output_text',text:'10 月比 9 月增加 300 元，增幅 20%。',annotations:[],logprobs:[]}]}]),
      ],usage:{output_tokens:50}});
    });
  });
  const session = new DemoSession(salesData,executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额',{mode:'real',model});
  const turn = session.getSnapshot().turns[0];
  assert.equal(turn.status,'completed',turn.error);
  assert.equal(requests,2);
  assert.deepEqual(turn.facts.map(fact=>[fact.amountCents,fact.sourceIds]),[[150000,['s1','s2']],[180000,['s5','s6']]]);
  assert.match(turn.answer,/300 元.*20%/);
  assert.doesNotMatch(JSON.stringify(turn),/synthetic-deepseek-credential|synthetic-deepseek-metadata/);
});

test('the guide rejects unsupported filters and mixed regions instead of silently widening the query', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  for (const question of ['2026-10 华东线上销售额是多少？', '比较华东与深圳 9 月与 10 月销售额', '比较华东 9 月销售额', '2026-10 华东销售额是多少？顺便退款']) {
    assert.equal(await session.send(question), false, question);
  }
  assert.deepEqual(session.getSnapshot().turns, []);
});

test('changed input data drives results, and missing records or a zero baseline never become fabricated growth', async () => {
  const changed = salesData.map(row => row.id === 's5' ? { ...row, amountCents: 240000 } : row);
  const session = new DemoSession(changed, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额');
  assert.match(session.getSnapshot().turns[0].answer, /3,000 元.*100%/);
  await session.send('2026-12 华东销售额是多少？');
  const empty = session.getSnapshot().turns[1];
  assert.deepEqual(empty.facts[0].sourceIds, []);
  assert.match(empty.answer, /无法据此判断/);
  assert.equal(session.requestReport(), null);
  const zero = new DemoSession(salesData.map(row => row.month === '2026-09' ? { ...row, amountCents: 0 } : row), executeSandbox);
  await zero.send('比较华东 9 月与 10 月的销售额');
  assert.match(zero.getSnapshot().turns[0].answer, /基期为 0，无法计算增幅/);
  assert.doesNotMatch(zero.requestReport()!.content, /Infinity|NaN/);
});

test('ambiguous duplicate model call identifiers are rejected before mixing their feedback', async () => {
  let requests = 0;
  const session = new DemoSession(salesData, executeSandbox);
  await session.send('比较华东 9 月与 10 月的销售额', { mode: 'real', model: async () => ++requests === 1 ? { output_text: '', output: [
    { type: 'function_call', call_id: 'duplicate', name: 'query_sales', arguments: '{"month":"2026-10","region":"华东"}' },
    { type: 'function_call', call_id: 'duplicate', name: 'query_sales', arguments: '{"month":"2026-09","region":"华东"}' },
  ] } : { output_text: 'done', output: [] } });
  assert.equal(session.getSnapshot().turns[0].status, 'failed');
  assert.equal(session.getSnapshot().turns[0].facts.length, 1);
});

test('a report request in the conversation opens approval but never exports without a separate approval action', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  assert.equal(await session.send('生成报告'), false);
  await session.send('比较华东 9 月与 10 月的销售额');
  assert.equal(await session.send('整理成报告'), true);
  const report = session.getSnapshot().report!;
  assert.equal(report.status, 'pending');
  assert.equal(session.reportFile(report.id), null);
  assert.equal(await session.send('生成报告并发给客户'), false);
  assert.equal(session.getSnapshot().report?.id, report.id);
});

test('ambiguous cross-year or mixed date formats are rejected rather than changing a requested year', async () => {
  const session = new DemoSession(salesData, executeSandbox);
  assert.equal(await session.send('比较华东 2026 年 9 月与 2025 年 10 月的销售额'), false);
  assert.equal(await session.send('查询华东 2026-09 和 2025 年 10 月销售额'), false);
  assert.deepEqual(session.getSnapshot().turns, []);
});
