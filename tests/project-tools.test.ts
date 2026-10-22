import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

const echo = { id: 'business-assistant', version: 'input-data-test', entry: 'main.ts', files: {
  'main.ts': 'export function run(input, adapters) { return { input, data: adapters.data, injected: adapters.hasData }; }',
} };
test('project input and supplied data are distinct while both old calling forms remain intact', async () => {
  const input = { project: echo, input: 'question', data: { rows: [7] } };
  const running = executeSandbox(input);
  input.input = 'later'; input.data.rows[0] = 99;
  assert.deepEqual((await running).value, { input: 'question', data: { rows: [7] }, injected: true });
  assert.deepEqual((await executeSandbox({ project: echo, input: null, data: { rows: [7] } })).value, { input: null, data: { rows: [7] }, injected: true });
  assert.deepEqual((await executeSandbox({ project: echo, data: 'legacy' })).value, { input: 'legacy', data: 'legacy', injected: false });
  assert.deepEqual((await executeSandbox({ code: 'return course.data;', data: { rows: [7] } })).value, { rows: [7] });
});

import type { ModelHandler, ModelRequest, ModelResponse } from '../src/lib/execution/types';
import { describeToolStarter, salesToolProject } from '../src/lib/project-course/sales-tools';

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const model: ModelHandler = async (request, { onDelta }) => {
  const items = Array.isArray(request.input) ? request.input : [];
  const receipt = items.find(item => object(item).type === 'function_call_output');
  let response: ModelResponse;
  if (!receipt) response = { output_text: '准备读取课程销售记录。', output: [
    { type: 'reasoning', id: 'keep-context', summary: [] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '准备读取课程销售记录。' }] },
    { type: 'function_call', call_id: 'south-call-77', name: 'query_sales', arguments: '{"month":"2026-10","region":"华南"}' },
  ] };
  else {
    const result = JSON.parse(String(object(receipt).output));
    const value = { answer: result.ok ? '根据工具记录回答。' : '当前无法完成查询。', facts: result.ok ? [result.fact] : [], errors: result.ok ? [] : [{ callId: object(receipt).call_id, code: result.code }] };
    const text = JSON.stringify(value);
    response = { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
  }
  if (request.stream) { onDelta(response.output_text.slice(0, 8)); onDelta(response.output_text.slice(8)); }
  return response;
};

test('a sales project executes its own query and returns sourced facts through the original call id', async () => {
  const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？', budget: { timeMs: 5000 } }, { simulatedModel: model });
  assert.equal(result.status, 'completed', result.error);
  const fact = { status: 'found', amountCents: 120000, rowIds: ['s7', 's8'], filters: { month: '2026-10', region: '华南' }, dataset: 'course-sales-v1', unit: '分' };
  assert.deepEqual(result.value, { answer: '根据工具记录回答。', facts: [fact], errors: [] });
  const tool = result.events!.find(event => event.kind === 'tool-call');
  assert.equal(tool?.callId, 'south-call-77');
  assert.deepEqual(result.events!.find(event => event.kind === 'tool-result' && event.operationId === tool?.operationId)?.output, fact);
  const requests = result.events!.filter(event => event.kind === 'model-request');
  assert.equal(requests.length, 2);
  const feedback = (requests[1].input as ModelRequest).input as Record<string, unknown>[];
  assert.ok(feedback.some(item => item.type === 'reasoning' && item.id === 'keep-context'));
  assert.ok(feedback.some(item => item.type === 'function_call' && item.call_id === 'south-call-77'));
  assert.deepEqual(JSON.parse(String(feedback.find(item => item.type === 'function_call_output')?.output)), { ok: true, fact });
});

const row = (id: string, amountCents: number, region = '华南', month = '2026-10') => ({ id, amountCents, region, month, channel: 'online', product: 'A', quantity: 1 });
const fixture = { dataset: 'replacement-v2', rows: [row('new-zero', 0), row('new-value', 12345), row('other-region', 99000, '华北'), row('other-month', 88000, '华南', '2026-09')] };
function alteredModel(options: { name?: string; args?: string; callId?: string; wrongFact?: boolean } = {}): ModelHandler {
  return async (request, context) => {
    const response = await model({ ...request, stream: false }, context);
    for (const item of response.output) if (item.type === 'function_call') {
      item.name = options.name ?? item.name; item.arguments = options.args ?? item.arguments; item.call_id = options.callId ?? item.call_id;
    }
    if (options.wrongFact && response.output_text.startsWith('{')) {
      const value = JSON.parse(response.output_text); value.facts[0].amountCents += 1;
      response.output_text = JSON.stringify(value);
    }
    if (request.stream) { context.onDelta(response.output_text.slice(0, 10)); context.onDelta(response.output_text.slice(10)); }
    return response;
  };
}
test('changed fixture, source ids, zero, empty and read failure retain different meanings', async () => {
  for (const [data, expected] of [
    [fixture, { status: 'found', amountCents: 12345, rowIds: ['new-zero', 'new-value'] }],
    [{ ...fixture, rows: [row('zero-only', 0)] }, { status: 'found', amountCents: 0, rowIds: ['zero-only'] }],
    [{ ...fixture, rows: [] }, { status: 'empty', amountCents: null, rowIds: [] }],
  ] as const) {
    const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？', data }, { simulatedModel: alteredModel({ callId: 'changed_id_93' }) });
    assert.equal(result.status, 'completed', result.error);
    assert.deepEqual(object(result.value).facts, [{ ...expected, filters: { month: '2026-10', region: '华南' }, dataset: 'replacement-v2', unit: '分' }]);
    assert.equal(result.events!.find(event => event.kind === 'tool-call')?.callId, 'changed_id_93');
  }
  for (const data of [null, undefined, {}, { ...fixture, readError: true }, { ...fixture, rows: [row('bad', -1)] }]) {
    const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？', data }, { simulatedModel: model });
    assert.equal(result.status, 'completed', result.error);
    assert.deepEqual(object(result.value).facts, []);
    assert.deepEqual(object(result.value).errors, [{ callId: 'south-call-77', code: 'data_unavailable' }]);
    assert.ok(result.events?.some(event => event.kind === 'error' && event.operationId));
  }
});

test('invalid names and arguments get same-id failure feedback before any tool executes', async () => {
  for (const options of [
    ...['unknown', 'constructor', 'toString', '__proto__'].map(name => ({ name })),
    ...['{', '{}', '{"month":"2026-13"}', '{"month":"2026-10","region":"美国"}', '{"month":"2026-10","execute":"delete"}'].map(args => ({ args })),
  ]) {
    const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？' }, { simulatedModel: alteredModel(options) });
    assert.equal(result.status, 'completed', result.error);
    assert.equal(result.events!.filter(event => event.kind === 'tool-call').length, 0);
    assert.equal(object((object(result.value).errors as unknown[])[0]).callId, 'south-call-77');
    assert.equal(result.events!.filter(event => event.kind === 'model-request').length, 2);
  }
});

test('invalid call ids and ungrounded final facts never become a completed answer', async () => {
  for (const callId of ['', 'x'.repeat(101), 'has spaces']) {
    const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？' }, { simulatedModel: alteredModel({ callId }) });
    assert.equal(result.status, 'failed');
    assert.equal(result.events!.filter(event => event.kind === 'tool-call').length, 0);
  }
  const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？' }, { simulatedModel: alteredModel({ wrongFact: true }) });
  assert.equal(result.status, 'failed');
  assert.match(result.error!, /grounding_error/);
});

import { structuredAnswerProject } from '../src/lib/project-course/structured';
import { projectLessons } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';

test('a personal S1 project continues by adding files and explicitly wiring existing entry, contracts, budget and prompt', async () => {
  const continued = structuredClone(structuredAnswerProject);
  continued.files['src/prompt.ts'] = "export const instructions = '保留我的简短语气。返回销售摘要 JSON。';\n";
  continued.files['src/main.ts'] = continued.files['src/main.ts'].replace('  const request =', "  input = input.trim();\n  if (input.startsWith('私密')) throw new Error('personal_input_guard');\n  const request =");
  for (const [file, content] of Object.entries(describeToolStarter.files)) if (!Object.hasOwn(continued.files, file)) continued.files[file] = content;
  // The guide explicitly changes these existing interfaces; adding missing files alone cannot wire them.
  continued.files['src/contracts.ts'] = continued.files['src/contracts.ts']
    .replace('input: string;', 'input: string | unknown[];\n  tools?: unknown[];')
    .replace('export interface Adapters {', 'export interface Adapters {\n  hasData: boolean; data: unknown;\n  registerTool<T>(name: string, handler: (args: T) => unknown): void;\n  tool(name: string, args: unknown, callId: string): Promise<unknown>;');
  continued.files['src/budget.ts'] = continued.files['src/budget.ts']
    .replace('contextWindow: 2048', 'contextWindow: 16384').replace('maxOutputTokens: 512', 'maxOutputTokens: 2048').replace('remainingOutputTokens: 512', 'remainingOutputTokens: 2048')
    .replace('input: string, instructions: string', 'input: string | unknown[], instructions: string, tools: unknown[] = []')
    .replace("typeof input !== 'string' || !input.trim()", "typeof input === 'string' ? !input.trim() : !Array.isArray(input) || !input.length")
    .replace('JSON.stringify({ input, instructions })', 'JSON.stringify({ input, instructions, tools })')
    .replace('return { input, instructions, max_output_tokens:', 'return { input, instructions, tools, max_output_tokens:');
  continued.files['src/prompt.ts'] = continued.files['src/prompt.ts'].replace('返回销售摘要 JSON。', '销售问题先查询 query_sales；终答 JSON 包含 answer、facts、errors，事实与回执一致。直接摘要继续 region/amountCents/source。');
  const salesMain = salesToolProject.files['src/main.ts'];
  continued.files['src/main.ts'] = continued.files['src/main.ts']
    .replace("import { parseAnswer } from './answer';", "import { parseAnswer } from './answer';\nimport { queryTool, callSchema } from './tool-contract';\nimport { registerSales, dispatch } from './tools';\nimport { parseGroundedAnswer } from './grounded-answer';")
    .replace('buildRequest(input, instructions)', 'buildRequest(input, instructions, [queryTool])')
    .replace('  const response =', '  registerSales(adapters);\n  const response =')
    .replace('  return { answer: parseAnswer(response.output_text) };\n}\n', salesMain.slice(salesMain.indexOf('  const calls =')));
  const first = await executeSandbox({ project: continued, input: '  2026-10 华南销售额是多少？  ' }, { simulatedModel: model });
  assert.equal(first.status, 'completed', first.error);
  assert.match(String((first.events!.find(event => event.kind === 'model-request')!.input as ModelRequest).instructions), /保留我的简短语气/);
  const guarded = await executeSandbox({ project: continued, input: '私密问题' }, { simulatedModel: model });
  assert.match(guarded.error!, /personal_input_guard/);
  assert.ok(!guarded.events?.some(event => event.kind === 'model-request'));
  const lesson = projectLessons.find(item => item.id === 'feedback-sales-facts')!;
  const report = await runProjectChecks(lesson, { project: continued, revision: 23 });
  assert.equal(report.status, 'passed', JSON.stringify(report.rows.filter(row => !row.passed)));
  assert.equal(report.snapshot?.revision, 23);
});

test('public tool checks accept equivalent summation and reject a plausible fixed total', async () => {
  const lesson = projectLessons.find(item => item.id === 'grounded-sales-challenge')!;
  const alternate = structuredClone(salesToolProject);
  alternate.files['src/query-sales.ts'] = alternate.files['src/query-sales.ts'].replace('const amountCents = selected.reduce((total, row) => total + row.amountCents, 0);', 'let amountCents = 0; for (const record of selected) amountCents += record.amountCents;');
  const passed = await runProjectChecks(lesson, { project: alternate, revision: 1 });
  assert.equal(passed.status, 'passed', JSON.stringify(passed.rows.filter(row => !row.passed)));
  alternate.files['src/query-sales.ts'] = alternate.files['src/query-sales.ts'].replace('let amountCents = 0; for (const record of selected) amountCents += record.amountCents;', 'const amountCents = 180000;');
  const failed = await runProjectChecks(lesson, { project: alternate, revision: 2 });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.rows.find(row => row.id === 'changed-data')?.passed, false);
});

test('sales flow preserves stream failure and cancellation behavior before tool dispatch', async () => {
  for (const scenario of ['stream-start-failure', 'stream-interrupted'] as const) {
    const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？', scenario }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'failed');
    assert.match(result.error!, scenario === 'stream-start-failure' ? /stream_start_failed/ : /stream_interrupted/);
    assert.equal(result.events!.filter(event => event.kind === 'tool-call').length, 0);
  }
  const controller = new AbortController();
  const stopped = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？' }, { simulatedModel: simulateProjectModel, signal: controller.signal, onEvent: event => { if (event.kind === 'text-delta') controller.abort(); } });
  assert.equal(stopped.status, 'stopped');
  assert.ok(stopped.outputText);
});

test('sales questions cannot complete with an unqueried S1-shaped answer', async () => {
  const response = JSON.stringify({ region: '华南', amountCents: 120000, source: 'invented' });
  const result = await executeSandbox({ project: salesToolProject, input: '2026-10 华南销售额是多少？' }, { simulatedModel: async (request, context) => { if (request.stream) context.onDelta(response); return { output_text: response, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: response }] }] }; } });
  assert.equal(result.status, 'failed');
  assert.match(result.error!, /missing_tool/);
});

import { runExerciseChecks } from '../src/lib/execution/check';
test('public check runner freezes input and data separately and keeps absent injection distinct', async () => {
  const source = { project: salesToolProject, revision: 4, lessonId: 'feedback-sales-facts', lessonVersion: '1', stage: 'S2' };
  const rules = { version: '1', checksVersion: '1', checks: [
    { id: 'default', label: 'default', input: '2026-10 华南销售额是多少？', verify: (result: import('../src/lib/execution/types').SandboxResult) => ({ passed: object((object(result.value).facts as unknown[])[0]).amountCents === 120000, evidence: result.status }) },
    { id: 'override', label: 'override', input: '2026-10 华南销售额是多少？', data: structuredClone(fixture), verify: (result: import('../src/lib/execution/types').SandboxResult) => ({ passed: object((object(result.value).facts as unknown[])[0]).amountCents === 12345, evidence: result.status }) },
  ] };
  let mutated = false;
  const report = await runExerciseChecks(rules, source, { execute: (request, options) => executeSandbox(request, { ...options, simulatedModel: model }), onProgress: () => { if (!mutated) { mutated = true; rules.checks[0].input = 'later'; rules.checks[1].data!.rows[0].amountCents = 999999; } } });
  assert.equal(report.status, 'passed', JSON.stringify(report.rows));
  assert.equal(report.snapshot?.revision, 4);
});
