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
