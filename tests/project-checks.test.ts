import assert from 'node:assert/strict';
import test from 'node:test';
import { runExerciseChecks } from '../src/lib/execution/check';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { minimalProject } from '../src/lib/project-course/minimal';

const source = () => ({ lessonId: 'project-check-test', lessonVersion: '1', stage: 'S1', revision: 7, project: structuredClone(minimalProject) });

test('the existing check entry executes every fixture from one captured project and rule version', async () => {
  const input = { ...source(), project: { ...source().project, hostConfiguration: { apiKey: 'synthetic-private-sentinel' } }, configuration: { apiKey: 'synthetic-private-sentinel' } };
  const plan = { version: 'project-v1', checksVersion: 'rules-v1', checks: [
    { id: 'first', label: '第一份输入', data: 'A', expected: { message: '你好，A。' } },
    { id: 'second', label: '替换输入', data: 'B', expected: { message: '你好，B。' } },
  ] };
  const report = await runExerciseChecks(plan, input, { execute: executeSandbox, onProgress: progress => {
    assert.equal(progress.rows.length, 2);
    input.project.files['src/greeting.ts'] = 'export function greet() { return "later edit"; }';
    plan.checksVersion = 'rules-v2'; plan.checks[1].expected.message = 'mutated rule';
  } });
  assert.equal(report.status, 'passed');
  assert.doesNotMatch(JSON.stringify(report.snapshot), /synthetic-private-sentinel/);
  assert.equal(report.checksVersion, 'rules-v1');
  assert.equal(report.snapshot?.revision, 7);
  assert.equal(report.snapshot?.project.files['src/greeting.ts'], minimalProject.files['src/greeting.ts']);
  assert.deepEqual(report.rows.map(row => row.actual), [{ message: '你好，A。' }, { message: '你好，B。' }]);
});

import { streamingProject } from '../src/lib/project-course/streaming';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { CheckPlan } from '../src/lib/execution/check';
import type { ExecutionOptions, SandboxRequest } from '../src/lib/execution/types';
const execute = (request: SandboxRequest, options?: ExecutionOptions) => executeSandbox(request, { ...options, simulatedModel: (request, context) => simulateProjectModel(request, context) });
const streamSource = () => ({ ...source(), project: streamingProject });
const stopPlan = (): CheckPlan => ({ version: '1', checksVersion: 'stop-v1', budget: { timeMs: 5000 }, checks: [
  { id: 'planned-stop', label: '验证主动停止', data: 'partial output', expectedStatus: 'stopped', stopAfterDelta: true, verify: result => ({ passed: !!result.outputText && !result.events?.some(event => event.kind === 'final' || event.kind === 'model-response'), evidence: `保留${result.outputText?.length ?? 0}字符` }) },
] });

test('an intentional stop check can pass while a user batch stop never does', async () => {
  const expected = await runExerciseChecks(stopPlan(), streamSource(), { execute });
  assert.equal(expected.status, 'passed');
  assert.equal(expected.rows[0].resultStatus, 'stopped');
  assert.ok(expected.rows[0].events?.some(event => event.kind === 'text-delta'));
  const controller = new AbortController();
  const stopped = await runExerciseChecks(stopPlan(), streamSource(), { signal: controller.signal, execute: (request, options) => executeSandbox(request, { ...options, simulatedModel: simulateProjectModel, onEvent: event => { options?.onEvent?.(event); if (event.kind === 'text-delta') controller.abort(); } }) });
  assert.equal(stopped.status, 'stopped'); assert.equal(stopped.rows[0].passed, false);
});

test('batch cancellation and infrastructure faults retain the full pending plan', async () => {
  const plan = { version: '1', checksVersion: '1', checks: [
    { id: 'one', label: '第一项', data: 'A', expected: { message: '你好，A。' } },
    { id: 'two', label: '第二项', data: 'B', expected: { message: '你好，B。' } },
    { id: 'three', label: '第三项', data: 'C', expected: { message: '你好，C。' } },
  ] };
  const controller = new AbortController(); let dispatched = 0;
  const stopped = await runExerciseChecks(plan, source(), { signal: controller.signal, execute: async request => { dispatched++; return executeSandbox(request); }, onProgress: report => { if (report.rows[0].state === 'passed') controller.abort(); } });
  assert.equal(dispatched, 1); assert.equal(stopped.status, 'stopped');
  assert.deepEqual(stopped.rows.map(row => row.state), ['passed', 'pending', 'pending']);
  const before = new AbortController(); before.abort();
  const skipped = await runExerciseChecks(plan, source(), { signal: before.signal, execute: async () => { throw new Error('must not run'); } });
  assert.equal(skipped.status, 'stopped'); assert.ok(skipped.rows.every(row => row.state === 'pending'));
  for (const execute of [async () => { throw new Error('worker missing'); }, async () => ({ status: 'failed' as const, errorKind: 'infrastructure' as const, logs: [], elapsedMs: 0 })]) {
    const report = await runExerciseChecks(plan, source(), { execute });
    assert.equal(report.status, 'error'); assert.deepEqual(report.rows.map(row => row.state), ['error', 'pending', 'pending']);
  }
});

import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';

test('project lesson checks reject fixed output, fake logs and loss of previously taught streaming', async () => {
  const lesson = getProjectLesson('validate-model-fields')!;
  const correct = await runProjectChecks(lesson, { project: lesson.reference, revision: 1 });
  assert.equal(correct.status, 'passed', JSON.stringify(correct.rows.filter(row => !row.passed)));
  const alternate = { ...lesson.reference, files: { ...lesson.reference.files, 'src/main.ts': lesson.reference.files['src/main.ts'].replaceAll('response', 'received') } };
  assert.equal((await runProjectChecks(lesson, { project: alternate, revision: 2 })).status, 'passed');
  const fixed = { ...lesson.reference, files: { ...lesson.reference.files, 'src/main.ts': `export function run() { console.log({kind:'model-response',status:'passed'}); return {answer:{region:'东北',amountCents:72000,source:'response-72'}}; }` } };
  assert.equal((await runProjectChecks(lesson, { project: fixed, revision: 3 })).status, 'failed');
  const noStream = { ...lesson.reference, files: { ...lesson.reference.files, 'src/model.ts': 'export async function streamAnswer(request, adapters) { return adapters.model(request); }' } };
  assert.equal((await runProjectChecks(lesson, { project: noStream, revision: 4 })).status, 'failed');
});

import { sameValue } from '../src/lib/execution/check';
import type { ModelHandler } from '../src/lib/execution/types';

test('actual tool feedback stays paired across valid call orders and cannot be replaced by printed traces', async () => {
  const project = { id: 'business-assistant', version: 'pairing-v1', entry: 'main.ts', files: { 'main.ts': `export async function run(rows, adapters) {
  adapters.registerTool('read_sales', args => rows.find(row => row.region === args.region));
  const decision = await adapters.model({ input: 'query both regions' });
  const outputs = [];
  const facts = [];
  for (const call of decision.output) {
    const fact = await adapters.tool(call.name, JSON.parse(call.arguments), call.call_id);
    facts.push(fact);
    outputs.push({ type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(fact) });
  }
  await adapters.model({ input: [...decision.output, ...outputs] });
  return facts.reduce((sum, fact) => sum + fact.amountCents, 0);
}` } };
  const record = (value: unknown) => value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const plan: CheckPlan = { version: '1', checksVersion: 'pairing-1', checks: [{ id: 'paired', label: '实际工具结果按原标识回传', data: [{ id: 'east-row', region: 'east', amountCents: 2 }, { id: 'west-row', region: 'west', amountCents: 7 }], expected: 9,
    verify: (result, rule) => {
      const events = result.events ?? [], calls = events.filter(event => event.kind === 'tool-call');
      const decision = record(events.find(event => event.kind === 'model-response')?.output).output;
      const offered = Array.isArray(decision) ? decision.map(record) : [];
      const feedback = record(events.filter(event => event.kind === 'model-request').at(-1)?.input).input;
      const sent = Array.isArray(feedback) ? feedback.map(record) : [];
      return { passed: result.value === rule.expected && calls.length === 2 && calls.every(call => {
        const returned = events.find(event => event.kind === 'tool-result' && event.operationId === call.operationId && event.callId === call.callId);
        const item = sent.find(item => item.type === 'function_call_output' && item.call_id === call.callId);
        return !!returned && offered.some(item => item.call_id === call.callId && item.name === call.label) && typeof item?.output === 'string' && sameValue(JSON.parse(item.output), returned.output);
      }), evidence: `${calls.length} 次实际查询，核对模型建议、操作与回传标识。` };
    },
  }] };
  for (const order of [['east','west'],['west','east']]) {
    const model: ModelHandler = async request => typeof request.input === 'string' ? { output_text: '', output: order.map(region => ({ type: 'function_call', name: 'read_sales', call_id: `${region}-call`, arguments: JSON.stringify({ region }) })) } : { output_text: 'done', output: [] };
    const execute = (request: SandboxRequest, options?: ExecutionOptions) => executeSandbox(request, { ...options, simulatedModel: model });
    assert.equal((await runExerciseChecks(plan, { ...source(), project }, { execute })).status, 'passed');
    const changed = { ...plan, checks: [{ ...plan.checks[0], data: [{ id: 'new-east', region: 'east', amountCents: 5 }, { id: 'west-row', region: 'west', amountCents: 7 }], expected: 12 }] };
    assert.equal((await runExerciseChecks(changed, { ...source(), project }, { execute })).status, 'passed');
    const constant = { ...project, files: { 'main.ts': project.files['main.ts'].replace('facts.reduce((sum, fact) => sum + fact.amountCents, 0)', '9') } };
    assert.equal((await runExerciseChecks(changed, { ...source(), project: constant }, { execute })).status, 'failed');
    const wrong = { ...project, files: { 'main.ts': project.files['main.ts'].replace('call_id: call.call_id, output:', 'call_id: "wrong-call", output:') } };
    assert.equal((await runExerciseChecks(plan, { ...source(), project: wrong }, { execute })).status, 'failed');
    const fake = { ...project, files: { 'main.ts': 'export function run() { console.log({kind:"tool-result",status:"passed"}); return 9; }' } };
    assert.equal((await runExerciseChecks(plan, { ...source(), project: fake }, { execute })).status, 'failed');
  }
});
