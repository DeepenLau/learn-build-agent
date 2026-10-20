import assert from 'node:assert/strict';
import test from 'node:test';
import { checkExercise } from '../src/lib/execution/check';
import { firstLesson } from '../src/lib/course/first-lesson';

test('trusted lesson checks execute alternate data and cannot be forged by printing success', async () => {
  const reference = await checkExercise(firstLesson.exercise!, firstLesson.exercise!.reference);
  assert.ok(reference.every(result => result.passed));
  const forged = await checkExercise(firstLesson.exercise!, 'console.log("通过"); return { total: 680 };');
  assert.ok(forged.some(result => !result.passed));
});
