import assert from 'node:assert/strict';
import test from 'node:test';
import { ContextStore, contextStorageKey } from '../src/lib/project-course/context-store';

function storage() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}
test('new and continued conversations keep independent snapshots across reload without touching code records', () => {
  const data = storage(); data.setItem('agent-lab:project-draft:v1:business-assistant', 'personal source sentinel');
  const store = new ContextStore(() => data);
  const server = store.getServerSnapshot(); store.load();
  assert.equal(store.getServerSnapshot(), server); assert.equal(server.record, null);
  const one = store.capture(); assert.equal(one.state, null);
  assert.equal(store.commit({ ...one, state: { turns: ['one'] } }), true);
  assert.equal(store.commit({ ...one, state: { turns: ['stale'] } }), false);
  store.create(); const two = store.capture(); assert.notEqual(two.id, one.id); assert.equal(two.state, null);
  assert.equal(store.commit({ ...one, revision: 1, state: { turns: ['late wrong selection'] } }), false);
  store.select(one.id); assert.deepEqual(store.capture().state, { turns: ['one'] });
  const reopened = new ContextStore(() => data); reopened.load();
  assert.deepEqual(reopened.capture(), store.capture());
  reopened.select(two.id); assert.equal(reopened.capture().state, null);
  assert.equal(data.getItem('agent-lab:project-draft:v1:business-assistant'), 'personal source sentinel');
  assert.ok(data.getItem(contextStorageKey));
});

test('corrupt records remain untouched and unavailable storage retains the completed conversation in memory', () => {
  const data = storage(); const raw = '{"schema":99,"original":"keep"}'; data.setItem(contextStorageKey, raw);
  const broken = new ContextStore(() => data); broken.load();
  broken.create(); const snapshot = broken.capture();
  assert.equal(broken.commit({ ...snapshot, state: { turns: ['in memory'] } }), true);
  assert.equal(data.getItem(contextStorageKey), raw);
  assert.equal(broken.getSnapshot().originalRaw, raw);
  assert.equal(broken.getSnapshot().status, 'memory');
  let quota = true;
  const access = () => ({ getItem: () => null, setItem: (_key: string, value: string) => { if (quota) throw new Error('quota'); data.setItem(contextStorageKey, value); } });
  const unavailable = new ContextStore(access); unavailable.load();
  const first = unavailable.capture(); unavailable.commit({ ...first, state: { turns: ['retained answer'] } });
  assert.deepEqual(unavailable.capture().state, { turns: ['retained answer'] });
  assert.equal(unavailable.getSnapshot().status, 'memory');
  quota = false; unavailable.retry(); assert.equal(unavailable.getSnapshot().status, 'saved');
});

test('retry after an unavailable empty store saves memory state without overwriting an existing record', () => {
  const data = storage(); let denied = true;
  const store = new ContextStore(() => { if (denied) throw new Error('unavailable'); return data; });
  store.load(); store.commit({ ...store.capture(), state: { turns: ['keep until storage returns'] } });
  denied = false; store.retry(); assert.equal(store.getSnapshot().status, 'saved');
  assert.ok(data.getItem(contextStorageKey)?.includes('keep until storage returns'));
});
