import assert from 'node:assert/strict';
import test from 'node:test';
import { introLesson } from '../src/lib/course/intro-lesson';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { checkExercise } from '../src/lib/execution/check';
import { simulateIntro } from '../src/lib/execution/intro-simulation';

const exercise = introLesson.exercise!;
const run = (code: string) => executeSandbox({ code, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });

test('intro starts as a working agent, and changing only the question changes the actual query and feedback', async () => {
  assert.ok((await checkExercise(exercise, exercise.starter)).every(row => row.passed));
  for (const [question, month, region, amount, ids] of [
    ['2026-10 华南销售额是多少？', '2026-10', '华南', 1200, ['s7', 's8']],
    ['2026-09 华东销售额是多少？', '2026-09', '华东', 1500, ['s1', 's2']],
    ['2026-10 华北销售额是多少？', '2026-10', '华北', 900, ['s9', 's10']],
    ['2026-12 华东销售额是多少？', '2026-12', '华东', 0, []],
  ] as const) {
    const result = await run(exercise.starter.replace('2026-10 华东销售额是多少？', question));
    assert.equal(result.status, 'completed', result.error);
    const events = result.events!;
    assert.deepEqual(events.map(event => event.kind), ['model-request', 'model-response', 'tool-call', 'tool-result', 'model-request', 'model-response', 'final']);
    assert.deepEqual(events[2].input, { month, region });
    const toolResult = events[3].output;
    assert.deepEqual(toolResult, { amountCents: amount * 100, rowIds: ids, filters: { month, region }, dataset: 'course-sales-v1', unit: '分' });
    const feedback = (events[4].input as { input: { type?: string; call_id?: string; output?: string }[] }).input.find(item => item.type === 'function_call_output')!;
    assert.equal(feedback.call_id, events[2].callId);
    assert.deepEqual(JSON.parse(feedback.output!), toolResult);
    assert.deepEqual(result.value, { answer: ids.length
      ? `${month} ${region}销售额为 ${amount} 元，依据课程模拟数据中的 ${ids.join('、')}。`
      : `课程模拟数据中没有 ${month} ${region}的匹配记录，无法据此判断实际销售额。` });
  }
});

test('unsupported or ambiguous questions ask for supported input without querying arbitrary data', async () => {
  for (const question of ['销售怎么样？', '2026-13 华东销售额是多少？', '2026-10 华西销售额是多少？', '2026-10 华东和华南销售额是多少？']) {
    const result = await run(exercise.starter.replace('2026-10 华东销售额是多少？', question));
    assert.equal(result.status, 'completed');
    assert.match((result.value as { answer: string }).answer, /请按示例提问/);
    assert.equal(result.events!.filter(event => event.kind === 'tool-call').length, 0);
  }
});

test('intro simulation requires the offered tool and rejects missing or mismatched feedback', () => {
  const question = { role: 'user', content: '2026-10 华东销售额是多少？' };
  assert.match(simulateIntro({ input: [question] }).output_text, /没有可用/);
  assert.throws(() => simulateIntro({ input: [question, { type: 'function_call_output', call_id: 'unknown', output: '{}' }] }), /invalid_tool_feedback/);
  const call = { type: 'function_call', call_id: 'intro-sales', name: 'query_sales' };
  assert.throws(() => simulateIntro({ input: [question, call, { type: 'function_call_output', call_id: call.call_id, output: JSON.stringify({ amountCents: 120000, rowIds: ['s7'], filters: { month: '2026-10', region: '华南' }, unit: '分' }) }] }), /invalid_tool_feedback/);
});

test('real mode uses the configured transport even when the intro preset exists', async () => {
  let requests = 0;
  const result = await executeSandbox({ code: exercise.starter, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget, mode: 'real' }, {
    model: async () => { requests++; return { output_text: 'controlled real transport', output: [] }; },
  });
  assert.equal(requests, 1);
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, { answer: 'controlled real transport' });
});
