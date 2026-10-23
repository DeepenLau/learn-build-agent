import assert from 'node:assert/strict';
import test from 'node:test';
import type { ProjectSource, ModelRequest, ModelHandler } from '../src/lib/execution/types';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { correctedPreferenceProject } from '../src/lib/project-course/preference-projects';
import { reportPreferenceSource } from '../src/lib/project-course/report-preference-source';
import { PreferenceStore, emptyPreferenceDatabase, type PreferenceStorage } from '../src/lib/project-course/preference-store';
import { reportSource } from '../src/lib/project-course/report-source';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
import { projectModelBudget } from '../src/lib/models/project';

const reportProject: ProjectSource = {
  ...correctedPreferenceProject, version: 'report-preference-probe-v1',
  files: { ...correctedPreferenceProject.files,
    'src/conversation-main.ts': correctedPreferenceProject.files['src/main.ts'],
    'src/report.ts': reportSource,
    'src/report-preference.ts': reportPreferenceSource,
    'src/main.ts': `import type { Adapters } from './contracts';
import { run as runConversation } from './conversation-main';
import { generateReport } from './report';
import { instructions } from './prompt';
import { registerSales } from './tools';
export async function run(input: unknown, adapters: Adapters) {
  if (input && typeof input === 'object' && 'action' in input && input.action === 'preview-report' && 'question' in input && typeof input.question === 'string') {
    registerSales(adapters);
    const { report } = await generateReport(input.question, adapters, instructions);
    return { report };
  }
  return runConversation(input, adapters);
}
`,
  },
};
const input = { action: 'preview-report', question: '2026-10华东线上销售额' };
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

test('report simulation accepts the real budgeted message array and keeps report fault scenarios', async () => {
  const good = await executeSandbox({ project: reportProject, input, data: salesQueryCheckData, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(good.status, 'completed', good.error);
  const report = object(object(good.value).report);
  assert.deepEqual(report.facts, [{ status: 'found', amountCents: 1000, rowIds: ['a', 'b'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'query-check-v2', unit: '分' }]);
  const request = good.events!.filter(event => event.kind === 'model-request').at(-1)!.input as ModelRequest;
  assert.ok(Array.isArray(request.input));
  for (const [scenario, code] of [['report-wrong-amount', 'report_facts'], ['report-missing-source', 'report_schema'], ['report-bad-json', 'report_json']] as const) {
    const result = await executeSandbox({ project: reportProject, input, data: salesQueryCheckData, scenario, budget: projectModelBudget }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'failed');
    assert.match(result.error!, new RegExp(code));
  }
});

const preferenceReportProject: ProjectSource = { ...reportProject, version: 'report-preference-wired-v1', files: { ...reportProject.files,
  'src/report.ts': reportSource.replace("import { buildRequest } from './budget';", "import { buildReportRequest } from './report-preference';").replace('const request = buildRequest(input, reportInstructions);', 'const request = await buildReportRequest(JSON.parse(input), adapters, reportInstructions);'),
} };
function composeRequest(request: ModelRequest) {
  const items = typeof request.input === 'string' ? [{ role: 'user', content: request.input }] : request.input.map(object);
  let payload: Record<string, unknown> = {};
  try { payload = object(JSON.parse(String(items.findLast(item => item.role === 'user')?.content))); } catch { /* Other model request. */ }
  const entries = items.flatMap(item => {
    if (item.type !== 'message' || item.role !== 'assistant' || typeof item.content !== 'string') return [];
    try { const data = object(JSON.parse(item.content)); return data.kind === 'retrieved_memory' && Array.isArray(data.entries) ? data.entries.map(object) : []; } catch { return []; }
  });
  return { payload, entries };
}
function memoryFixture() {
  let database = emptyPreferenceDatabase(), now = 1000, writes = 0;
  const storage: PreferenceStorage = { async transact(change) { const copy = structuredClone(database), value = change(copy); if (JSON.stringify(copy) !== JSON.stringify(database)) writes++; database = copy; return structuredClone(value); } };
  return { fresh: () => new PreferenceStore(storage, () => now), time: (value: number) => { now = value; }, writes: () => writes };
}
const remember = { action: 'remember', id: 'old-style', kind: 'preference', key: 'report_length', value: 'brief', keywords: ['报告'], explicit: true, reusable: true, ttlMs: 60000 };

test('a corrected preference changes the actual model report in a new session without changing query facts', async () => {
  for (const mode of ['simulated', 'real'] as const) {
    const memory = memoryFixture(), requests: ModelRequest[] = [];
    let store = memory.fresh();
    const provider: ModelHandler = async (request, context) => {
      const { payload, entries } = composeRequest(request);
      if (payload.task !== 'compose-report') return simulateProjectModel(request, context);
      requests.push(structuredClone(request));
      const length = entries.find(entry => entry.key === 'report_length')?.value;
      const body = length === 'detailed' ? 'provider detailed report' : length === 'brief' ? 'provider brief report' : 'provider default report';
      const text = JSON.stringify({ title: '本次模型报告', body, facts: payload.facts });
      if (request.stream) context.onDelta(text);
      return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
    };
    const run = (command: unknown, session = 'memory-first') => executeSandbox({ project: preferenceReportProject, input: command, data: salesQueryCheckData, conversation: { id: session, revision: 0, state: null }, mode, budget: projectModelBudget }, { preference: store.handler(preferenceReportProject.id, session), ...(mode === 'real' ? { model: provider } : { simulatedModel: provider }) });
    assert.equal((await run(remember)).status, 'completed');
    const before = await run(input);
    assert.equal(before.status, 'completed', before.error);
    assert.equal(object(object(before.value).report).body, 'provider brief report');
    memory.time(2000);
    const corrected = await run({ ...remember, action: 'correct-memory', id: 'new-style', value: 'detailed', oldIds: ['old-style'] }, 'memory-correction');
    assert.equal(corrected.status, 'completed', corrected.error);
    store = memory.fresh();
    const after = await run(input, 'report-fresh');
    assert.equal(after.status, 'completed', after.error);
    assert.equal(object(object(after.value).report).body, 'provider detailed report');
    assert.deepEqual(object(object(after.value).report).facts, object(object(before.value).report).facts);
    assert.equal(object((object(object(after.value).report).facts as unknown[])[0]).amountCents, 1000);
    assert.ok(after.events?.some(event => event.kind === 'tool-result' && object(event.output).amountCents === 1000));
    const last = requests.at(-1)!, entries = composeRequest(last).entries;
    assert.deepEqual(entries.map(entry => entry.id), ['new-style']);
    assert.deepEqual(entries[0].source, { kind: 'user-correction', sessionId: 'memory-correction', actionId: 'new-style' });
    assert.equal(entries[0].createdAt, 2000);
    assert.equal(entries[0].expiresAt, 62000);
    assert.ok(!last.instructions?.includes('new-style'));
    assert.ok(!JSON.stringify(last.input).includes('old-style'));
    assert.ok(!JSON.stringify(after.conversation ?? null).includes('retrieved_memory'));
    assert.equal(memory.writes(), 2);
  }
});

test('the no-key report simulation visibly applies the corrected length preference', async () => {
  const memory = memoryFixture(), store = memory.fresh();
  const run = (command: unknown, session: string) => executeSandbox({ project: preferenceReportProject, input: command, data: salesQueryCheckData, conversation: { id: session, revision: 0, state: null }, budget: projectModelBudget }, { preference: store.handler(preferenceReportProject.id, session), simulatedModel: simulateProjectModel });
  assert.equal((await run(remember, 'first')).status, 'completed');
  const brief = await run(input, 'before');
  assert.equal(brief.status, 'completed', brief.error);
  memory.time(2000);
  assert.equal((await run({ ...remember, action: 'correct-memory', id: 'new-style', value: 'detailed', oldIds: ['old-style'] }, 'correction')).status, 'completed');
  const detailed = await run(input, 'after');
  assert.equal(detailed.status, 'completed', detailed.error);
  const before = object(object(brief.value).report), after = object(object(detailed.value).report);
  assert.notEqual(before.body, after.body);
  assert.ok(String(before.body).length < String(after.body).length);
  assert.deepEqual(before.facts, after.facts);
});

test('the report simulation uses the supported language and format preference fields as data', async () => {
  const memory = memoryFixture(), store = memory.fresh();
  const run = (command: unknown) => executeSandbox({ project: preferenceReportProject, input: command, data: salesQueryCheckData, budget: projectModelBudget }, { preference: store.handler(preferenceReportProject.id, 'style-session'), simulatedModel: simulateProjectModel });
  for (const [id, key, value] of [['language', 'answer_language', 'en'], ['format', 'report_format', 'bullets']] as const) assert.equal((await run({ ...remember, id, key, value })).status, 'completed');
  const result = await run(input);
  assert.equal(result.status, 'completed', result.error);
  const report = object(object(result.value).report);
  assert.equal(report.title, 'Sales report');
  assert.match(String(report.body), /^- /);
  assert.match(String(report.body), /facts/);
  assert.equal(object((report.facts as unknown[])[0]).amountCents, 1000);
});

function reportRequest(result: Awaited<ReturnType<typeof executeSandbox>>) {
  return result.events!.filter(event => event.kind === 'model-request').at(-1)!.input as ModelRequest;
}

test('missing, expired, conflicting and unavailable preference storage cannot inject a stale report style', async () => {
  const absent = await executeSandbox({ project: preferenceReportProject, input, data: salesQueryCheckData, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(absent.status, 'completed', absent.error);
  assert.deepEqual(composeRequest(reportRequest(absent)).entries, []);
  const memory = memoryFixture(), store = memory.fresh();
  const run = (command: unknown) => executeSandbox({ project: preferenceReportProject, input: command, data: salesQueryCheckData, budget: projectModelBudget }, { preference: store.handler(preferenceReportProject.id, 'edge-session'), simulatedModel: simulateProjectModel });
  assert.equal((await run(remember)).status, 'completed');
  memory.time(61000);
  const expired = await run(input);
  assert.equal(expired.status, 'completed', expired.error);
  assert.deepEqual(composeRequest(reportRequest(expired)).entries, []);
  assert.deepEqual(expired.value, absent.value);
  assert.ok(expired.logs.some(log => log.includes('expired') && log.includes('old-style')));
  memory.time(1000);
  for (const command of [{ ...remember, id: 'conflicting-style', value: 'detailed' }, { ...remember, id: 'valid-format', key: 'report_format', value: 'bullets' }]) assert.equal((await run(command)).status, 'completed');
  const conflict = await run(input);
  assert.equal(conflict.status, 'completed', conflict.error);
  assert.deepEqual(composeRequest(reportRequest(conflict)).entries.map(entry => entry.id), ['valid-format']);
  assert.ok(conflict.logs.some(log => log.includes('conflict') && log.includes('preference:report_length')));
  const unavailable = await executeSandbox({ project: preferenceReportProject, input, data: salesQueryCheckData, budget: projectModelBudget }, { preference: async () => { throw new Error('storage fixture unavailable'); }, simulatedModel: simulateProjectModel });
  assert.equal(unavailable.status, 'completed', unavailable.error);
  assert.deepEqual(composeRequest(reportRequest(unavailable)).entries, []);
  assert.ok(unavailable.logs.some(log => log.includes('memory_storage_error')));
  assert.deepEqual(unavailable.value, absent.value);
});

test('report preferences exclude past observations while current facts still come from changed data', async () => {
  const memory = memoryFixture(), store = memory.fresh();
  const run = (command: unknown, data = salesQueryCheckData) => executeSandbox({ project: preferenceReportProject, input: command, data, budget: projectModelBudget }, { preference: store.handler(preferenceReportProject.id, 'observation-session'), simulatedModel: simulateProjectModel });
  const saved = await run({ action: 'remember-observation', id: 'old-facts', question: input.question, keywords: ['报告', '销售'], explicit: true, reusable: true, ttlMs: 60000 });
  assert.equal(saved.status, 'completed', saved.error);
  const changed = { ...salesQueryCheckData, rows: salesQueryCheckData.rows.map(row => row.id === 'a' ? { ...row, id: 'changed-source', amountCents: 4700 } : row) };
  const result = await run(input, changed);
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(composeRequest(reportRequest(result)).entries, []);
  const fact = object((object(object(result.value).report).facts as unknown[])[0]);
  assert.equal(fact.amountCents, 5000);
  assert.deepEqual(fact.rowIds, ['changed-source', 'b']);
  assert.equal(memory.writes(), 1);
});

const requestProject: ProjectSource = { ...preferenceReportProject, version: 'report-request-probe-v1', files: { ...preferenceReportProject.files,
  'src/main.ts': `import type { Adapters } from './contracts';
import { buildReportRequest, type ReportRequestPayload } from './report-preference';
import { streamAnswer } from './model';
export async function run(payload: ReportRequestPayload, adapters: Adapters) {
  const response = await streamAnswer(await buildReportRequest(payload, adapters, 'Use the current facts and missing list.'), adapters);
  return JSON.parse(response.output_text);
}
`,
} };

test('optional report preferences preserve the baseline request and output reserve under a small context budget', async () => {
  const project = { ...requestProject, files: { ...requestProject.files, 'src/context-policy.ts': 'export const contextPolicy={contextWindow:2048,maxOutputTokens:1024,remainingOutputTokens:1024,safetyMargin:128,maxHistoryTurns:2};' } };
  const payload = { task: 'compose-report', question: '报告', facts: [{ status: 'found', amountCents: 1000, rowIds: ['a', 'b'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'x'.repeat(400), unit: '分' }] };
  const memory = memoryFixture(), store = memory.fresh(), handler = store.handler(project.id, 's'.repeat(80));
  const saved = await executeSandbox({ project: preferenceReportProject, input: { ...remember, id: 'p'.repeat(80) } }, { preference: handler });
  assert.equal(saved.status, 'completed', saved.error);
  const provider: ModelHandler = async (request, context) => {
    const text = JSON.stringify({ ok: true });
    if (request.stream) context.onDelta(text);
    return { output_text: text, output: [] };
  };
  const before = await executeSandbox({ project, input: payload, budget: projectModelBudget }, { simulatedModel: provider });
  const after = await executeSandbox({ project, input: payload, budget: projectModelBudget }, { simulatedModel: provider, preference: handler });
  assert.equal(before.status, 'completed', before.error);
  assert.equal(after.status, 'completed', after.error);
  assert.deepEqual(reportRequest(after).input, reportRequest(before).input);
  assert.equal(reportRequest(after).max_output_tokens, reportRequest(before).max_output_tokens);
  assert.deepEqual(composeRequest(reportRequest(after)).payload, payload);
});

test('report preference messages preserve partial-report fields and their simulated failure cases', async () => {
  const missing = [{ query: { month: '2026-09', region: '华东', channel: 'online' }, code: 'data_unavailable' }];
  const payload = { task: 'compose-report', question: '报告', facts: [{ amountCents: 1000 }], missing, completeness: 'partial' };
  for (const [scenario, expectedMissing, completeness] of [['normal', missing, 'partial'], ['circuit-report-omit-missing', [], 'partial'], ['circuit-report-false-complete', missing, 'complete']] as const) {
    const result = await executeSandbox({ project: requestProject, input: payload, scenario, budget: projectModelBudget }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'completed', result.error);
    assert.deepEqual(object(result.value).missing, expectedMissing);
    assert.equal(object(result.value).completeness, completeness);
    assert.deepEqual(object(result.value).facts, payload.facts);
  }
});
