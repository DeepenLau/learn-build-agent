import assert from 'node:assert/strict';
import test from 'node:test';
import { checkExercise } from '../src/lib/execution/check';
import { firstLesson } from '../src/lib/course/first-lesson';

test('trusted checks inspect tools actually supplied to the model while allowing different descriptions', async () => {
  const exercise = {...firstLesson.exercise!, simulation:{modelResponses:[{response:{output_text:'',output:[]},delayMs:0}]}, checks:[{id:'tools',label:'公开query_sales',expected:1,events:[{kind:'model-request' as const,inputTools:[{type:'function',name:'query_sales',parameters:{required:['month','region'],properties:{region:{enum:['华东','华南']}}}}]}]}]};
  const wrong = await checkExercise(exercise, 'await course.model({input:"query",tools:[{type:"function",name:"do_anything"}]}); return 1;');
  assert.equal(wrong[0].passed, false);
  const good = await checkExercise(exercise, 'await course.model({input:"query",tools:[{type:"function",name:"query_sales",description:"自定义说明",parameters:{required:["region","month"],properties:{region:{enum:["华南","华东"]}}}}]}); return 1;');
  assert.equal(good[0].passed, true);
});

import { getLesson } from '../src/lib/course/catalog';

test('chapter two reference implementations pass every case and each supplied failure is rejected', async () => {
  for (let n=1;n<=13;n++) {
    const lesson = getLesson(`2.${n}`)!;
    assert.equal(lesson.status, 'published', lesson.id);
    const exercise = lesson.exercise!;
    const reference = await checkExercise(exercise, exercise.reference);
    assert.ok(reference.every(row=>row.passed), `${lesson.id}: ${JSON.stringify(reference.filter(row=>!row.passed))}`);
    const failure = await checkExercise(exercise, exercise.failureCode);
    assert.ok(failure.some(row=>!row.passed), `${lesson.id}: failureCode unexpectedly passed`);
  }
});

test('a direct function call cannot masquerade as the chapter challenge tool execution', async () => {
  const exercise = getLesson('2.12')!.exercise!;
  const direct = exercise.reference.replace('await course.tool(item.name,parsed.data,item.call_id)', 'salesByRegion(parsed.data)');
  const report = await checkExercise(exercise,direct);
  assert.ok(report.every(row=>!row.passed));
  assert.ok(report.every(row=>row.error?.includes('tool-call')));
});
