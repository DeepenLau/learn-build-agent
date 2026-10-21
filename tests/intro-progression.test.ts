import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { checkExercise } from '../src/lib/execution/check';

test('0.4 labels the actual mode while still reading the current model response', async () => {
  const exercise = getLesson('0.4')!.exercise!;
  const result = await executeSandbox({ code: exercise.reference, data: exercise.data, simulation: exercise.simulation, budget: exercise.budget, mode: 'real' }, {
    model: async () => ({ output_text: '这次返回的文本', output: [] }),
  });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, { mode: 'real', text: '这次返回的文本', verification: 'needs-review' });
});

test('0.12 fixes the input with one request, without deliberately recreating or automatically retrying an error', async () => {
  const exercise = getLesson('0.12')!.exercise!;
  const request = { code: exercise.reference, data: exercise.data, simulation: { modelResponses: [{ error: 'authentication：模拟无效凭据', delayMs: 0 }] }, budget: exercise.budget };
  const failed = await executeSandbox(request);
  assert.equal(failed.status, 'failed');
  assert.match(failed.error!, /authentication/);
  assert.equal(failed.events!.filter(event => event.kind === 'model-request').length, 1);
  assert.ok(failed.events!.every(event => event.kind !== 'tool-call'));
  const repaired = await executeSandbox({ ...request, simulation: exercise.simulation });
  assert.equal(repaired.status, 'completed');
  assert.equal(repaired.events!.filter(event => event.kind === 'model-request').length, 1);
  assert.ok(repaired.events!.every(event => event.kind !== 'error'));
});

test('1.1 is a working observation exercise before tool implementation lessons', async () => {
  const exercise = getLesson('1.1')!.exercise!;
  const rows = await checkExercise(exercise, exercise.starter);
  assert.ok(rows.every(row => row.passed), JSON.stringify(rows));
});
