import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { approvedReportProject } from '../src/lib/project-course/report-projects';

const data = { dataset: 'cumulative-check', rows: [
  { id: 'oct-online', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 1201, quantity: 2 },
  { id: 'sep-online', month: '2026-09', region: '华东', channel: 'online', product: 'A', amountCents: 901, quantity: 1 },
  { id: 'sep-offline', month: '2026-09', region: '华东', channel: 'offline', product: 'A', amountCents: 99999, quantity: 9 },
] };
const object = (value: unknown) => value as Record<string, unknown>;
const firstFact = (value: unknown) => (object(value).facts as { amountCents: number; rowIds: string[] }[])[0];

test('the report stage retains ordinary chat and paired follow-ups while report generation uses an explicit command', async () => {
  const first = await executeSandbox({ project: approvedReportProject, input: '2026-10华东线上销售额', data, conversation: { id: 'cumulative', revision: 0, state: null }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error);
  assert.ok(Array.isArray(object(first.value).facts), 'ordinary input must remain a grounded chat answer');
  assert.equal(firstFact(first.value).amountCents, 1201);
  assert.ok(first.conversation, 'report stages retain complete conversation writes');
  const second = await executeSandbox({ project: approvedReportProject, input: '那上个月呢', data, conversation: { ...first.conversation, revision: 1 }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(second.status, 'completed', second.error);
  assert.equal(firstFact(second.value).amountCents, 901);
  assert.deepEqual(firstFact(second.value).rowIds, ['sep-online']);
  const report = await executeSandbox({ project: approvedReportProject, input: { action: 'preview-report', question: '2026-10华东线上销售额' }, data, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(report.status, 'completed', report.error);
  assert.equal(firstFact(object(report.value).report).amountCents, 1201);
});

test('an explicit report can resolve its question from the selected conversation', async () => {
  const first = await executeSandbox({ project: approvedReportProject, input: '2026-10华东线上销售额', data, conversation: { id: 'report-followup', revision: 0, state: null }, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error);
  const report = await executeSandbox({ project: approvedReportProject, input: { action: 'preview-report', question: '那上个月呢' }, data, conversation: first.conversation, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(report.status, 'completed', report.error);
  assert.equal(firstFact(object(report.value).report).amountCents, 901);
  assert.deepEqual(firstFact(object(report.value).report).rowIds, ['sep-online']);
});

import { PreferenceStore, emptyPreferenceDatabase, type PreferenceStorage } from '../src/lib/project-course/preference-store';

test('a corrected preference changes the actual report request and model body in a new session', async () => {
  let database = emptyPreferenceDatabase();
  const storage: PreferenceStorage = { async transact(change) { const draft = structuredClone(database), result = change(draft); database = draft; return structuredClone(result); } };
  let store = new PreferenceStore(storage, () => 1000);
  const run = (input: unknown, session: string) => executeSandbox({ project: approvedReportProject, input, data, conversation: { id: session, revision: 0, state: null }, budget: projectModelBudget }, { preference: store.handler(approvedReportProject.id, session), simulatedModel: simulateProjectModel });
  const common = { kind: 'preference', key: 'report_length', keywords: ['报告', '销售'], explicit: true, reusable: true, ttlMs: 60000 };
  assert.equal((await run({ ...common, action: 'remember', id: 'brief', value: 'brief' }, 'before')).status, 'completed');
  const before = await run({ action: 'preview-report', question: '2026-10华东线上销售额' }, 'before');
  assert.equal(before.status, 'completed', before.error);
  assert.equal((await run({ ...common, action: 'correct-memory', id: 'detailed', oldIds: ['brief'], value: 'detailed' }, 'before')).status, 'completed');
  store = new PreferenceStore(storage, () => 1001);
  const after = await run({ action: 'preview-report', question: '2026-10华东线上销售额' }, 'after');
  assert.equal(after.status, 'completed', after.error);
  const report = object(object(after.value).report);
  assert.notEqual(report.body, object(object(before.value).report).body);
  const final = object(after.events!.filter(event => event.kind === 'model-response').at(-1)!.output);
  assert.equal(report.body, object(JSON.parse(String(final.output_text))).body);
  assert.equal(firstFact(report).amountCents, 1201);
  const request = object(after.events!.filter(event => event.kind === 'model-request').at(-1)!.input);
  const prefix = (request.input as Record<string, unknown>[]).filter(item => item.role === 'assistant').map(item => { try { return JSON.parse(String(item.content)); } catch { return null; } }).find(item => item?.kind === 'retrieved_memory');
  assert.equal(prefix.entries.length, 1);
  assert.equal(prefix.entries[0].id, 'detailed');
  assert.equal(prefix.entries[0].source.kind, 'user-correction');
  assert.equal(prefix.entries[0].source.sessionId, 'before');
  assert.ok(!JSON.stringify(after.conversation?.state).includes('retrieved_memory'));
});

import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';

test('the report lesson check rejects a disconnected corrected-preference request', async () => {
  const lesson = getProjectLesson('generate-sales-report')!;
  const broken = structuredClone(lesson.reference);
  broken.files['src/report-preference.ts'] = broken.files['src/report-preference.ts'].replace('prefix = memoryItems({ ...memory, entries });', 'prefix = [];');
  const checked = await runProjectChecks(lesson, { project: broken, revision: 1 });
  assert.equal(checked.status, 'failed');
  assert.equal(checked.rows.find(row => row.id === 'corrected-report-preference')?.passed, false);
});
