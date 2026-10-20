import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { checkExercise } from '../src/lib/execution/check';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { ModelHandler } from '../src/lib/execution/types';

function exerciseBehavior(id: string, behavior: string) {
  test(`${id} ${behavior}`, async () => {
    const exercise = getLesson(id)?.exercise;
    assert.ok(exercise, `${id} must be runnable`);
    const reference = await checkExercise(exercise, exercise.reference);
    assert.ok(reference.every(row => row.passed), JSON.stringify(reference));
    assert.ok((await checkExercise(exercise, exercise.failureCode)).some(row => !row.passed));
    const forged = `console.log("通过"); return ${JSON.stringify(exercise.checks[0].expected)};`;
    assert.ok((await checkExercise(exercise, forged)).some(row => !row.passed), 'printed success and fixed answers cannot forge host events');
  });
}
exerciseBehavior('1.3', 'makes one decision without executing its suggested action');
exerciseBehavior('1.4', 'distinguishes a tool continuation, a final answer, and an empty decision');
exerciseBehavior('1.5', 'queries the requested region and preserves cents and row evidence');
exerciseBehavior('1.6', 'feeds actual tool output back under the original call identifier');
exerciseBehavior('1.7', 'runs a finite editable loop and stops immediately after the final answer');
exerciseBehavior('1.8', 'reserves its request budget before dispatching a model call');
exerciseBehavior('1.9', 'preserves partial results and distinguishes cooperative cancellation from timeout');
exerciseBehavior('1.10', 'records actual action/result pairs without treating narrative logs as evidence');
exerciseBehavior('1.11', 'answers a two-month sales comparison with independent arithmetic and source evidence');
exerciseBehavior('1.12', 'diagnoses repeated arguments and stops without rejecting legitimate different queries');

test('1.1 learner observes a decision, executes a tool, and retains feedback', async () => {
  const exercise = getLesson('1.1')?.exercise;
  assert.ok(exercise, 'the lesson must offer a runnable exercise');
  assert.ok((await checkExercise(exercise, exercise.reference)).every(row => row.passed));
  assert.ok((await checkExercise(exercise, exercise.failureCode)).some(row => !row.passed));
});

test('1.2 learner retains mutually exclusive completion and failure states', async () => {
  const exercise = getLesson('1.2')?.exercise;
  assert.ok(exercise);
  const rows = await checkExercise(exercise, exercise.reference);
  assert.ok(rows.every(row => row.passed), JSON.stringify(rows));
  assert.ok((await checkExercise(exercise, exercise.failureCode)).some(row => !row.passed));
});

test('actual host stop and timeout retain the completed query and never dispatch after termination', async () => {
  const exercise = getLesson('1.9')!.exercise!;
  const controller = new AbortController();
  const stopped = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget }, {
    signal: controller.signal,
    onEvent: event => { if (event.kind === 'tool-result' && event.label === 'query_sales 返回') controller.abort(); },
  });
  assert.equal(stopped.status, 'stopped');
  assert.deepEqual(stopped.events!.filter(event => event.kind === 'tool-result').map(event => (event.output as { id: string }[]).map(row => row.id)), [['s5', 's6']]);
  assert.equal(stopped.events!.filter(event => event.kind === 'model-request').length, 1);
  assert.equal(stopped.events!.filter(event => event.kind === 'tool-call').length, 1);
  assert.equal(stopped.events!.some(event => event.kind === 'final'), false);

  const active = structuredClone(exercise.checks.find(rule => rule.id === 'active')!.simulation!);
  active.modelResponses[1].delayMs = 600;
  const timedOut = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: active, budget: { ...exercise.budget, timeMs: 180 } });
  assert.equal(timedOut.status, 'limited');
  assert.match(timedOut.error!, /时间/);
  assert.equal(timedOut.events!.filter(event => event.kind === 'tool-result' && event.label === 'query_sales 返回').length, 1);
  assert.equal(timedOut.events!.filter(event => event.kind === 'model-request').length, 2);
  assert.equal(timedOut.events!.some(event => event.kind === 'final'), false);
});

test('changing the teaching loop cannot bypass host request or step budgets', async () => {
  const exercise = getLesson('1.7')!.exercise!;
  const endless = exercise.checks.find(rule => rule.id === 'bounded-repeat')!.simulation!;
  const result = await executeSandbox({ code: exercise.reference.replace('const maxSteps = 3;', 'const maxSteps = Infinity;'), data: exercise.data, simulation: endless, budget: { ...exercise.budget, maxRequests: 2 } });
  assert.equal(result.status, 'limited');
  assert.match(result.error!, /模型请求/);
  assert.equal(result.events!.filter(event => event.kind === 'model-request').length, 2);
  assert.equal(result.events!.filter(event => event.kind === 'tool-result').length, 2);
  const steps = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: { ...exercise.budget, maxSteps: 1 } });
  assert.equal(steps.status, 'limited');
  assert.match(steps.error!, /步数/);
  assert.equal(steps.events!.filter(event => event.kind === 'tool-call').length, 0);
});

test('1.10 measured trace timing and tool lifecycle are backed by actual host events', async () => {
  const exercise = getLesson('1.10')!.exercise!;
  const result = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
  assert.equal(result.status, 'completed');
  const recorded = result.logs.map(log => JSON.parse(log));
  assert.ok(recorded.every(entry => Number.isFinite(entry.elapsedMs) && entry.elapsedMs >= 0));
  for (const event of result.events!.filter(event => event.kind === 'tool-result')) {
    const started = result.events!.find(candidate => candidate.kind === 'tool-call' && candidate.callId === event.callId)!;
    assert.ok(started.sequence < event.sequence);
    assert.ok(event.durationMs! >= 0);
  }
});

test('1.12 feedback repair changes a controlled model response instead of relying on a fixed answer queue', async () => {
  const exercise = getLesson('1.12')!.exercise!;
  function controlledTransport(): ModelHandler {
    let calls = 0;
    return async request => {
      calls++;
      const items = Array.isArray(request.input) ? request.input as { type?: string; call_id?: string; output?: string }[] : [];
      const feedback = items.find(item => item.type === 'function_call_output' && item.call_id === `adaptive-${calls - 1}`);
      if (feedback) {
        assert.deepEqual(JSON.parse(feedback.output!).map((row: { id: string }) => row.id), ['s5', 's6']);
        return { output_text: '已依据 s5/s6 回答华东 1800 元。', output: [] };
      }
      return { output_text: '', output: [{ type: 'function_call', call_id: `adaptive-${calls}`, name: 'query_sales', arguments: '{"month":"2026-10","region":"华东"}' }] };
    };
  }
  const repaired = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget, mode: 'real' }, { model: controlledTransport() });
  assert.equal(repaired.status, 'completed');
  assert.equal(repaired.events!.filter(event => event.kind === 'model-request').length, 2);
  assert.equal(repaired.events!.filter(event => event.kind === 'tool-result').length, 1);
  assert.equal((repaired.value as { status: string }).status, 'completed');
  const broken = await executeSandbox({ code: exercise.failureCode, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget, mode: 'real' }, { model: controlledTransport() });
  assert.equal(broken.events!.filter(event => event.kind === 'model-request').length, 3);
  assert.equal((broken.value as { status: string }).status, 'limited');
  assert.deepEqual((broken.value as { repeats: { feedbackIncluded: boolean }[] }).repeats.map(item => item.feedbackIncluded), [false, false]);
});
