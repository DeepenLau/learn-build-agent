import assert from 'node:assert/strict';
import test from 'node:test';
import { checkExercise } from '../src/lib/execution/check';
import { firstLesson } from '../src/lib/course/first-lesson';

test('trusted lesson checks execute alternate data and cannot be forged by printing success', async () => {
  const reference = await checkExercise(firstLesson.exercise!, firstLesson.exercise!.reference);
  assert.ok(reference.every(result => result.passed));
  const forged = await checkExercise(firstLesson.exercise!, firstLesson.exercise!.failureCode);
  assert.ok(forged.some(result => !result.passed));
});

test('checks compare nested return values independently of object property order', async () => {
  const exercise = { ...firstLesson.exercise!, checks: [{ id: 'shape', label: '返回完整数据', expected: { total: 35, detail: { count: 2, regions: ['华东', '华南'] } } }] };
  const results = await checkExercise(exercise, 'return { detail: { regions: ["华东", "华南"], count: 2 }, total: 35 };');
  assert.equal(results[0].passed, true);
});

test('a check report runs every rule from one frozen exercise and never passes partial work', async () => {
  const { runExerciseChecks } = await import('../src/lib/execution/check');
  const exercise = structuredClone(firstLesson.exercise!);
  const originalVersion = exercise.checksVersion;
  const progress: string[] = [];
  const { executeSandbox } = await import('../src/lib/execution/sandbox');
  const report = await runExerciseChecks(exercise, exercise.reference, {
    onProgress: report => { progress.push(report.status); exercise.checksVersion = 'changed'; exercise.checks[1].expected = 'changed'; },
    execute: executeSandbox,
  });
  assert.equal(report.status, 'passed');
  assert.equal(report.checksVersion, originalVersion);
  assert.equal(report.mode, 'simulated');
  assert.equal(report.rows.length, exercise.checks.length);
  assert.ok(progress.every(status => status === 'checking'));
});

test('stopped and unavailable checks retain completed rows without granting a pass', async () => {
  const { runExerciseChecks } = await import('../src/lib/execution/check');
  const exercise = firstLesson.exercise!;
  let count = 0;
  const stopped = await runExerciseChecks(exercise, exercise.reference, { execute: async () => ++count === 1 ? { status: 'completed', value: exercise.checks[0].expected, logs: [], elapsedMs: 0 } : { status: 'stopped', logs: [], elapsedMs: 0 } });
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.rows[0].state, 'passed');
  assert.equal(stopped.rows[1].passed, false);
  const fault = await runExerciseChecks(exercise, exercise.reference, { execute: async () => ({ status: 'failed', errorKind: 'infrastructure', error: '执行器资源加载失败，请重试', logs: [], elapsedMs: 0 }) });
  assert.equal(fault.status, 'error');
  assert.equal(fault.rows[0].state, 'error');
  assert.equal(fault.rows[1].state, 'pending');
  const learnerError = await runExerciseChecks(exercise, 'throw new Error("错误样例")');
  assert.equal(learnerError.status, 'failed');
  assert.match(learnerError.rows[0].error!, /错误样例/);
  const empty = await runExerciseChecks({ ...exercise, checks: [] }, 'return 1');
  assert.equal(empty.status, 'error');
});

test('lessons requiring a model call reject constant answers and guest-printed trace events', async () => {
  const exercise = { ...firstLesson.exercise!, checks: [{ id: 'model', label: '调用模型获得答案', expected: 'answer', events: [{ kind: 'model-request' as const, input: { input: 'question' }, min: 1, max: 1 }] }] };
  const forged = await checkExercise(exercise, 'console.log(JSON.stringify({kind:"model-request",input:{input:"question"},status:"passed"})); return "answer";');
  assert.equal(forged[0].passed, false);
  assert.match(forged[0].error!, /model-request/);
});

test('required function output must appear with its call id in the actual model request', async () => {
  const { runExerciseChecks } = await import('../src/lib/execution/check');
  const exercise = { ...firstLesson.exercise!, checks: [{ id: 'pairing', label: '回传匹配的工具结果', expected: 'answer', events: [{ kind: 'model-request' as const, inputItems: [{ type: 'function_call_output', call_id: 'sales-call', output: '680' }] }] }] };
  const execute = async () => ({ status: 'completed' as const, value: 'answer', logs: [], elapsedMs: 0, events: [{ runId: 'host', id: 'host:1', sequence: 1, kind: 'model-request' as const, label: '模型请求', elapsedMs: 0, input: { input: [{ type: 'function_call_output', call_id: 'wrong-call', output: '680' }] } }] });
  assert.equal((await runExerciseChecks(exercise, 'return "answer"', { execute })).status, 'failed');
});

test('cancellation before dispatch and startup failure never report unexecuted rules as passed', async () => {
  const { runExerciseChecks } = await import('../src/lib/execution/check');
  let dispatches = 0;
  const cancelled = await runExerciseChecks(firstLesson.exercise!, 'return 1', { isCancelled: () => true, execute: async () => { dispatches++; throw new Error('must not dispatch'); } });
  assert.equal(dispatches, 0);
  assert.equal(cancelled.status, 'stopped');
  assert.ok(cancelled.rows.every(row => !row.passed && row.state === 'pending'));
  const failed = await runExerciseChecks(firstLesson.exercise!, 'return 1', { execute: async () => { throw new Error('Worker startup unavailable'); } });
  assert.equal(failed.status, 'error');
  assert.equal(failed.rows[0].state, 'error');
  assert.equal(failed.rows[1].state, 'pending');
});

test('the batch checker cannot vacuously pass an exercise without configured rules', async () => {
  const results = await checkExercise({ ...firstLesson.exercise!, checks: [] }, 'return "通过"');
  assert.equal(results.every(row => row.passed), false);
});

test('actual model and tool executions satisfy call requirements while mismatched output pairing fails', async () => {
  const reference = `const response = await course.model({ input: "销售总额" });
const call = response.output[0];
const value = await course.tool(call.name, JSON.parse(call.arguments), call.call_id);
const answer = await course.model({ input: [{ type: "function_call_output", call_id: call.call_id, output: JSON.stringify(value) }] });
return answer.output_text;`;
  const exercise = {
    ...firstLesson.exercise!,
    simulation: { modelResponses: [
      { response: { output_text: '', output: [{ type: 'function_call', call_id: 'sales-call', name: 'echo', arguments: '{"total":680}' }] }, delayMs: 0 },
      { response: { output_text: '680', output: [] }, delayMs: 0 },
    ], tools: { echo: { kind: 'echo' as const } } },
    checks: [{ id: 'calls', label: '实际调用并匹配工具结果', expected: '680', events: [
      { kind: 'model-request' as const, min: 2, max: 2 },
      { kind: 'tool-call' as const, label: 'echo', input: { total: 680 } },
      { kind: 'tool-result' as const, output: { total: 680 } },
      { kind: 'model-request' as const, inputItems: [{ type: 'function_call_output', call_id: 'sales-call', output: '{"total":680}' }] },
    ] }],
  };
  assert.ok((await checkExercise(exercise, reference)).every(row => row.passed));
  const mismatched = await checkExercise(exercise, reference.replace('call_id: call.call_id, output:', 'call_id: "wrong-call", output:'));
  assert.equal(mismatched[0].passed, false);
  assert.match(mismatched[0].error!, /model-request/);
  assert.equal((await checkExercise(exercise, 'return "680";'))[0].passed, false);
  const { runExerciseChecks } = await import('../src/lib/execution/check');
  const error = await runExerciseChecks(exercise, 'const value = 1;\nthrow new Error("定位错误");');
  assert.equal(error.status, 'failed');
  assert.equal(error.rows[0].source?.line, 2);
});

test('each rule can replace the simulated model response while running the same edited code', async () => {
  const exercise = { ...firstLesson.exercise!, simulation: { modelResponses: [{ response: { output_text: 'normal', output: [] }, delayMs: 0 }] }, checks: [
    { id: 'normal', label: '正常响应', expected: 'normal', events: [{ kind: 'model-request' as const }] },
    { id: 'alternate', label: '替换响应', expected: 'alternate', events: [{ kind: 'model-request' as const }], simulation: { modelResponses: [{ response: { output_text: 'alternate', output: [] }, delayMs: 0 }] } },
  ] };
  assert.ok((await checkExercise(exercise, 'return (await course.model({input:"question"})).output_text;')).every(row => row.passed));
  assert.equal((await checkExercise(exercise, 'return "normal";')).every(row => row.passed), false);
});
