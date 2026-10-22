import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createProjectArchive } from '../src/lib/project-course/export';
import { contextProject } from '../src/lib/project-course/context-project';

test('an exported project persists completed conversation snapshots across a new process', { timeout: 30000 }, async () => {
  const renamed = structuredClone(contextProject);
  renamed.files['src/my-session.ts'] = renamed.files['src/context-session.ts'];
  delete renamed.files['src/context-session.ts'];
  renamed.files['src/main.ts'] = renamed.files['src/main.ts'].replace("'./context-session'", "'./my-session'");
  const directory = await mkdtemp(join(tmpdir(), 'course-context-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(renamed));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  await symlink(resolve('node_modules'), join(directory, 'node_modules'), 'dir');
  async function start() {
    const processHandle = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
    const url = await new Promise<string>((resolveUrl, reject) => {
      const timer = setTimeout(() => reject(new Error('server startup timed out')), 10000);
      processHandle.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolveUrl(match[0]); } });
      processHandle.once('exit', code => { clearTimeout(timer); reject(new Error('server exited ' + code)); });
    });
    return { url, processHandle, stop: async () => { if (processHandle.exitCode === null && processHandle.signalCode === null) { processHandle.kill('SIGTERM'); await new Promise(resolveExit => processHandle.once('exit', resolveExit)); } } };
  }
  let server = await start();
  const request = async (path: string, body?: unknown) => {
    const response = await fetch(server.url + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal(response.status, 200); return response.json();
  };
  try {
    const initial = await request('/api/conversations'); assert.equal(initial.enabled, true);
    const firstId = initial.record.selected;
    const result = await request('/api/run', { runId: 'first', input: '2026-10 华东销售额是多少？', conversationId: firstId });
    assert.equal(result.status, 'completed', result.error);
    assert.equal(result.conversation.id, firstId);
    const saved = await request('/api/conversations'); assert.equal(saved.record.sessions[0].revision, 1);
    assert.equal(saved.record.sessions[0].state.turns.length, 1);
    await request('/api/conversations', { action: 'create' });
    const second = await request('/api/conversations'); assert.notEqual(second.record.selected, firstId);
    await server.stop(); server = await start();
    const restored = await request('/api/conversations'); assert.deepEqual(restored.record, second.record);
    await request('/api/conversations', { action: 'select', id: firstId });
    assert.deepEqual((await request('/api/conversations')).record.sessions[0].state, saved.record.sessions[0].state);
    const resumed = await request('/api/run', { runId: 'after-restart', input: '那上个月呢？', conversationId: firstId });
    assert.equal(resumed.status, 'completed', resumed.error);
    assert.deepEqual(resumed.value.facts[0].rowIds, ['s1', 's2']);
    assert.equal(resumed.value.facts[0].filters.month, '2026-09');
    const archive = await createProjectArchive(renamed);
    assert.equal(archive.includes(Buffer.from(firstId)), false, 'live sessions never enter a new source package');
  } finally { await server.stop(); await rm(directory, { recursive: true, force: true }); }
});
