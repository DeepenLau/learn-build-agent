import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

const project = (code: string) => ({ id: 'business-assistant', version: 'context-v1', entry: 'main.ts', files: { 'main.ts': code } });

test('a project captures one conversation separately from its question and fixture data', async () => {
  const conversation = { id: 'session-a', revision: 0, state: null };
  const request = { project: project(`export async function run(input, adapters) {
    const before = await adapters.session.load();
    await adapters.session.save({ turns: [input] });
    return { input, data: adapters.data, before, sessionId: adapters.session.id };
  }`), input: 'first question', data: { dataset: 'fixture' }, conversation };
  const running = executeSandbox(request);
  conversation.id = 'later-selection';
  const result = await running;
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(result.value, { input: 'first question', data: { dataset: 'fixture' }, before: null, sessionId: 'session-a' });
  assert.deepEqual(result.conversation, { id: 'session-a', revision: 0, state: { turns: ['first question'] } });
});

test('failed and stopped runs never publish a staged conversation write', async () => {
  const conversation = { id: 'session-a', revision: 2, state: { turns: ['old'] } };
  const failing = project(`export async function run(_input, adapters) { await adapters.session.save({ turns: ['must not commit'] }); throw new Error('failed after staging'); }`);
  assert.equal((await executeSandbox({ project: failing, conversation })).conversation, undefined);
  const controller = new AbortController();
  let started!: () => void, release!: () => void;
  const called = new Promise<void>(resolve => { started = resolve; });
  const running = executeSandbox({ project: project(`export async function run(_input, adapters) { await adapters.session.save({ turns: ['late'] }); return adapters.model({ input: 'wait' }); }`), conversation, mode: 'real' }, {
    signal: controller.signal, model: () => new Promise(resolve => { started(); release = () => resolve({ output_text: 'late', output: [] }); }),
  });
  await called; controller.abort();
  const stopped = await running; release();
  assert.equal(stopped.status, 'stopped'); assert.equal(stopped.conversation, undefined);
  assert.deepEqual(conversation.state, { turns: ['old'] });
});

import { contextProject } from '../src/lib/project-course/context-project';
import type { ModelHandler, ModelRequest } from '../src/lib/execution/types';

test('the same learner core saves complete output and appends the next question exactly once', async () => {
  const requests: ModelRequest[] = [];
  const model: ModelHandler = async (request, context) => {
    requests.push(structuredClone(request));
    const input = request.input as Record<string, unknown>[];
    const lastUser = input.findLastIndex(item => item.role === 'user');
    const current = input.slice(lastUser + 1);
    const receipt = current.find(item => item.type === 'function_call_output');
    let output, text;
    if (!receipt) {
      text = 'read current records';
      const month = input[lastUser].content === 'second question' ? '2026-09' : '2026-10';
      output = [
        { type: 'reasoning', id: 'reasoning-item', encrypted_content: 'opaque-provider-context', summary: [] },
        { type: 'message', role: 'assistant', phase: 'commentary', content: [{ type: 'output_text', text }] },
        { type: 'function_call', call_id: 'same-id-in-another-turn', name: 'query_sales', arguments: JSON.stringify({ month, region: '华东' }) },
      ];
    } else {
      const result = JSON.parse(String(receipt.output));
      text = JSON.stringify({ answer: 'current facts', facts: [result.fact], errors: [] });
      output = [{ type: 'message', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text }] }];
    }
    context.onDelta(text);
    return { output_text: text, output };
  };
  const data = { dataset: 'context-test', rows: [
    { id: 'oct', month: '2026-10', region: '华东', amountCents: 15, quantity: 1, channel: 'online', product: 'A' },
    { id: 'sep', month: '2026-09', region: '华东', amountCents: 9, quantity: 1, channel: 'online', product: 'A' },
  ] };
  const renamed = structuredClone(contextProject);
  renamed.files['src/my-session.ts'] = renamed.files['src/context-session.ts'];
  delete renamed.files['src/context-session.ts'];
  renamed.files['src/main.ts'] = renamed.files['src/main.ts'].replace("'./context-session'", "'./my-session'");
  const first = await executeSandbox({ project: renamed, input: 'first question', data, conversation: { id: 'one', revision: 0, state: null }, mode: 'real', budget: { timeMs: 5000 } }, { model });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const second = await executeSandbox({ project: renamed, input: 'second question', data, conversation: { ...first.conversation, revision: 1 }, mode: 'real', budget: { timeMs: 5000 } }, { model });
  assert.equal(second.status, 'completed', second.error);
  assert.deepEqual((second.value as { facts: { rowIds: string[] }[] }).facts[0].rowIds, ['sep']);
  const sent = requests[2].input as Record<string, unknown>[];
  assert.equal(sent.filter(item => item.role === 'user' && item.content === 'first question').length, 1);
  assert.equal(sent.filter(item => item.role === 'user' && item.content === 'second question').length, 1);
  assert.ok(sent.some(item => item.encrypted_content === 'opaque-provider-context'));
  assert.ok(sent.some(item => item.phase === 'final_answer'));
  assert.equal(sent.filter(item => item.type === 'function_call').length, 1);
  assert.equal(sent.filter(item => item.type === 'function_call_output').length, 1);
  assert.equal((second.conversation!.state as { turns: unknown[] }).turns.length, 2);
});

test('conversation identities stay strings and complete histories share one UTF-8 boundary', async () => {
  const echo = project(`export async function run(_input, adapters) { await adapters.session.save(adapters.data); return 'ok'; }`);
  const wrongId = await executeSandbox({ project: echo, conversation: JSON.parse('{"id":7,"revision":0,"state":null}'), data: null });
  assert.equal(wrongId.status, 'failed');
  for (const character of ['x', '中']) {
    const state = { schema: 1, id: 'one', next: 1, turns: [{ id: 'turn-0', items: [{ role: 'user', content: '' }, { type: 'message', role: 'assistant', content: 'ok' }] }] };
    const padding = 16000 - Buffer.byteLength(JSON.stringify(state));
    const size = Buffer.byteLength(character);
    state.turns[0].items[0].content = character.repeat(Math.floor(padding / size)) + ' '.repeat(padding % size);
    assert.equal(Buffer.byteLength(JSON.stringify(state)), 16000);
    const exact = await executeSandbox({ project: echo, conversation: { id: 'one', revision: 0, state: null }, data: state });
    assert.equal(exact.status, 'completed', exact.error);
    assert.deepEqual(exact.conversation?.state, state);
    state.turns[0].items[0].content += 'x';
    const oversized = await executeSandbox({ project: echo, conversation: { id: 'one', revision: 0, state: null }, data: state });
    assert.equal(oversized.status, 'failed'); assert.equal(oversized.conversation, undefined);
  }
});

test('incomplete historical tool feedback is rejected before any model request', async () => {
  let calls = 0;
  const state = { schema: 1, id: 'one', next: 1, turns: [{ id: 'turn-0', items: [
    { role: 'user', content: '2026-10 华东' },
    { type: 'message', role: 'assistant', content: 'preparing query' },
    { type: 'function_call', call_id: 'old', name: 'query_sales', arguments: '{"month":"2026-10"}' },
    { type: 'function_call_output', call_id: 'old', output: '{"ok":true}' },
  ] }] };
  const result = await executeSandbox({ project: contextProject, input: 'follow up', conversation: { id: 'one', revision: 0, state }, mode: 'real' }, { model: async () => { calls++; throw new Error('must not reach provider'); } });
  assert.equal(result.status, 'failed'); assert.equal(calls, 0); assert.match(result.error!, /context_error/);
});

import { simulateProjectModel } from '../src/lib/execution/project-simulation';

test('a simulated follow-up uses the saved month across a year boundary and a new conversation asks for an anchor', async () => {
  const data = { dataset: 'year-boundary', rows: [
    { id: 'jan', month: '2026-01', region: '华东', amountCents: 100, quantity: 1, channel: 'online', product: 'A' },
    { id: 'dec', month: '2025-12', region: '华东', amountCents: 80, quantity: 1, channel: 'online', product: 'A' },
  ] };
  const first = await executeSandbox({ project: contextProject, input: '2026-01 华东销售额', data, conversation: { id: 'one', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const next = await executeSandbox({ project: contextProject, input: '那上个月呢？', data, conversation: { ...first.conversation, revision: 1 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(next.status, 'completed', next.error);
  assert.deepEqual((next.value as { facts: { rowIds: string[] }[] }).facts[0].rowIds, ['dec']);
  assert.deepEqual(next.events?.find(event => event.kind === 'tool-call')?.input, { month: '2025-12', region: '华东' });
  const empty = await executeSandbox({ project: contextProject, input: '那上个月呢？', data, conversation: { id: 'new', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(empty.status, 'completed', empty.error);
  assert.deepEqual((empty.value as { facts: unknown[] }).facts, []);
  assert.equal(empty.events?.filter(event => event.kind === 'model-request').length, 1);
  assert.equal(empty.events?.filter(event => event.kind === 'tool-call').length, 0);
});

import { runExerciseChecks } from '../src/lib/execution/check';

test('the existing public check plan can continue isolated fixture conversations without using the learner session', async () => {
  const rows = [{ id: 'jan', month: '2026-01', region: '华东', amountCents: 100, quantity: 1, channel: 'online', product: 'A' }, { id: 'dec', month: '2025-12', region: '华东', amountCents: 80, quantity: 1, channel: 'online', product: 'A' }];
  const plan = { version: '1', checksVersion: 'context-1', data: { dataset: 'checks', rows }, budget: { timeMs: 5000 }, checks: [
    { id: 'first', label: '建立查询锚点', conversation: 'check-one', input: '2026-01 华东销售额', verify: (result: import('../src/lib/execution/types').SandboxResult) => ({ passed: JSON.stringify((result.value as { facts?: { rowIds: string[] }[] })?.facts?.[0]?.rowIds) === '["jan"]', evidence: result.error ?? 'first query' }) },
    { id: 'next', label: '继续同一完整历史', conversation: 'check-one', input: '那上个月呢？', verify: (result: import('../src/lib/execution/types').SandboxResult) => ({ passed: JSON.stringify((result.value as { facts?: { rowIds: string[] }[] })?.facts?.[0]?.rowIds) === '["dec"]', evidence: result.error ?? 'follow-up query' }) },
  ] };
  const report = await runExerciseChecks(plan, { project: contextProject, revision: 0, lessonId: 'context-probe', lessonVersion: '1', stage: 'S3' });
  assert.equal(report.status, 'passed', JSON.stringify(report.rows));
  assert.equal(report.rows.length, 2);
});

test('a process message before the final tool receipt does not complete a saved turn', async () => {
  let calls = 0;
  const state = { schema: 1, id: 'one', next: 1, turns: [{ id: 'turn-0', items: [
    { role: 'user', content: '2026-10 华东' },
    { type: 'function_call', call_id: 'old', name: 'query_sales', arguments: '{"month":"2026-10"}' },
    { type: 'message', role: 'assistant', content: 'still preparing query' },
    { type: 'function_call_output', call_id: 'old', output: '{"ok":true}' },
  ] }] };
  const result = await executeSandbox({ project: contextProject, input: 'follow up', conversation: { id: 'one', revision: 0, state }, mode: 'real' }, { model: async () => { calls++; throw new Error('must not reach provider'); } });
  assert.equal(result.status, 'failed'); assert.equal(calls, 0); assert.match(result.error!, /context_error/);
});

test('a delayed-final fixture is triggered by the current tool receipt, not an old conversation receipt', async () => {
  const first = await executeSandbox({ project: contextProject, input: '2026-10 华东销售额', conversation: { id: 'one', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const controller = new AbortController();
  const next = await executeSandbox({ project: contextProject, input: '2026-09 华东销售额', conversation: { ...first.conversation, revision: 1 }, scenario: 'loop-slow-final', budget: { timeMs: 1000 } }, {
    signal: controller.signal, simulatedModel: (request, context) => simulateProjectModel(request, context, 'loop-slow-final'),
    onEvent: event => { if (event.kind === 'tool-result') controller.abort(); },
  });
  assert.equal(next.status, 'stopped', next.error);
  assert.equal(next.events?.filter(event => event.kind === 'tool-result').length, 1);
  assert.equal(next.conversation, undefined);
});

test('comparison after a saved query obtains both current facts again before computing growth', async () => {
  const first = await executeSandbox({ project: contextProject, input: '2026-10 华东线下销售额', conversation: { id: 'compare', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const compared = await executeSandbox({ project: contextProject, input: '比较2026-09与2026-10华东线下销售额', conversation: { ...first.conversation, revision: 1 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(compared.status, 'completed', compared.error);
  const facts = (compared.value as { facts: { kind?: string; deltaCents?: number; growthRate?: number; rowIds: string[] }[] }).facts;
  const comparison = facts.find(fact => fact.kind === 'comparison')!;
  assert.equal(comparison.deltaCents, 10000); assert.equal(comparison.growthRate, 0.2); assert.deepEqual([...comparison.rowIds].sort(), ['s2', 's6']);
  assert.deepEqual(compared.events?.filter(event => event.kind === 'tool-call').map(event => event.label), ['query_sales', 'query_sales', 'compare_sales']);
});

import { salesComparisonProject } from '../src/lib/project-course/sales-query-projects';
import { contextStarter } from '../src/lib/project-course/context-project';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';

test('a personal query project continues through the documented session wiring without replacing its entry guards, prompt or data', async () => {
  const personal = structuredClone(salesComparisonProject);
  personal.files['src/main.ts'] = personal.files['src/main.ts'].replace('  registerSales(adapters);', "  const prepared = input.trim();\n  if (!prepared) throw new Error('personal guard stays');\n  registerSales(adapters);").replace('runAgent(input, adapters, instructions)', 'runAgent(prepared, adapters, instructions)');
  personal.files['src/prompt.ts'] = personal.files['src/prompt.ts'].replace("';", " 个人角色：我的门店助理。';");
  personal.files['src/sales-data.ts'] = personal.files['src/sales-data.ts'].replace('"amountCents": 50000', '"amountCents": 51001');
  const memory = new Map<string, string>();
  const drafts = new ProjectDraftStore(() => ({ getItem: key => memory.get(key) ?? null, setItem: (key, value) => { memory.set(key, value); } }));
  await drafts.load({ lessonId: 'debug-sales-query', stage: 'S2', kind: 'starter', project: personal });
  assert.equal(await drafts.addProvidedFiles(contextStarter), true);
  assert.equal(drafts.getSnapshot().record!.current.project.files['src/main.ts'], personal.files['src/main.ts']);
  drafts.edit('src/contracts.ts', personal.files['src/contracts.ts'].replace('export interface Adapters {', 'export interface Adapters {\n  session?: { id: string; load(): Promise<unknown>; save(value: unknown): Promise<void> };'));
  // This preceding agent had no private loop edits; apply the displayed context delta while retaining the query stage's tools and limits.
  drafts.edit('src/agent.ts', contextProject.files['src/agent.ts']);
  const entry = personal.files['src/main.ts']
    .replace("import { runAgent } from './agent';", "import { runAgent } from './agent';\nimport { readSession, historyFor, appendTurn } from './context-session';\nimport { contextInstructions } from './context-prompt';")
    .replace('  registerSales(adapters);', "  const session = readSession(await adapters.session?.load() ?? null, adapters.session?.id ?? 'temporary');\n  registerSales(adapters);\n  let completed: unknown[] | undefined;")
    .replace('  return runAgent(prepared, adapters, instructions);', "  const answer = await runAgent(prepared, adapters, instructions + '\\n' + contextInstructions, { items: historyFor(session), onTurn: items => { completed = items; } });\n  if (!completed) throw new Error('incomplete turn');\n  await adapters.session?.save(appendTurn(session, completed));\n  return answer;");
  drafts.edit('src/main.ts', entry); assert.equal(await drafts.flush(), true);
  const current = drafts.getSnapshot().record!.current.project;
  assert.equal(current.files['src/prompt.ts'], personal.files['src/prompt.ts']);
  assert.equal(current.files['src/sales-data.ts'], personal.files['src/sales-data.ts']);
  assert.equal(current.files['src/limits.ts'], personal.files['src/limits.ts']);
  const first = await executeSandbox({ project: current, input: '  2026-10 华东线下销售额  ', conversation: { id: 'personal', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const sent = first.events?.find(event => event.kind === 'model-request')?.input as ModelRequest;
  assert.match(sent.instructions!, /个人角色：我的门店助理/);
  assert.equal((sent.input as { role: string; content: string }[])[0].content, '2026-10 华东线下销售额');
  const next = await executeSandbox({ project: current, input: '那上个月呢？', conversation: { ...first.conversation, revision: 1 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(next.status, 'completed', next.error);
  assert.equal((next.value as { facts: { amountCents: number }[] }).facts[0].amountCents, 51001);
  const empty = await executeSandbox({ project: current, input: ' ', conversation: { id: 'personal', revision: 2, state: next.conversation!.state } });
  assert.match(empty.error!, /personal guard stays/); assert.equal(empty.conversation, undefined);
});
