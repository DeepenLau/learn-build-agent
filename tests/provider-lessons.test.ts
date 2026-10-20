import assert from 'node:assert/strict';
import test from 'node:test';
import { openAILesson, deepSeekLesson } from '../src/lib/course/provider-lessons';
import { runExerciseChecks } from '../src/lib/execution/check';
for(const lesson of [openAILesson,deepSeekLesson])test(`${lesson.id} reference passes observable simulated checks while broken and constant responses fail`,async()=>{
  assert.equal((await runExerciseChecks(lesson.exercise!,lesson.exercise!.reference)).status,'passed');
  assert.equal((await runExerciseChecks(lesson.exercise!,lesson.exercise!.failureCode)).status,'failed');
  assert.equal((await runExerciseChecks(lesson.exercise!,'return "合计 380 元。";')).status,'failed');
});
