import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectProgressStore, projectCheckIsCurrent } from '../src/lib/project-course/progress';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';
import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';

function memoryStorage() {
  const records = new Map<string, string>();
  return { records, getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
}

test('reading, explicit reference use and project checks remain independent across reload', async () => {
  const storage = memoryStorage(); storage.setItem('agent-lab:progress:v1', 'legacy progress');
  const lesson = getProjectLesson('first-model-request')!;
  const progress = new ProjectProgressStore(() => storage);
  const server = progress.getServerSnapshot(); await progress.load();
  assert.equal(progress.getServerSnapshot(), server); assert.equal(server.loaded, false);
  await progress.markRead(lesson.id, true);
  assert.deepEqual(progress.getSnapshot().record.readings, [lesson.id]);
  assert.deepEqual(progress.getSnapshot().record.checks, {});
  await progress.recordReference({ lessonId: lesson.id, stage: lesson.stage, kind: 'reference', project: lesson.reference }, 1);
  assert.equal(progress.getSnapshot().record.references.length, 1);
  assert.deepEqual(progress.getSnapshot().record.checks, {});
  const report = await runProjectChecks(lesson, { project: lesson.reference, revision: 1 });
  await progress.recordCheck(report);
  assert.equal(progress.getSnapshot().record.checks[lesson.id].status, 'passed');
  const reopened = new ProjectProgressStore(() => storage); await reopened.load();
  assert.deepEqual(reopened.getSnapshot().record, progress.getSnapshot().record);
  assert.equal(storage.getItem('agent-lab:progress:v1'), 'legacy progress');
});

test('editing, restoration and rule updates make old check evidence stale without deleting it', async () => {
  const lesson = getProjectLesson('first-model-request')!;
  const storage = memoryStorage(), drafts = new ProjectDraftStore(() => storage);
  await drafts.load({ lessonId: lesson.id, stage: lesson.stage, kind: 'reference', project: lesson.reference });
  const report = await runProjectChecks(lesson, drafts.getSnapshot().record!.current);
  assert.equal(projectCheckIsCurrent(report, lesson, drafts.getSnapshot().record!.current), true);
  drafts.edit('src/main.ts', lesson.reference.files['src/main.ts']+'\n// later edit');
  assert.equal(projectCheckIsCurrent(report, lesson, drafts.getSnapshot().record!.current), false);
  const sameCounterDifferentSource = { ...drafts.getSnapshot().record!.current, revision: report.snapshot!.revision };
  assert.equal(projectCheckIsCurrent(report, lesson, sameCounterDifferentSource), false);
  assert.equal(projectCheckIsCurrent(report, { ...lesson, checksVersion: '2' }, { ...sameCounterDifferentSource, project: lesson.reference }), false);
  assert.equal(report.status, 'passed'); assert.equal(report.checksVersion, '1');
});

test('progress write failure keeps the completed evidence in memory and damaged records stay untouched', async () => {
  const storage = memoryStorage(), key = 'agent-lab:project-progress:v1'; let fail = false;
  const access = () => ({ getItem: storage.getItem, setItem: (key: string, value: string) => { if (fail) throw new Error('quota'); storage.setItem(key, value); } });
  const progress = new ProjectProgressStore(access); await progress.load(); await progress.markRead('first-model-request', true);
  const original = storage.getItem(key);
  fail = true;
  const lesson = getProjectLesson('first-model-request')!;
  const report = await runProjectChecks(lesson, { project: lesson.reference, revision: 1 });
  assert.equal(await progress.recordCheck(report), false);
  assert.equal(progress.getSnapshot().record.checks[lesson.id].status, 'passed');
  assert.equal(storage.getItem(key), original); assert.match(progress.getSnapshot().error!, /保存失败/);
  fail = false; assert.equal(await progress.retry(), true);
  const restarted = new ProjectProgressStore(access); await restarted.load();
  assert.equal(restarted.getSnapshot().record.checks[lesson.id].status, 'passed');
  const raw = '{"schema":2,"original":"keep"'; storage.setItem(key, raw);
  const damaged = new ProjectProgressStore(access); await damaged.load(); await damaged.markRead('new-reading', true);
  assert.equal(storage.getItem(key), raw); assert.equal(damaged.getSnapshot().originalRaw, raw);
  assert.deepEqual(damaged.getSnapshot().record.readings, ['new-reading']);
});

test('MCP check protocol evidence survives saving and a new progress store', async () => {
  const lesson = getProjectLesson('mcp-query-challenge')!;
  const report = await runProjectChecks(lesson, { project: lesson.reference, revision: 1 });
  assert.equal(report.status, 'passed');
  const events = report.rows.flatMap(row => row.events ?? []);
  assert.ok(events.some(event => event.kind === 'mcp-message'));
  assert.ok(events.some(event => event.kind === 'mcp-state'));
  const storage = memoryStorage(), progress = new ProjectProgressStore(() => storage);
  await progress.load(); assert.equal(await progress.recordCheck(report), true, progress.getSnapshot().error ?? 'save failed');
  const reopened = new ProjectProgressStore(() => storage); await reopened.load();
  assert.equal(reopened.getSnapshot().error, null);
  const restored = reopened.getSnapshot().record.checks[lesson.id];
  assert.equal(restored.status, 'passed');
  assert.deepEqual(JSON.parse(JSON.stringify(restored.rows.flatMap(row => row.events ?? []))), JSON.parse(JSON.stringify(events)));
  assert.deepEqual(reopened.getSnapshot().record.readings, []);
  assert.deepEqual(reopened.getSnapshot().record.references, []);
});
