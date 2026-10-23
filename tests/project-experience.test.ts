import assert from 'node:assert/strict';
import test from 'node:test';
import { browserPreferenceStore } from '../src/lib/project-course/preference-browser';

function browserStorage() {
  const records = new Map<string, string>(), held = new Set<string>(), lockNames: string[] = [];
  const storage = { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const locks = { async request(name: string, options: unknown, callback?: (lock: { name: string } | null) => unknown) {
    lockNames.push(name);
    const action = typeof options === 'function' ? options as (lock: { name: string } | null) => unknown : callback!;
    if (held.has(name)) return action(null);
    held.add(name);
    try { return await action({ name }); } finally { held.delete(name); }
  } };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  Object.defineProperty(globalThis, 'navigator', { value: { locks }, configurable: true });
  return { records, storage, lockNames, restore() {
    if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage); else Reflect.deleteProperty(globalThis, 'localStorage');
    if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator); else Reflect.deleteProperty(globalThis, 'navigator');
  } };
}

test('experience preferences use a durable independent namespace without changing the core project identity', async () => {
  const browser = browserStorage();
  const key = 'agent-lab:persistent-preferences:v1';
  const personal = JSON.stringify({ schema: 1, projects: { 'business-assistant': { revision: 1, state: { owner: 'personal' } } } });
  browser.records.set(key, personal);
  try {
    const first = browserPreferenceStore('experience').handler('business-assistant', 'experience-session');
    assert.deepEqual(await first('load', null), { revision: 0, state: null });
    assert.equal((await first('context', null) as { projectId: string }).projectId, 'business-assistant');
    await first('save', { revision: 0, state: { owner: 'experience' } });
    const reopened = browserPreferenceStore('experience').handler('business-assistant', 'new-session');
    assert.deepEqual(await reopened('load', null), { revision: 1, state: { owner: 'experience' } });
    assert.equal(browser.records.get(key), personal);
    assert.ok(browser.lockNames.every(name => name !== key));
    assert.deepEqual(await browserPreferenceStore().handler('business-assistant', 'personal-session')('load', null), { revision: 1, state: { owner: 'personal' } });
  } finally { browser.restore(); }
});

import { browserTaskStore } from '../src/lib/project-course/task-browser';
const source = { id: 'business-assistant', version: 'scope-v1', entry: 'main.ts', files: { 'main.ts': 'export function run(){return 1;}' } };
const runtime = { mode: 'simulated' as const, model: null, configured: true };

test('personal and experience tasks with the same IDs have separate storage and run locks', async () => {
  const browser = browserStorage(), personal = browserTaskStore().handler(source, runtime), experience = browserTaskStore('experience').handler(source, runtime);
  try {
    await personal('lock', { id: 'same-task' });
    await personal('save', { id: 'same-task', revision: 0, state: { owner: 'personal' } });
    const raw = browser.records.get('agent-lab:task-checkpoints:v1');
    await experience('lock', { id: 'same-task' });
    assert.equal(await experience('load', { id: 'same-task' }), null);
    await experience('save', { id: 'same-task', revision: 0, state: { owner: 'experience' } });
    assert.deepEqual(await experience('load', { id: 'same-task' }), { revision: 1, state: { owner: 'experience' } });
    assert.equal(browser.records.get('agent-lab:task-checkpoints:v1'), raw);
    assert.deepEqual(await personal('load', { id: 'same-task' }), { revision: 1, state: { owner: 'personal' } });
    assert.equal((await experience('context', null) as { projectId: string }).projectId, source.id);
    const duplicate = browserTaskStore('experience').handler(source, runtime);
    try { await assert.rejects(duplicate('lock', { id: 'same-task' }), /task_busy/); } finally { await duplicate.close?.(); }
    assert.ok(browser.lockNames.includes('agent-lab:task-checkpoints:v1:run:business-assistant:same-task'));
    assert.ok(browser.lockNames.includes('agent-lab:task-checkpoints:v1:experience:run:business-assistant:same-task'));
  } finally { await personal.close?.(); await experience.close?.(); browser.restore(); }
});

import { browserReportStore } from '../src/lib/project-course/report-browser';
import { reportIdentity, type ReportRecord } from '../src/lib/project-course/report-store';

test('approving an experience report never approves the same personal report ID', async () => {
  const browser = browserStorage();
  try {
    const personalStore = browserReportStore(), experienceStore = browserReportStore('experience');
    const personal = personalStore.handler(source), experience = experienceStore.handler(source), identity = await reportIdentity(source);
    const subject = { requestId: 'same-request', reportId: 'same-report', reportVersion: 1, artifact: '{"owner":"personal"}', parameters: { question: 'scope test', format: 'json' }, recipient: 'local-device', scope: 'one-report-file', expiresAt: Date.now() + 100000, project: identity };
    await personal('save', { id: subject.reportId, revision: 0, state: { subject, expected: [], status: 'pending' } });
    const raw = browser.records.get('project-course-report-ledger-v1');
    assert.equal(await experience('load', { id: subject.reportId }), null);
    const saved = await experience('save', { id: subject.reportId, revision: 0, state: { subject: { ...subject, artifact: '{"owner":"experience"}' }, expected: [], status: 'pending' } }) as ReportRecord;
    await experienceStore.review(subject.reportId, saved.binding, 'approved');
    assert.equal((await experienceStore.list())[0].grant?.decision, 'approved');
    assert.equal((await personalStore.list())[0].grant, undefined);
    await assert.rejects(personal('deliver', { id: subject.reportId, revision: 1 }), /report_not_approved/);
    assert.equal(browser.records.get('project-course-report-ledger-v1'), raw);
    assert.ok(browser.lockNames.includes('project-course-report-ledger-v1:experience'));
  } finally { browser.restore(); }
});

import { ProjectDraftStore, projectDraftKey } from '../src/lib/project-course/drafts';
import { readPersonalProject } from '../src/lib/project-course/experience';

test('reading a personal source for experience never initializes, migrates or rewrites its draft', async () => {
  const records = new Map<string, string>();
  let writes = 0;
  const storage = { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { writes++; records.set(key, value); } };
  const missing = await readPersonalProject(storage);
  assert.equal(missing.status, 'missing');
  assert.equal(writes, 0);
  const producer = new ProjectDraftStore(() => storage);
  await producer.load({ lessonId: 'first-model-request', stage: 'S1', kind: 'starter', project: source });
  const raw = records.get(projectDraftKey)!;
  writes = 0;
  const readOnly = { ...storage, commitMigration: async () => { throw new Error('read-only must not migrate'); } };
  const read = await readPersonalProject(readOnly);
  assert.equal(read.status, 'ready');
  assert.deepEqual(read.status === 'ready' && read.draft.project, source);
  assert.equal(writes, 0);
  assert.equal(records.get(projectDraftKey), raw);
  const damaged = '{"schema":1,"private":"keep original"';
  records.set(projectDraftKey, damaged);
  const failed = await readPersonalProject(storage);
  assert.equal(failed.status, 'failed');
  assert.equal(failed.status === 'failed' && failed.originalRaw, damaged);
  assert.equal(records.get(projectDraftKey), damaged);
  assert.equal(writes, 0);
});

import { ContextStore, contextStorageKey } from '../src/lib/project-course/context-store';
import { createExperienceContext } from '../src/lib/project-course/experience';
import { executeSandbox } from '../src/lib/execution/sandbox';

test('a real run saves only the experience conversation and a new context reads it back', async () => {
  const records = new Map<string, string>();
  const storage = { getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
  const personal = new ContextStore(() => storage); personal.load();
  const raw = records.get(contextStorageKey);
  const context = createExperienceContext(() => storage); context.load();
  assert.notEqual(context.capture().id, personal.capture().id);
  const project = { ...source, files: { 'main.ts': `export async function run(input, adapters) { const before = await adapters.session.load(); await adapters.session.save({messages:[...(before?.messages ?? []),input]}); return {answer:input}; }` } };
  const result = await executeSandbox({ project, input: 'experience-only', conversation: context.capture() });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(context.commit(result.conversation!), true);
  const refreshed = createExperienceContext(() => storage); refreshed.load();
  assert.deepEqual(refreshed.capture().state, { messages: ['experience-only'] });
  assert.equal(refreshed.capture().revision, 1);
  assert.equal(records.get(contextStorageKey), raw);
  assert.equal(project.id, 'business-assistant');
});

import { experienceSources } from '../src/lib/project-course/experience';

test('experience source choices keep the supplied final, stage and personal implementations unchanged', () => {
  const finalProject = { ...source, version: 'final-v1', files: { 'main.ts': 'export function run(){return "final";}' } };
  const stage = { id: 'final', label: '阶段参考', stage: 'S2', project: source, input: '{"amountCents":47000}' };
  const draft = { project: { ...source, version: 'mine-v1', files: { 'main.ts': 'export function run(){return "my edited answer";}' } }, base: { lessonId: 'first-model-request', stage: 'S1', kind: 'starter' as const, project: source }, revision: 4, updatedAt: '2026-10-23' };
  const before = structuredClone({ finalProject, stage, draft });
  const choices = experienceSources(finalProject, [stage], draft);
  assert.equal(choices.find(item => item.key === 'final')?.project, finalProject);
  assert.equal(choices.find(item => item.key === 'stage:final')?.project, source);
  assert.equal(choices.find(item => item.key === 'stage:final')?.input, stage.input);
  assert.equal(choices.find(item => item.key === 'personal')?.project, draft.project);
  assert.deepEqual({ finalProject, stage, draft }, before);
  assert.ok(choices.every(item => item.project.id === 'business-assistant'));
  assert.equal(experienceSources(finalProject, [stage]).some(item => item.key === 'personal'), false);
});

import { durableTaskProject } from '../src/lib/project-course/task-projects';
import { projectModelBudget } from '../src/lib/models/project';
import { createExperienceEvaluationStorage } from '../src/lib/project-course/experience';
import { EvaluationHistory, evaluationHistoryKey } from '../src/lib/project-course/evaluation-history';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';

test('experience evaluation history saves and reloads without reading or changing personal reports', async () => {
  const records = new Map<string, string>(), reads: string[] = [], writes: string[] = [];
  const personal = '{"version":1,"reports":[],"owner":"personal-untouched"}';
  records.set(evaluationHistoryKey, personal);
  const storage = { getItem: async (key: string) => { reads.push(key); return records.get(key) ?? null; }, setItem: async (key: string, value: string) => { writes.push(key); records.set(key, value); } };
  const history = new EvaluationHistory(createExperienceEvaluationStorage(storage));
  await history.load();
  assert.deepEqual(reads, [evaluationHistoryKey + ':experience']);
  const project = { ...source, files: { 'main.ts': `export function run(input,adapters) {
    if (input.evaluation==='plan') return {version:'1',rulesVersion:'1',samples:[{id:'one',label:'one',input:'query',data:{},scenario:'normal',expectedFacts:[]}]};
    if (input.evaluation==='review') return adapters.data.runs.map(run=>({candidate:run.candidate,sampleId:run.sampleId,passed:false,outcome:'failed',issues:['fixture']}));
    return {report:{title:'test',body:'test',facts:[]}};
  }` } };
  const report = await runProjectEvaluation({ rules: project, candidates: [{ label: 'before', project }, { label: 'current', project }] });
  assert.equal(await history.save(report), true);
  const reloaded = new EvaluationHistory(createExperienceEvaluationStorage(storage));
  await reloaded.load();
  assert.deepEqual(reloaded.getSnapshot().reports[0], report);
  assert.ok(reads.every(key => key === evaluationHistoryKey + ':experience'));
  assert.deepEqual(writes, [evaluationHistoryKey + ':experience']);
  assert.equal(records.get(evaluationHistoryKey), personal);
});

test('experience task runs release their lease and reject a different source without replacing saved state', async () => {
  const browser = browserStorage(), key = 'agent-lab:task-checkpoints:v1';
  browser.records.set(key, '{"schema":1,"projects":{}}');
  const personal = browser.records.get(key);
  const run = (project: typeof durableTaskProject, action: 'task-start' | 'task-inspect') => executeSandbox({ project, input: action === 'task-start' ? { action, id: 'experience-task', question: '2026-10华东线上销售额' } : { action, id: 'experience-task' }, budget: projectModelBudget }, { task: browserTaskStore('experience').handler(project, runtime) });
  try {
    const started = await run(durableTaskProject, 'task-start');
    assert.equal(started.status, 'completed', started.error);
    const saved = browser.records.get(key + ':experience');
    const changed = { ...durableTaskProject, files: { ...durableTaskProject.files, [durableTaskProject.entry]: durableTaskProject.files[durableTaskProject.entry] + '\n// a different source snapshot\n' } };
    const rejected = await run(changed, 'task-inspect');
    assert.equal(rejected.status, 'failed');
    assert.match(rejected.error!, /task_source_changed/);
    assert.equal(browser.records.get(key + ':experience'), saved);
    const reopened = await run(durableTaskProject, 'task-inspect');
    assert.equal(reopened.status, 'completed', reopened.error);
    assert.equal((reopened.value as { task: { position: string } }).task.position, 'query');
    assert.equal(browser.records.get(key), personal);
    assert.ok(!reopened.events?.some(event => ['model-request', 'tool-call', 'mcp-message'].includes(event.kind)));
  } finally { browser.restore(); }
});
