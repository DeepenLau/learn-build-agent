import assert from 'node:assert/strict';
import test from 'node:test';
import { readLegacyDraftArchive } from '../src/lib/course/legacy-drafts';

test('opening an old draft preserves the exact current code, every archived revision and the original record', () => {
  const draft = { code: '\ufeff// 中文\r\nconst text = "\\0";\n', lessonVersion: '1', exerciseVersion: '1.1', checksVersion: '2', updatedAt: '2026-10-22' };
  const raw = JSON.stringify({ schema: 1, lessonId: '0.2', current: draft, archives: [{ ...draft, code: '// archive-unit-fixture-one\n' }, { ...draft, code: '// archive-unit-fixture-two\r\n' }], preservedExtra: 'original' }, null, 2);
  const calls: string[] = [];
  const result = readLegacyDraftArchive('0.2', { getItem(key) { calls.push(key); return raw; } });
  assert.equal(result.status, 'ready');
  if (result.status !== 'ready') return;
  assert.equal(result.record.current.code, draft.code);
  assert.deepEqual(result.record.archives.map(item => item.code), ['// archive-unit-fixture-one\n', '// archive-unit-fixture-two\r\n']);
  assert.equal(result.raw, raw);
  assert.deepEqual(calls, ['agent-lab:draft:v1:0.2']);
});

test('missing, unreadable and corrupt legacy drafts remain distinct and never write or delete storage', () => {
  assert.deepEqual(readLegacyDraftArchive('0.2', { getItem: () => null }), { status: 'missing' });
  assert.deepEqual(readLegacyDraftArchive('0.2', { getItem: () => { throw new Error('storage unavailable'); } }), { status: 'failed', raw: null });
  for (const raw of ['', '{broken', 'null', '{"schema":2}', JSON.stringify({ schema: 1, lessonId: '0.3', current: {}, archives: [] })]) {
    assert.deepEqual(readLegacyDraftArchive('0.2', { getItem: () => raw }), { status: 'failed', raw });
  }
});
