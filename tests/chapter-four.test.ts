import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { checkExercise } from '../src/lib/execution/check';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { ModelError } from '../src/lib/models/config';

function behavior(id: string, description: string) {
  test(`${id} ${description}`, async () => {
    const exercise = getLesson(id)?.exercise;
    assert.ok(exercise, `${id} must be runnable`);
    const reference = await checkExercise(exercise, exercise.reference);
    assert.ok(reference.every(row => row.passed), JSON.stringify(reference));
    assert.ok((await checkExercise(exercise, exercise.starter)).some(row => !row.passed), "starter must leave the lesson task unfinished");
    assert.ok((await checkExercise(exercise, exercise.failureCode)).some(row => !row.passed));
    assert.ok((await checkExercise(exercise, `console.log('通过'); return ${JSON.stringify(exercise.checks[0].expected)};`)).some(row => !row.passed), 'fixed answers cannot replace the behavior');
  });
}
behavior('4.1', 'locates the first invalid argument and avoids dispatching an invalid tool');
behavior('4.2', 'distinguishes invalid input, configuration, transient failures, and a successful empty query');
behavior('4.3', 'stops after authentication or permission failures without retrying or exposing credentials');
behavior('4.4', 'keeps rate-limited attempts failed and recommends waiting only within the remaining budget');
behavior('4.5', 'separates network, timeout and user stop without dispatching a follow-up tool');
behavior('4.6', 'retains streamed partial text and its interruption without claiming a complete answer');
behavior('4.7', 'separates JSON syntax errors from invalid fields and never computes an invalid amount');
behavior('4.8', 'validates arguments before any tool dispatch and rejects extra fields');
behavior('4.9', 'turns tool exceptions into explicit failures without fabricating zero sales');
behavior('4.10', 'feeds only actionable parameter errors back under the matching call ID and stops on configuration errors');
behavior('4.11', 'reserves step, request, and output allowances before dispatch while preserving completed evidence');
behavior('4.12', 'requires explicit retry, repair or simulation choices and never labels a simulated run as real');
behavior('4.13', 'repairs both the invalid month and wrong filter in an independent sales assistant');
behavior('4.14', 'ends an unrepaired comparison with its first query preserved and no invented growth');

test('4.3 real transport errors expose only safe prefixes even with nested secrets', async () => {
  const exercise = getLesson('4.3')!.exercise!;
  for (const code of ['authentication', 'permission'] as const) {
    const result = await executeSandbox({ code: exercise.reference, simulation: exercise.simulation, budget: exercise.budget, mode: 'real' }, {
      model: async () => { const error = new ModelError(code); error.cause = { apiKey: 'test-secret-not-a-real-key', headers: { authorization: 'test-secret-not-a-real-key' } }; throw error; },
    });
    assert.equal(result.status, 'completed');
    assert.equal((result.value as { reason: string }).reason, code);
    assert.equal(JSON.stringify(result).includes('test-secret-not-a-real-key'), false);
    assert.equal(result.events!.filter(event => event.kind === 'model-request').length, 1);
  }
});

test('4.5 actual cancellation and deadline remain host terminal states even if guest catches', async () => {
  const exercise = getLesson('4.5')!.exercise!;
  const slow = { modelResponses: [{ response: { output_text: 'ready', output: [] }, delayMs: 800 }], tools: exercise.simulation!.tools };
  const controller = new AbortController();
  const stopped = await executeSandbox({ code: exercise.reference, simulation: slow, budget: exercise.budget }, {
    signal: controller.signal, onEvent: event => { if (event.kind === 'model-request') controller.abort(); },
  });
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.events!.some(event => event.kind === 'tool-call' || event.kind === 'final'), false);
  const timeout = await executeSandbox({ code: exercise.reference, simulation: slow, budget: { ...exercise.budget, timeMs: 180 } });
  assert.equal(timeout.status, 'limited');
  assert.equal(timeout.events!.some(event => event.kind === 'tool-call' || event.kind === 'final'), false);
});

test('4.11 actual host step, request, and output limits cannot be swallowed by guest catch', async () => {
  const exercise = getLesson('4.11')!.exercise!;
  const code = `try { ${exercise.reference} } catch { return {status:'completed'}; }`;
  const cases = [{ override: { maxSteps: 1 }, models: 1, completedTools: 0, error: /步数/ }, { override: { maxRequests: 1 }, models: 1, completedTools: 1, error: /模型请求/ }, { override: { maxOutputTokens: 4 }, models: 2, completedTools: 1, error: /Token/ }];
  for (const item of cases) {
    const result = await executeSandbox({ code, data: { maxSteps: 99, maxRequests: 99, maxOutputUnits: 99 }, simulation: exercise.simulation, budget: { ...exercise.budget, ...item.override } });
    assert.equal(result.status, 'limited');
    assert.match(result.error!, item.error);
    assert.equal(result.events!.filter(event => event.kind === 'model-request').length, item.models);
    assert.equal(result.events!.filter(event => event.kind === 'tool-result').length, item.completedTools);
    assert.equal(result.events!.some(event => event.kind === 'final'), false);
  }
  const streaming = getLesson('4.6')!.exercise!;
  const result = await executeSandbox({ code: streaming.reference, simulation: { modelResponses: [{ deltas: ['abc', 'def'], delayMs: 8 }] }, budget: { ...streaming.budget, maxOutputTokens: 5 } });
  assert.equal(result.status, 'limited');
  assert.equal(result.outputText, 'abc');
  assert.equal(result.events!.filter(event => event.kind === 'text-delta').length, 1);
  assert.equal(result.events!.some(event => event.kind === 'final'), false);
});

test('4.12 a failed real run stays separate from the explicitly selected new simulated run', async () => {
  const auth = getLesson('4.3')!.exercise!;
  let requests = 0;
  const previous = await executeSandbox({ code: auth.reference, simulation: auth.simulation, mode: 'real', runId: 'actual-real-failure' }, { model: async () => { requests++; throw new ModelError('authentication'); } });
  const frozen = JSON.stringify(previous);
  assert.equal(requests, 1);
  const exercise = getLesson('4.12')!.exercise!;
  const next = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, mode: 'simulated', runId: 'actual-new-simulation' });
  assert.equal((next.value as { next: { mode: string; verifiedReal: boolean } }).next.mode, 'simulated');
  assert.equal((next.value as { next: { verifiedReal: boolean } }).next.verifiedReal, false);
  assert.equal(JSON.stringify(previous), frozen);
  assert.ok(previous.events!.every(event => event.runId === 'actual-real-failure'));
  assert.ok(next.events!.every(event => event.runId === 'actual-new-simulation'));
});

test('4.13 fixing only the first error still exposes the incorrect OR filter', async () => {
  const exercise = getLesson('4.13')!.exercise!;
  const run = (code: string) => executeSandbox({ code, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
  const original = await run(exercise.starter);
  assert.deepEqual((original.value as { failure: unknown }).failure, { code: 'validation_error', field: 'month', callId: 'south' });
  assert.equal(original.events!.filter(event => event.kind === 'tool-call').length, 0);
  const monthOnly = await run(exercise.failureCode);
  const wrongRows = monthOnly.events!.find(event => event.kind === 'tool-result')!.output as { rowIds: string[]; amountCents: number };
  assert.deepEqual(wrongRows.rowIds, ['s3', 's5', 's6', 's7', 's8', 's9', 's10', 's12']);
  assert.equal(wrongRows.amountCents, 580000);
  const fixed = await run(exercise.reference);
  const correct = fixed.events!.find(event => event.kind === 'tool-result')!.output as { rowIds: string[]; amountCents: number };
  assert.deepEqual(correct.rowIds, ['s7', 's8']);
  assert.equal(correct.amountCents, 120000);
});

test('4.14 handled business failure returns normally but retains partial scope and ends dispatch', async () => {
  const exercise = getLesson('4.14')!.exercise!;
  const result = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
  assert.equal(result.status, 'completed');
  assert.equal((result.value as { businessStatus: string }).businessStatus, 'partial');
  const failure = result.events!.find(event => event.kind === 'error' && event.label === 'query_previous 失败')!;
  assert.ok(failure);
  assert.equal(result.events!.some(event => event.sequence > failure.sequence && ['model-request', 'tool-call'].includes(event.kind)), false);
  for (const bad of [exercise.reference.replace('completed.length ? "partial" : "failed"', '"completed"'), exercise.reference.replace('unfinished: [args.month + " 查询", "增长率"], growth: null', 'unfinished: [], growth: 0.2'), exercise.reference.replace('businessStatus: completed.length ? "partial" : "failed", completed,', 'businessStatus: completed.length ? "partial" : "failed", completed: [],')]) {
    assert.ok((await checkExercise(exercise, bad)).some(row => !row.passed));
  }
});
