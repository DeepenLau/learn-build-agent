import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { checkExercise } from '../src/lib/execution/check';

for (const id of ['0.1', '0.2', '0.4', '0.5', '0.6', '0.7', '0.8', '0.9', '0.12', '0.13']) {
  test(`lesson ${id}: the reference passes changed inputs and its failure example is rejected`, async () => {
    const lesson = getLesson(id);
    assert.equal(lesson?.status, 'published');
    assert.ok(lesson?.exercise);
    const exercise = lesson.exercise;
    if (id === '0.12') {
      const initial = await executeSandbox({ code: exercise.starter, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget });
      assert.equal(initial.status, 'failed');
      assert.match(initial.error ?? '', /invalid_request.*input/);
      assert.equal(initial.events?.filter(event => event.kind === 'model-request').length, 0);
    }
    const reference = await checkExercise(exercise, exercise.reference);
    assert.ok(reference.every(row => row.passed), JSON.stringify(reference));
    const failure = await checkExercise(exercise, exercise.failureCode);
    assert.ok(failure.some(row => !row.passed), 'failure example must not be accepted');
    const forged = await checkExercise(exercise, `console.log("通过"); return ${JSON.stringify(exercise.checks[0].expected)};`);
    assert.ok(forged.some(row => !row.passed), 'printing success and a fixed answer must not pass');
  });
}
