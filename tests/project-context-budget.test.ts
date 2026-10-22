import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { ModelRequest } from '../src/lib/execution/types';
import { contextBudgetProject } from '../src/lib/project-course/context-budget-projects';

const oldTurn = (id: number) => ({ id: 'turn-' + id, items: [{ role: 'user', content: 'old question ' + id + ' x'.repeat(100) }, { type: 'message', role: 'assistant', content: 'old answer ' + id + ' y'.repeat(100) }] });
const state = { schema: 1, id: 'budget-session', next: 3, turns: [oldTurn(0), oldTurn(1), oldTurn(2)] };
const final = JSON.stringify({ answer: '可以查询销售事实。', facts: [], errors: [] });

test('the actual request selects two, one or zero whole turns while retaining fixed inputs and reserved output', async () => {
  for (const [window, prior] of [[5000, 2], [4000, 1], [3400, 0]] as const) {
    const project = structuredClone(contextBudgetProject);
    project.files['src/context-policy.ts'] = `export const contextPolicy = { contextWindow: ${window}, maxOutputTokens: 256, remainingOutputTokens: 256, safetyMargin: 128, maxHistoryTurns: 2 };`;
    const requests: ModelRequest[] = [];
    const result = await executeSandbox({ project, input: '介绍当前能力', conversation: { id: state.id, revision: 0, state }, mode: 'real' }, { model: async (request, context) => { requests.push(request); context.onDelta(final); return { output_text: final, output: [{ type: 'message', role: 'assistant', content: final }] }; } });
    assert.equal(result.status, 'completed', result.error);
    assert.equal(requests.length, 1);
    const request = requests[0], items = request.input as { role?: string; content?: string }[];
    assert.equal(items.filter(item => item.role === 'user').length, prior + 1, `window=${window} inputBytes=${Buffer.byteLength(JSON.stringify({input:request.input,instructions:request.instructions,tools:request.tools}))}`);
    assert.equal(items.at(-1)?.content, '介绍当前能力');
    assert.match(request.instructions!, /连续追问/); assert.equal(request.tools?.length, 3);
    assert.equal(request.max_output_tokens, 256);
    assert.ok(Buffer.byteLength(JSON.stringify({ input: request.input, instructions: request.instructions, tools: request.tools })) + 256 + 128 < window);
  }
});

test('zero historical turns is explicit and fixed-cost overflow dispatches no model request', async () => {
  const project = structuredClone(contextBudgetProject);
  project.files['src/context-policy.ts'] = 'export const contextPolicy = { contextWindow: 5000, maxOutputTokens: 256, remainingOutputTokens: 128, safetyMargin: 128, maxHistoryTurns: 0 };';
  const requests: ModelRequest[] = [];
  const model = async (request: ModelRequest, context: { onDelta: (text: string) => void }) => { requests.push(request); context.onDelta(final); return { output_text: final, output: [{ type: 'message', role: 'assistant', content: final }] }; };
  const result = await executeSandbox({ project, input: '介绍当前能力', conversation: { id: state.id, revision: 0, state }, mode: 'real' }, { model });
  assert.equal(result.status, 'completed', result.error);
  assert.equal((requests[0].input as { role?: string }[]).filter(item => item.role === 'user').length, 1);
  assert.equal(requests[0].max_output_tokens, 128);
  requests.length = 0;
  const exhausted = await executeSandbox({ project, input: '中'.repeat(1600), conversation: { id: state.id, revision: 0, state }, mode: 'real' }, { model });
  assert.equal(exhausted.status, 'failed'); assert.match(exhausted.error!, /budget_error/);
  assert.equal(requests.length, 0); assert.equal(exhausted.conversation, undefined);
});

import { contextCompactProject } from '../src/lib/project-course/context-budget-projects';
const sourceFact = { status: 'found', filters: { month: '2026-09', region: '华东', channel: 'online' }, amountCents: 42001, rowIds: ['online-source'], dataset: 'compact-check', unit: '分' };
const verboseTurn = { id: 'turn-0', items: [
  { role: 'user', content: '2026-09 华东线上销售额' },
  { type: 'reasoning', id: 'reasoning-0', summary: [] },
  { type: 'function_call', call_id: 'query-original-id', name: 'query_sales', arguments: '{"month":"2026-09","region":"华东","channel":"online"}' },
  { type: 'function_call_output', call_id: 'query-original-id', output: JSON.stringify({ ok: true, fact: sourceFact, displayExplanation: '重复展示说明'.repeat(100) }) },
  { type: 'message', role: 'assistant', content: JSON.stringify({ answer: '已查询', facts: [sourceFact], errors: [] }) },
] };

test('tool-result compaction changes the next actual request while preserving facts, pairing and saved original output', async () => {
  const requests: ModelRequest[] = [];
  const result = await executeSandbox({ project: contextCompactProject, input: '介绍当前能力', conversation: { id: state.id, revision: 0, state: { ...state, next: 1, turns: [verboseTurn] } }, mode: 'real' }, { model: async (request, context) => { requests.push(request); context.onDelta(final); return { output_text: final, output: [{ type: 'message', role: 'assistant', content: final }] }; } });
  assert.equal(result.status, 'completed', result.error);
  const items = requests[0].input as { type?: string; call_id?: string; output?: string }[];
  const output = items.find(item => item.type === 'function_call_output')!;
  assert.equal(output.call_id, 'query-original-id'); assert.deepEqual(JSON.parse(output.output!), { ok: true, fact: sourceFact });
  assert.ok(items.some(item => item.type === 'function_call' && item.call_id === output.call_id));
  assert.ok(items.some(item => item.type === 'reasoning'));
  assert.ok(output.output!.length < verboseTurn.items[3].output!.length);
  assert.match(JSON.stringify(result.conversation?.state), /displayExplanation/);
});

import { contextSummaryProject } from '../src/lib/project-course/context-budget-projects';
test('a zero-turn window sends a verified historical fact summary and migrates the old conversation on success', async () => {
  const project = structuredClone(contextSummaryProject);
  project.files['src/context-policy.ts'] = 'export const contextPolicy = { contextWindow: 8000, maxOutputTokens: 256, remainingOutputTokens: 256, safetyMargin: 128, maxHistoryTurns: 0 };';
  const requests: ModelRequest[] = [];
  const result = await executeSandbox({ project, input: '介绍当前能力', conversation: { id: state.id, revision: 0, state: { ...state, next: 1, turns: [verboseTurn] } }, mode: 'real' }, { model: async (request, context) => { requests.push(request); context.onDelta(final); return { output_text: final, output: [{ type: 'message', role: 'assistant', content: final }] }; } });
  assert.equal(result.status, 'completed', result.error);
  const items = requests[0].input as { role?: string; type?: string; content?: string }[];
  const summary = items.filter(item => item.role === 'assistant').map(item => { try { return JSON.parse(item.content!); } catch { return null; } }).find(item => item?.kind === 'context_summary');
  assert.ok(summary, 'the actual next model input contains removed evidence');
  assert.deepEqual(summary.facts, [sourceFact]); assert.equal(summary.needsRequery, true); assert.equal(summary.certainty, 'historical');
  assert.equal(items.filter(item => item.role === 'user').length, 1); assert.equal(items.some(item => item.type === 'function_call_output'), false);
  assert.ok(!requests[0].instructions!.includes('42001'));
  assert.equal((result.conversation?.state as { schema: number }).schema, 2);
});

import { simulateProjectModel } from '../src/lib/execution/project-simulation';
test('a follow-up with no raw historical turns uses summary conditions to query fresh data', async () => {
  const project = structuredClone(contextSummaryProject);
  project.files['src/context-policy.ts'] = 'export const contextPolicy = { contextWindow: 10000, maxOutputTokens: 2048, remainingOutputTokens: 2048, safetyMargin: 128, maxHistoryTurns: 0 };';
  const data = { dataset: 'summary-followup', rows: [
    { id: 'aug-online', month: '2026-08', region: '华东', channel: 'online', amountCents: 17001, quantity: 1, product: 'A' },
    { id: 'aug-offline-noise', month: '2026-08', region: '华东', channel: 'offline', amountCents: 900000, quantity: 1, product: 'A' },
  ] };
  const result = await executeSandbox({ project, input: '那上个月呢？', data, conversation: { id: state.id, revision: 0, state: { ...state, next: 1, turns: [verboseTurn] } }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  const facts = (result.value as { facts: unknown[] }).facts;
  assert.deepEqual(facts, [{ status: 'found', amountCents: 17001, rowIds: ['aug-online'], filters: { month: '2026-08', region: '华东', channel: 'online' }, dataset: 'summary-followup', unit: '分' }]);
  assert.equal(result.events?.filter(event => event.kind === 'tool-call').length, 1);
});

test('byte-limited conversation retention never replaces a newer summary fact with an older evicted turn', async () => {
  const turns = Array.from({ length: 8 }, (_, index) => {
    const fact = { ...sourceFact, amountCents: index + 1, rowIds: ['source-' + index] };
    return { id: 'turn-' + index, items: [
      { role: 'user', content: '2026-09 华东线上销售额 ' + 'x'.repeat(1100) },
      { type: 'function_call', call_id: 'query-' + index, name: 'query_sales', arguments: '{"month":"2026-09","region":"华东","channel":"online"}' },
      { type: 'function_call_output', call_id: 'query-' + index, output: JSON.stringify({ ok: true, fact }) },
      { type: 'message', role: 'assistant', content: JSON.stringify({ answer: '历史查询', facts: [fact], errors: [] }) },
    ] };
  });
  const initial = { schema: 1, id: state.id, next: 8, turns };
  assert.ok(Buffer.byteLength(JSON.stringify(initial)) <= 16000);
  const result = await executeSandbox({ project: contextSummaryProject, input: '介绍当前能力 ' + 'x'.repeat(1400), conversation: { id: state.id, revision: 0, state: initial }, mode: 'real' }, { model: async (_request, context) => { context.onDelta(final); return { output_text: final, output: [{ type: 'message', role: 'assistant', content: final }] }; } });
  assert.equal(result.status, 'completed', result.error);
  const saved = result.conversation!.state as { turns: unknown[]; summary: { facts: typeof sourceFact[] } };
  assert.ok(Buffer.byteLength(JSON.stringify(saved)) <= 16000); assert.ok(saved.turns.length < 8);
  assert.equal(saved.summary.facts[0].amountCents, 7); assert.deepEqual(saved.summary.facts[0].rowIds, ['source-6']);
});

import { contextSummaryChallengeStarter } from '../src/lib/project-course/context-budget-projects';
const validSummary = { schema: 1, facts: [sourceFact], evidence: [{ turnId: 'turn-0', question: '2026-09 华东线上销售额', call: verboseTurn.items[2], fact: structuredClone(sourceFact) }], needsRequery: true, certainty: 'historical', omitted: 0, unresolved: [] };
test('semantically wrong summaries fail before dispatch and repaired projection restores the scoped request', async () => {
  for (const mutate of [
    (summary: typeof validSummary) => { delete (summary.facts[0].filters as { channel?: string }).channel; },
    (summary: typeof validSummary) => { summary.facts[0].amountCents++; },
    (summary: typeof validSummary) => { summary.facts[0].rowIds = ['wrong-source']; },
    (summary: typeof validSummary) => { summary.certainty = 'current'; },
    (summary: typeof validSummary) => { summary.needsRequery = false; },
  ]) {
    const summary = structuredClone(validSummary); mutate(summary);
    const result = await executeSandbox({ project: contextSummaryProject, input: '那上个月呢？', conversation: { id: state.id, revision: 1, state: { schema: 2, id: state.id, next: 1, turns: [], summary } } }, { simulatedModel: simulateProjectModel });
    assert.equal(result.status, 'failed', JSON.stringify(summary)); assert.match(result.error!, /summary_error/);
    assert.ok(!result.events?.some(event => event.kind === 'model-request')); assert.equal(result.conversation, undefined);
  }
  const data = { dataset: 'repair-summary', rows: [
    { id: 'online-changed', month: '2026-08', region: '华东', channel: 'online', amountCents: 23009, quantity: 1, product: 'A' },
    { id: 'offline-noise', month: '2026-08', region: '华东', channel: 'offline', amountCents: 900000, quantity: 1, product: 'A' },
  ] };
  const run = (project: typeof contextSummaryProject) => executeSandbox({ project, input: '那上个月呢？', data, conversation: { id: state.id, revision: 1, state: { schema: 2, id: state.id, next: 1, turns: [], summary: validSummary } }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  const faulty = await run(contextSummaryChallengeStarter), repaired = await run(contextSummaryProject);
  assert.equal(faulty.status, 'completed', faulty.error); assert.equal(repaired.status, 'completed', repaired.error);
  assert.equal((faulty.value as { facts: { amountCents: number }[] }).facts[0].amountCents, 923009);
  assert.equal((repaired.value as { facts: { amountCents: number }[] }).facts[0].amountCents, 23009);
  const calls = (result: typeof repaired) => result.events?.filter(event => event.kind === 'tool-call').map(event => event.input);
  assert.notDeepEqual(calls(faulty), calls(repaired));
  assert.deepEqual((repaired.value as { facts: { rowIds: string[] }[] }).facts[0].rowIds, ['online-changed']);
});


test('an accidental summary amount edit cannot also mutate its retained original evidence', async () => {
  const project = structuredClone(contextSummaryProject);
  project.files['src/context-summary.ts'] = project.files['src/context-summary.ts'].replace('return readSummary(candidate);', "if (candidate.facts[0] && 'amountCents' in candidate.facts[0] && candidate.facts[0].amountCents !== null) candidate.facts[0].amountCents++;\n  return readSummary(candidate);");
  const result = await executeSandbox({ project, input: '介绍当前能力', conversation: { id: state.id, revision: 0, state: { ...state, next: 1, turns: [verboseTurn] } } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'failed'); assert.match(result.error!, /summary_error/);
  assert.ok(!result.events?.some(event => event.kind === 'model-request'));
});

test('retrieved memory remains input data, is charged with the summary, and never enters saved conversation turns', async () => {
  const memory = { kind: 'retrieved_memory', entries: [{ id: 'preference-one', kind: 'style', key: 'tone', value: 'brief', source: 'explicit-user', createdAt: '2026-10-22T00:00:00Z', expiresAt: '2026-11-22T00:00:00Z' }] };
  const withMemory = (value: unknown) => {
    const project = structuredClone(contextSummaryProject);
    project.files['src/main.ts'] = project.files['src/main.ts'].replace('items: historyFor(session)', `items: [${JSON.stringify({ type: 'message', role: 'assistant', content: JSON.stringify(value) })}, ...historyFor(session)]`);
    return project;
  };
  const result = await executeSandbox({ project: withMemory(memory), input: '介绍当前能力', conversation: { id: 'memory-prefix', revision: 0, state: null } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  const request = result.events!.find(event => event.kind === 'model-request')!.input as ModelRequest;
  assert.ok(JSON.stringify(request.input).includes('preference-one')); assert.ok(!request.instructions!.includes('preference-one'));
  assert.ok(!JSON.stringify(result.conversation?.state).includes('preference-one'));
  const oversized = await executeSandbox({ project: withMemory({ ...memory, entries: [{ ...memory.entries[0], value: '中'.repeat(5000) }] }), input: '介绍当前能力', conversation: { id: 'memory-prefix', revision: 0, state: null } }, { simulatedModel: simulateProjectModel });
  assert.equal(oversized.status, 'failed'); assert.match(oversized.error!, /budget_error/); assert.ok(!oversized.events?.some(event => event.kind === 'model-request'));
});

test('an unresolved latest query never falls back to an older summary scope, and a later explicit query restores the anchor', async () => {
  const failedTurn = { id: 'turn-1', items: [
    { role: 'user', content: '2026-10 华北线上销售额' },
    { type: 'function_call', call_id: 'failed-query', name: 'query_sales', arguments: '{"month":"2026-10","region":"华北","channel":"online"}' },
    { type: 'function_call_output', call_id: 'failed-query', output: '{"ok":false,"code":"data_unavailable"}' },
    { type: 'message', role: 'assistant', content: '{"answer":"没有取得当前事实","facts":[],"errors":[{"callId":"failed-query","code":"data_unavailable"}]}' },
  ] };
  for (const count of [2, 0]) {
    const project = structuredClone(contextSummaryProject);
    project.files['src/context-policy.ts'] = project.files['src/context-policy.ts'].replace('maxHistoryTurns: 2', `maxHistoryTurns: ${count}`);
    const result = await executeSandbox({ project, input: '那上个月呢？', conversation: { id: state.id, revision: 1, state: { schema: 2, id: state.id, next: 2, turns: [failedTurn], summary: validSummary } }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
    assert.equal(result.status, 'completed', result.error); assert.deepEqual((result.value as { facts: unknown[] }).facts, []);
    assert.ok(!result.events?.some(event => event.kind === 'tool-call'));
    const explicit = await executeSandbox({ project, input: '2026-10 华东线上销售额', conversation: { ...result.conversation!, revision: 2 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
    assert.equal(explicit.status, 'completed', explicit.error);
    const continued = await executeSandbox({ project, input: '那上个月呢？', conversation: { ...explicit.conversation!, revision: 3 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
    assert.equal(continued.status, 'completed', continued.error); assert.deepEqual((continued.value as { facts: { rowIds: string[] }[] }).facts[0].rowIds, ['s1']);
  }
});
