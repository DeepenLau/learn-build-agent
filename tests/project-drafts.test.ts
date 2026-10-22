import assert from 'node:assert/strict';
import test from 'node:test';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';
import { firstModelStarter, firstModelProject, instructionStarter } from '../src/lib/project-course/stage-one';
import { executeSandbox } from '../src/lib/execution/sandbox';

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
  store.edit('src/greeting.ts', 'export function greet(name: string) { return "mine:" + name; }');
  await store.load(second);
  assert.match(store.getSnapshot().record!.current.project.files['src/greeting.ts'], /mine:/);
  assert.equal(store.getSnapshot().record!.current.base.project.version, firstModelStarter.version);
  assert.equal(await store.flush(), true);
  const restored = new ProjectDraftStore(() => storage);
  await restored.load(second);
  const current = restored.getSnapshot().record!.current;
  assert.equal(current.revision, 1);
  assert.deepEqual((await executeSandbox({ project: current.project, data: 'next lesson' })).value, { message: 'mine:next lesson' });
  assert.equal(storage.getItem('agent-lab:draft:v1:0.3'), 'legacy original');
});

test('reference and checkpoint switches archive the entire current draft before replacing it', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/main.ts', 'export function run() { return "my main"; }');
  store.edit('src/greeting.ts', 'export const original = "my module";');
  assert.equal(await store.saveCheckpoint('完成首次修改', first.lessonId), true);
  const point = store.getSnapshot().record!.checkpoints[0];
  assert.equal(await store.useReference({ ...first, kind: 'reference', project: firstModelProject }), true);
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.draft.project.files['src/greeting.ts'], 'export const original = "my module";');
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.reason, 'before-switch');
  assert.equal(await store.restoreCheckpoint(point.id), true);
  assert.equal(store.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my main"; }');
  assert.equal(store.getSnapshot().record!.current.project.files['src/greeting.ts'], 'export const original = "my module";');
  assert.equal(store.getSnapshot().record!.checkpoints.at(-1)!.draft.project.version, firstModelProject.version);
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(second);
  assert.deepEqual(reopened.getSnapshot().record, store.getSnapshot().record);
});

test('failed archival cannot replace code and autosave failure retains edits for export', async () => {
  const storage = memoryStorage();
  let quota = false;
  const access = () => ({ getItem: storage.getItem, setItem: (key: string, value: string) => { if (quota) throw new Error('quota'); storage.setItem(key, value); } });
  const store = new ProjectDraftStore(access); await store.load(first);
  store.edit('src/greeting.ts', 'export function greet() { return "unsaved work"; }');
  quota = true;
  assert.equal(await store.flush(), false);
  const before = structuredClone(store.getSnapshot().record);
  assert.equal(await store.useReference(second), false);
  assert.deepEqual(store.getSnapshot().record, before);
  assert.equal(store.getSnapshot().status, 'failed');
  assert.match(JSON.stringify(store.getSnapshot().record), /unsaved work/);
  quota = false; assert.equal(await store.flush(), true);
  const reopened = new ProjectDraftStore(access); await reopened.load(first);
  assert.equal(reopened.getSnapshot().record!.current.project.files['src/greeting.ts'], before!.current.project.files['src/greeting.ts']);
});

test('a later lesson adds only explicitly requested missing scaffold files', async () => {
  const storage = memoryStorage();
  const store = new ProjectDraftStore(() => storage); await store.load(first);
  store.edit('src/main.ts', 'export function run() { return "my implementation"; }');
  assert.equal(Object.hasOwn(store.getSnapshot().record!.current.project.files, 'src/prompt.ts'), false);
  assert.equal(await store.addProvidedFiles(instructionStarter), true);
  assert.equal(store.getSnapshot().record!.current.project.files['src/main.ts'], 'export function run() { return "my implementation"; }');
  assert.equal(store.getSnapshot().record!.current.project.files['src/prompt.ts'], instructionStarter.files['src/prompt.ts']);
  const updated = { ...first, project: { ...firstModelStarter, version: 'request-start-v2' } };
  const reopened = new ProjectDraftStore(() => storage); await reopened.load(updated);
  assert.equal(reopened.getSnapshot().record!.current.base.project.version, 'request-start-v1');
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
