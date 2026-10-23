import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { ModelRequest, ProjectSource } from '../src/lib/execution/types';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { analysisProject } from '../src/lib/project-course/analysis-projects';
import { contextSummaryProject } from '../src/lib/project-course/context-budget-projects';
import { withAnalysisContext } from '../src/lib/project-course/analysis-context-source';
import { taskContextSource } from '../src/lib/project-course/task-context-source';
import { analysisRepairProject } from '../src/lib/project-course/analysis-repair-projects';

const question = '分析2026-10华东线上销售额并生成JSON';
const data = { dataset: 'analysis-history', rows: [
  { id: 'current-online', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 7300, quantity: 4 },
  { id: 'old-online', month: '2026-09', region: '华东', channel: 'online', product: 'A', amountCents: 2100, quantity: 2 },
  { id: 'offline-noise', month: '2026-09', region: '华东', channel: 'offline', product: 'B', amountCents: 990000, quantity: 50 },
] };
type Item = Record<string, unknown>;
async function actualTurn(project: ProjectSource) {
  const requests: ModelRequest[] = [];
  const result = await executeSandbox({ project, input: question, data, budget: { timeMs: 5000, outputChars: 32000 } }, {
    simulatedModel: async (request, context) => { requests.push(structuredClone(request)); return simulateProjectModel(request, context); },
  });
  assert.equal(result.status, 'completed', result.error);
  assert.ok(result.events?.some(event => event.kind === 'analysis-result'));
  const items = structuredClone(requests.at(-1)!.input) as Item[];
  items.push({ type: 'message', role: 'assistant', content: JSON.stringify(result.value) });
  return { id: 'turn-0', items };
}
function historicalProject() {
  const files = withAnalysisContext(contextSummaryProject.files);
  return { ...contextSummaryProject, files: { ...files,
    'src/context-policy.ts': 'export const contextPolicy = { contextWindow: 16384, maxOutputTokens: 2048, remainingOutputTokens: 2048, safetyMargin: 128, maxHistoryTurns: 0 };',
    'src/task-context.ts': taskContextSource,
    'src/capture.ts': "import { captureTaskContext } from './task-context'; export async function run(input, adapters) { return captureTaskContext(adapters); }",
  } };
}
const conversation = (turn: { id: string; items: Item[] }) => ({ id: 'analysis-session', revision: 1, state: { schema: 1, id: 'analysis-session', next: 1, turns: [turn] } });

test('an actual analysis becomes a small historical scope for the next request and a captured task', async () => {
  const turn = await actualTurn(analysisProject), project = historicalProject();
  const result = await executeSandbox({ project, input: '那上个月呢？', data, conversation: conversation(turn), budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual((result.value as { facts: { amountCents: number; rowIds: string[] }[] }).facts.map(fact => [fact.amountCents, fact.rowIds]), [[2100, ['old-online']]]);
  const captured = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
  assert.equal(captured.status, 'completed', captured.error);
  const saved = captured.value as { turns: unknown[]; summary: { facts: { filters: unknown; amountCents: number; rowIds: string[] }[]; certainty: string; needsRequery: boolean } };
  assert.deepEqual(saved.turns, []);
  assert.deepEqual(saved.summary.facts[0].filters, { month: '2026-10', region: '华东', channel: 'online' });
  assert.equal(saved.summary.facts[0].amountCents, 7300);
  assert.deepEqual(saved.summary.facts[0].rowIds, ['current-online']);
  assert.equal(saved.summary.certainty, 'historical'); assert.equal(saved.summary.needsRequery, true);
  assert.ok(Buffer.byteLength(JSON.stringify(saved)) < 5000);
  assert.ok(!JSON.stringify(saved).includes('export function analyze'));
});

test('a verified repair preserves the original failure but restores a historical anchor after task capture and reload', async () => {
  const turn = await actualTurn(analysisRepairProject), project = historicalProject();
  const captured = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
  assert.equal(captured.status, 'completed', captured.error);
  const saved = captured.value as { id: string; summary: { unresolved: string[]; latestUnresolved: boolean; evidence: Item[] } };
  assert.deepEqual(saved.summary.unresolved, ['analysis_validation']);
  assert.equal(saved.summary.latestUnresolved, false);
  assert.equal(saved.summary.evidence.length, 1);
  assert.ok(!JSON.stringify(saved).includes('export function analyze'));
  const requests: ModelRequest[] = [];
  const result = await executeSandbox({ project, input: '那上个月呢？', data, conversation: { id: saved.id, revision: 2, state: JSON.parse(JSON.stringify(saved)) }, budget: { timeMs: 5000 } }, {
    simulatedModel: async (request, context) => { requests.push(structuredClone(request)); return simulateProjectModel(request, context); },
  });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual((result.value as { facts: { amountCents: number; rowIds: string[] }[] }).facts.map(fact => [fact.amountCents, fact.rowIds]), [[2100, ['old-online']]]);
  const summaries = (requests[0].input as Item[]).filter(item => item.role === 'assistant').map(item => JSON.parse(String(item.content)));
  const summary = summaries.find(item => item.kind === 'context_summary');
  assert.deepEqual(summary.anchor, { month: '2026-10', region: '华东', channel: 'online' });
  assert.equal(summary.needsRequery, true); assert.equal(summary.certainty, 'historical');
});

test('a failed repair consumes the original target and later claimed success cannot enter task history', async () => {
  const turn = await actualTurn(analysisRepairProject), project = historicalProject();
  const index = turn.items.findIndex(item => item.type === 'function_call' && item.name === 'repair_analysis');
  const repair = turn.items[index];
  turn.items.splice(index, 0,
    { ...repair, call_id: 'failed-repair', arguments: JSON.stringify({ ...JSON.parse(String(repair.arguments)), baseDigest: '0'.repeat(64) }) },
    { type: 'function_call_output', call_id: 'failed-repair', output: JSON.stringify({ ok: false, code: 'repair_stale_base' }) },
  );
  const captured = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
  assert.equal(captured.status, 'failed');
  assert.match(captured.error ?? '', /summary_error/);
});

test('range changes, unknown repairs and broken pairing cannot become analysis history', async () => {
  const actual = await actualTurn(analysisRepairProject), project = historicalProject();
  const changeArgs = (turn: typeof actual, name: string, mutate: (value: Item) => void) => {
    const call = turn.items.find(item => item.type === 'function_call' && item.name === name)!;
    const args = JSON.parse(String(call.arguments)); mutate(args); call.arguments = JSON.stringify(args);
  };
  const changeReceipt = (turn: typeof actual, mutate: (value: Item) => void) => {
    const call = turn.items.find(item => item.type === 'function_call' && item.name === 'repair_analysis')!;
    const output = turn.items.find(item => item.type === 'function_call_output' && item.call_id === call.call_id)!;
    const receipt = JSON.parse(String(output.output)); mutate(receipt); output.output = JSON.stringify(receipt);
  };
  const cases: [string, (turn: typeof actual) => void][] = [
    ['original channel', turn => changeArgs(turn, 'analyze_sales', args => { (args.filters as Item).channel = 'offline'; })],
    ['unknown original', turn => changeArgs(turn, 'repair_analysis', args => { args.analysisId = 'not-this-analysis'; })],
    ['stale digest', turn => changeArgs(turn, 'repair_analysis', args => { args.baseDigest = '0'.repeat(64); })],
    ['missing channel', turn => changeReceipt(turn, receipt => { delete ((receipt.fact as Item).filters as Item).channel; })],
    ['invented money', turn => changeReceipt(turn, receipt => { (receipt.fact as Item).amountCents = 1; })],
    ['invented source', turn => changeReceipt(turn, receipt => { (receipt.fact as Item).rowIds = ['invented']; })],
    ['wrong review origin', turn => changeReceipt(turn, receipt => { (receipt.review as Item).before = 'not-this-analysis'; })],
    ['wrong artifact', turn => changeReceipt(turn, receipt => { (receipt.artifact as Item).id = 'not-reviewed'; })],
    ['unaccepted review', turn => changeReceipt(turn, receipt => { (receipt.review as Item).accepted = false; })],
    ['orphan output', turn => { turn.items = turn.items.filter(item => item.type !== 'function_call' || item.name !== 'analyze_sales'); }],
    ['repair requested before failure', turn => { const index = turn.items.findIndex(item => item.type === 'function_call' && item.name === 'repair_analysis'); const [call] = turn.items.splice(index, 1); const output = turn.items.findIndex(item => item.type === 'function_call_output'); turn.items.splice(output, 0, call); }],
  ];
  for (const [label, mutate] of cases) {
    const turn = structuredClone(actual); mutate(turn);
    const result = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
    assert.equal(result.status, 'failed', label); assert.equal(result.conversation, undefined, label);
  }
});

test('the current analysis and repair requests retain artifact and repair evidence through compaction', async () => {
  const files = { ...analysisRepairProject.files };
  for (const path of ['src/context-session.ts', 'src/context-summary.ts', 'src/context-compact.ts', 'src/context-budget.ts', 'src/context-policy.ts', 'src/budget.ts']) files[path] = contextSummaryProject.files[path];
  const project = { ...analysisRepairProject, files: withAnalysisContext(files) };
  const requests: ModelRequest[] = [];
  const result = await executeSandbox({ project, input: question, data, budget: { timeMs: 5000, outputChars: 32000 } }, {
    simulatedModel: async (request, context) => { requests.push(structuredClone(request)); return simulateProjectModel(request, context); },
  });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(result.events?.filter(event => event.kind === 'analysis-result').length, 2);
  for (const event of result.events!.filter(event => event.kind === 'tool-result')) {
    const output = (requests.at(-1)!.input as Item[]).find(item => item.type === 'function_call_output' && item.call_id === event.callId);
    assert.ok(output); assert.deepEqual(JSON.parse(String(output.output)), event.output);
  }
});

test('ordinary sales evidence still produces a fresh scoped query and incomplete analysis cannot clear older failures', async () => {
  const original = await executeSandbox({ project: contextSummaryProject, input: '2026-10 华东线上销售额', data, conversation: { id: 'analysis-session', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(original.status, 'completed', original.error);
  const project = historicalProject();
  const next = await executeSandbox({ project, input: '那上个月呢？', data, conversation: original.conversation, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(next.status, 'completed', next.error);
  assert.deepEqual((next.value as { facts: { amountCents: number; rowIds: string[] }[] }).facts.map(fact => [fact.amountCents, fact.rowIds]), [[2100, ['old-online']]]);
  const turn = await actualTurn(analysisRepairProject);
  const repair = turn.items.find(item => item.type === 'function_call' && item.name === 'repair_analysis')!;
  const output = turn.items.find(item => item.type === 'function_call_output' && item.call_id === repair.call_id)!;
  output.output = JSON.stringify({ ok: false, code: 'analysis_failed' });
  const captured = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
  assert.equal(captured.status, 'completed', captured.error);
  assert.deepEqual((captured.value as { summary: { facts: unknown[] } }).summary.facts, []);
  assert.equal((captured.value as { summary: { latestUnresolved: boolean } }).summary.latestUnresolved, true);
});

test('an invalid JSON repair remains auditable without inventing a consumed analysis target or a fact', async () => {
  const turn = { id: 'turn-0', items: [
    { role: 'user', content: '修复上次分析' },
    { type: 'function_call', call_id: 'invalid-repair', name: 'repair_analysis', arguments: '{' },
    { type: 'function_call_output', call_id: 'invalid-repair', output: JSON.stringify({ ok: false, code: 'invalid_json' }) },
    { type: 'message', role: 'assistant', content: '参数不是合法 JSON，本次没有执行修复。' },
  ] };
  const project = historicalProject();
  const result = await executeSandbox({ project: { ...project, entry: 'src/capture.ts' }, conversation: conversation(turn), budget: { timeMs: 5000 } });
  assert.equal(result.status, 'completed', result.error);
  const saved = result.value as { summary: { facts: unknown[]; unresolved: string[]; latestUnresolved: boolean } };
  assert.deepEqual(saved.summary.facts, []);
  assert.deepEqual(saved.summary.unresolved, ['invalid_json']);
  assert.equal(saved.summary.latestUnresolved, true);
});
