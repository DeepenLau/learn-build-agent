import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectDraftStore, type ProjectDraft } from '../src/lib/project-course/drafts';
import { firstModelStarter, firstModelProject, instructionStarter } from '../src/lib/project-course/stage-one';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectLesson } from '../src/lib/project-course/guide';
import { projectLessons } from '../src/lib/project-course/lessons';
import { structuredAnswerProject } from '../src/lib/project-course/structured';

function projectRunInput(draft: ProjectDraft, lessons: readonly ProjectLesson[]): string {
  return draft.input ?? lessons.find(lesson => lesson.id === draft.base.lessonId)?.input ?? '学习者';
}

function memoryStorage() {
  const records = new Map<string, string>();
  return { records, getItem: (key: string) => records.get(key) ?? null, setItem: (key: string, value: string) => { records.set(key, value); } };
}
const first = { lessonId: 'first-model-request', stage: 'S1', kind: 'starter' as const, project: firstModelStarter };
const second = { lessonId: 'model-instructions', stage: 'S1', kind: 'starter' as const, project: instructionStarter };

test('one project draft continues through lessons and a new runtime reads the saved files', async () => {
  const storage = memoryStorage();
  storage.setItem('agent-lab:draft:v1:0.3', 'legacy original');
  const store = new ProjectDraftStore(() => storage);
  const server = store.getServerSnapshot(); await store.load(first);
  assert.equal(store.getServerSnapshot(), server); assert.equal(server.record, null);
  store.edit('src/local-reply.ts', 'export function localReply(input: string) { return "mine:" + input; }');
  await store.load(second);
  assert.match(store.getSnapshot().record!.current.project.files['src/local-reply.ts'], /mine:/);
  assert.equal(store.getSnapshot().record!.current.base.project.version, firstModelStarter.version);
  assert.equal(await store.flush(), true);
  const restored = new ProjectDraftStore(() => storage);
  await restored.load(second);
  const current = restored.getSnapshot().record!.current;
  assert.equal(current.revision, 1);
  assert.deepEqual((await executeSandbox({ project: current.project, data: 'next lesson' })).value, { answer: 'mine:next lesson' });
  assert.equal(storage.getItem('agent-lab:draft:v1:0.3'), 'legacy original');
});

test('reference and checkpoint switches archive the entire current draft before replacing it', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/main.ts', 'export function run() { return "my main"; }');
  store.edit('src/local-reply.ts', 'export const original = "my module";');
  assert.equal(await store.saveCheckpoint('完成首次修改', first.lessonId), true);
  const point = store.getSnapshot().record!.checkpoints[0];
  assert.equal(await store.useReference({ ...first, kind: 'reference', project: firstModelProject }), true);
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.draft.project.files['src/local-reply.ts'], 'export const original = "my module";');
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.reason, 'before-switch');
  assert.equal(await store.restoreCheckpoint(point.id), true);
  assert.equal(store.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my main"; }');
  assert.equal(store.getSnapshot().record!.current.project.files['src/local-reply.ts'], 'export const original = "my module";');
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.draft.project.version, firstModelProject.version);
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(second);
  assert.deepEqual(reopened.getSnapshot().record, store.getSnapshot().record);
});

test('failed archival cannot replace code and autosave failure retains edits for export', async () => {
  const storage = memoryStorage();
  let quota = false;
  const access = () => ({ getItem: storage.getItem, setItem: (key: string, value: string) => { if (quota) throw new Error('quota'); storage.setItem(key, value); } });
  const store = new ProjectDraftStore(access); await store.load(first);
  store.edit('src/local-reply.ts', 'export function localReply() { return "unsaved work"; }');
  quota = true;
  assert.equal(await store.flush(), false);
  const before = structuredClone(store.getSnapshot().record);
  assert.equal(await store.useReference(second), false);
  assert.deepEqual(store.getSnapshot().record, before);
  assert.equal(store.getSnapshot().status, 'failed');
  assert.match(JSON.stringify(store.getSnapshot().record), /unsaved work/);
  quota = false; assert.equal(await store.flush(), true);
  const reopened = new ProjectDraftStore(access); await reopened.load(first);
  assert.equal(reopened.getSnapshot().record!.current.project.files['src/local-reply.ts'], before!.current.project.files['src/local-reply.ts']);
});

test('a later lesson adds only explicitly requested missing scaffold files', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/main.ts', 'export function run() { return "my implementation"; }');
  assert.equal(Object.hasOwn(store.getSnapshot().record!.current.project.files, 'src/prompt.ts'), false);
  assert.equal(await store.addProvidedFiles(instructionStarter), true);
  assert.equal(store.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my implementation"; }');
  assert.equal(store.getSnapshot().record!.current.project.files['src/prompt.ts'], instructionStarter.files['src/prompt.ts']);
  const updated = { ...first, project: { ...firstModelStarter, version: 'request-start-v3' } };
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(updated);
  assert.equal(reopened.getSnapshot().record!.current.base.project.version, firstModelStarter.version);
  assert.equal(reopened.getSnapshot().record!.current.base.project.files['src/main.ts'], firstModelStarter.files['src/main.ts']);
  assert.equal(reopened.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my implementation"; }');
});

test('malformed or unreadable storage remains untouched while current memory can still be edited and exported', async () => {
  const storage = memoryStorage();
  const key = 'agent-lab:project-draft:v1:business-assistant';
  const raw = '{"schema":99,"keep":"original broken record"';
  storage.setItem(key, raw);
  const broken = new ProjectDraftStore(() => storage); await broken.load(first);
  broken.edit('src/main.ts', 'export function run() { return "salvage"; }');
  assert.equal(await broken.flush(), false);
  assert.equal(await broken.useReference(second), false);
  assert.equal(storage.getItem(key), raw);
  assert.equal(broken.getSnapshot().originalRaw, raw);
  assert.match(JSON.stringify(broken.getSnapshot().record), /salvage/);
  const unavailable = new ProjectDraftStore(() => { throw new Error('storage denied'); }); await unavailable.load(first);
  unavailable.edit('src/main.ts', 'export function run() { return "memory only"; }');
  assert.equal(await unavailable.flush(), false);
  assert.match(JSON.stringify(unavailable.getSnapshot().record), /memory only/);
});

test('draft loading keeps known project fields and excludes unrelated credential metadata', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  const record = JSON.parse(storage.getItem('agent-lab:project-draft:v1:business-assistant')!);
  record.apiKey = 'synthetic-credential-sentinel';
  record.current.project.credentials = { key: 'synthetic-credential-sentinel' };
  record.current.base.privateTask = { key: 'synthetic-credential-sentinel' };
  storage.setItem('agent-lab:project-draft:v1:business-assistant', JSON.stringify(record));
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(first);
  assert.equal(reopened.getSnapshot().status, 'saved');
  assert.doesNotMatch(JSON.stringify(reopened.getSnapshot().record), /synthetic-credential-sentinel/);
  assert.deepEqual(reopened.getSnapshot().record!.current.project, firstModelStarter);
});

test('an older structured draft keeps a matching default input when opened on the first lesson', async () => {
  const storage = memoryStorage();
  const previous = new ProjectDraftStore(() => storage);
  await previous.load({ lessonId: 'validate-model-fields', stage: 'S1', kind: 'reference', project: structuredAnswerProject });
  const store = new ProjectDraftStore(() => storage);
  await store.load(first);
  const current = store.getSnapshot().record!.current;
  assert.equal(current.input, undefined, 'old records do not need rewriting');
  assert.deepEqual(current.project, structuredAnswerProject);
  const input = projectRunInput(current, projectLessons);
  assert.deepEqual(JSON.parse(input), { region: '华北', amountCents: 70000, source: 'north-01' });
  const result = await executeSandbox({ project: current.project, input }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
});

test('custom and empty inputs survive lesson changes and refresh without changing code revisions', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/local-reply.ts', 'export function localReply() { return "my preserved code"; }');
  const before = structuredClone(store.getSnapshot().record!.current);
  const input = '我的第一行问题\n我的补充要求';
  store.editInput(input);
  await store.load(second);
  assert.equal(projectRunInput(store.getSnapshot().record!.current, projectLessons), input);
  assert.deepEqual(store.getSnapshot().record!.current.project, before.project);
  assert.equal(store.getSnapshot().record!.current.revision, before.revision);
  await store.flush();
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(second);
  assert.equal(projectRunInput(reopened.getSnapshot().record!.current, projectLessons), input);
  reopened.editInput(''); await reopened.flush();
  const empty = new ProjectDraftStore(() => storage); await empty.load(first);
  assert.equal(projectRunInput(empty.getSnapshot().record!.current, projectLessons), '');
});

test('reference switches and checkpoint restores keep each input with its own code', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/main.ts', 'export function run() { return "my code"; }');
  store.editInput('我的输入');
  await store.saveCheckpoint('代码与输入', first.lessonId);
  const point = store.getSnapshot().record!.checkpoints[0];
  await store.useReference({ lessonId: 'validate-model-fields', stage: 'S1', kind: 'reference', project: structuredAnswerProject });
  assert.deepEqual(JSON.parse(projectRunInput(store.getSnapshot().record!.current, projectLessons)), { region: '华北', amountCents: 70000, source: 'north-01' });
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.draft.input, '我的输入');
  await store.restoreCheckpoint(point.id);
  assert.equal(store.getSnapshot().record!.current.input, '我的输入');
  assert.equal(store.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my code"; }');
});

test('a failed input save keeps the editable value in memory and retry preserves code', async () => {
  const storage = memoryStorage();
  let fail = false;
  const store = new ProjectDraftStore(() => ({ getItem: storage.getItem, setItem: (key, value) => { if (fail) throw new Error('quota'); storage.setItem(key, value); } }));
  await store.load(first);
  const saved = [...storage.records.values()][0];
  fail = true; store.editInput('待重试的输入');
  assert.equal(await store.flush(), false);
  assert.equal(store.getSnapshot().record!.current.input, '待重试的输入');
  assert.equal([...storage.records.values()][0], saved);
  fail = false; assert.equal(await store.flush(), true);
  assert.deepEqual(store.getSnapshot().record!.current.project, firstModelStarter);
});

test('invalid stored input is rejected without overwriting the original record', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  const key = 'agent-lab:project-draft:v1:business-assistant';
  const malformed = JSON.parse(storage.getItem(key)!);
  malformed.current.input = { unexpected: true };
  const original = JSON.stringify(malformed); storage.setItem(key, original);
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(first);
  assert.equal(reopened.getSnapshot().status, 'failed');
  assert.equal(reopened.getSnapshot().originalRaw, original);
  assert.equal(storage.getItem(key), original);
});

test('every published course preserves edited files and input through navigation, reload and checkpoint restoration', async () => {
  for (let index = 0; index < projectLessons.length; index++) {
    const lesson = projectLessons[index];
    const other = projectLessons[(index + 1) % projectLessons.length];
    const storage = memoryStorage();
    const store = new ProjectDraftStore(() => storage);
    await store.load({ lessonId: lesson.id, stage: lesson.stage, kind: 'reference', project: lesson.reference });
    assert.equal(projectRunInput(store.getSnapshot().record!.current, projectLessons), lesson.input, lesson.id);
    const entry = lesson.reference.entry;
    store.edit(entry, `${lesson.reference.files[entry]}\n// retained learner code: ${lesson.id}\n`);
    store.editInput(`${lesson.input}\n个人输入：${lesson.id}`);
    const expected = structuredClone(store.getSnapshot().record!.current);
    await store.saveCheckpoint(lesson.title, lesson.id);
    const point = store.getSnapshot().record!.checkpoints[0];
    const next = { lessonId: other.id, stage: other.stage, kind: 'reference' as const, project: other.reference };
    await store.load(next);
    assert.deepEqual(store.getSnapshot().record!.current, expected, lesson.id);
    const refreshed = new ProjectDraftStore(() => storage); await refreshed.load(next);
    assert.deepEqual(refreshed.getSnapshot().record!.current, expected, lesson.id);
    await refreshed.useReference(next);
    assert.deepEqual(refreshed.getSnapshot().record!.checkpoints.at(-1)!.draft, expected, lesson.id);
    assert.equal(projectRunInput(refreshed.getSnapshot().record!.current, projectLessons), other.input, other.id);
    await refreshed.restoreCheckpoint(point.id);
    const restored = new ProjectDraftStore(() => storage); await restored.load(next);
    assert.deepEqual(restored.getSnapshot().record!.current.project, expected.project, lesson.id);
    assert.equal(projectRunInput(restored.getSnapshot().record!.current, projectLessons), expected.input, lesson.id);
  }
});
