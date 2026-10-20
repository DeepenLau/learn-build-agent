import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { checkExercise } from '../src/lib/execution/check';

for (const id of ['3.1', '3.2', '3.3', '3.4', '3.5', '3.6', '3.7', '3.8', '3.9', '3.10', '3.11', '3.12']) {
  test(`lesson ${id}: context reference passes changed fixtures; broken context and fixed answers fail`, async () => {
    const lesson = getLesson(id);
    assert.equal(lesson?.status, 'published');
    assert.ok(lesson?.exercise);
    const exercise = lesson.exercise;
    const reference = await checkExercise(exercise, exercise.reference);
    assert.ok(reference.every(row => row.passed), JSON.stringify(reference));
    const failure = await checkExercise(exercise, exercise.failureCode);
    assert.ok(failure.some(row => !row.passed), 'broken context must be rejected');
    const starter = await checkExercise(exercise, exercise.starter);
    assert.ok(starter.some(row => !row.passed), 'the starter leaves a real task');
    const forged = await checkExercise(exercise, `console.log("通过"); return ${JSON.stringify(exercise.checks[0].expected)};`);
    assert.ok(forged.some(row => !row.passed), 'a fixed answer cannot prove preserved context');
  });
}

test('3.11 shows raw-context overflow before dispatch, and every actual reference request fits the lesson window', async () => {
  const exercise = getLesson('3.11')!.exercise!;
  const { executeSandbox } = await import('../src/lib/execution/sandbox');
  const starter = await executeSandbox({ code: exercise.starter, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
  assert.equal(starter.status, 'failed');
  assert.match(starter.error ?? '', /context_budget_exceeded/);
  assert.equal(starter.events?.filter(event => event.kind === 'model-request').length, 0);
  for (const check of exercise.checks) {
    const result = await executeSandbox({ code: exercise.reference, data: check.data ?? exercise.data, simulation: check.simulation ?? exercise.simulation, budget: exercise.budget });
    assert.equal(result.status, 'completed');
    const requests = result.events!.filter(event => event.kind === 'model-request');
    assert.equal(requests.length, 3);
    for (const event of requests) {
      const request = event.input as { instructions: string; input: unknown[]; max_output_tokens: number };
      assert.ok(JSON.stringify({ instructions: request.instructions, input: request.input }).length + 200 + 100 <= 1600);
      assert.equal(request.max_output_tokens, 200);
    }
  }
});

test('3.12 rejects an unchanged bad model context even when all returned amounts and sources are correct', async () => {
  const exercise = getLesson('3.12')!.exercise!;
  const { executeSandbox } = await import('../src/lib/execution/sandbox');
  const result = await executeSandbox({ code: exercise.failureCode, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, exercise.checks[0].expected);
  const report = await checkExercise(exercise, exercise.failureCode);
  assert.ok(report.every(row => !row.passed));
  assert.ok(report.every(row => row.error?.includes('model-request')));
});
