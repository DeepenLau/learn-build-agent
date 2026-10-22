import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createProjectArchive } from '../src/lib/project-course/export';
import { contextSummaryProject } from '../src/lib/project-course/context-budget-projects';
import { contextMcpProject } from './context-mcp-fixture';
import { contextProject } from '../src/lib/project-course/context-project';

for (const [label, project] of [['local query', contextProject], ['actual MCP stdio', contextMcpProject], ['rolling summary', contextSummaryProject]] as const) {
test(`an exported ${label} project persists completed conversation snapshots across a new process`, { timeout: 30000 }, async () => {
  const renamed = structuredClone(project);
  renamed.files['src/my-session.ts'] = renamed.files['src/context-session.ts'];
  delete renamed.files['src/context-session.ts'];
  for (const file of Object.keys(renamed.files)) renamed.files[file] = renamed.files[file].replaceAll("'./context-session'", "'./my-session'");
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
    if (label === 'actual MCP stdio') {
      assert.ok(resumed.events.some((event: { kind: string; output?: { transport?: string } }) => event.kind === 'mcp-message' && event.output?.transport === 'stdio'));
      const current = await request('/api/conversations');
      const source = join(directory, 'project/src/mcp-service.ts'), original = await readFile(source, 'utf8');
      await writeFile(source, original.replace('execute: (args: unknown) => queryFactSchema.parse(querySales(data, querySchema.parse(args))),', 'execute: (_args: unknown) => { while (true) {} },'));
      const response = await fetch(server.url + '/api/run', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' }, body: JSON.stringify({ runId: 'stop-query', input: '同月华南呢？', conversationId: firstId }) });
      let stopped: { status: string; conversation?: unknown } | undefined, sent = false, pending = '';
      const reader = response.body!.getReader(), decoder = new TextDecoder();
      for (;;) {
        const chunk = await reader.read(); if (chunk.done) break;
        pending += decoder.decode(chunk.value, { stream: true });
        let newline;
        while ((newline = pending.indexOf('\n')) >= 0) {
          const message = JSON.parse(pending.slice(0, newline)); pending = pending.slice(newline + 1);
          if (!sent && message.type === 'event' && message.event.kind === 'mcp-message' && message.event.output.direction === 'sent' && message.event.output.message?.method === 'tools/call') {
            sent = true;
            await new Promise(resolveDelay => setTimeout(resolveDelay, 100));
            await request('/api/stop', { runId: 'stop-query' });
          }
          if (message.type === 'result') stopped = message.result;
        }
      }
      assert.equal(sent, true, 'stop while this MCP query is pending');
      assert.equal(stopped?.status, 'stopped'); assert.equal(stopped?.conversation, undefined);
      assert.deepEqual((await request('/api/conversations')).record, current.record);
      await writeFile(source, original);
      const afterStop = await request('/api/run', { runId: 'after-stop', input: '改为线上呢？', conversationId: firstId });
      assert.equal(afterStop.status, 'completed', afterStop.error);
      assert.deepEqual(afterStop.value.facts[0].filters, { month: '2026-09', region: '华东', channel: 'online' });
    }
    if (label === 'rolling summary') {
      assert.equal(resumed.conversation.state.schema, 2);
      const third = await request('/api/run', { runId: 'roll-summary', input: '2026-10 华东销售额', conversationId: firstId });
      assert.equal(third.status, 'completed', third.error);
      assert.equal(third.conversation.state.summary.facts[0].filters.month, '2026-10');
      const policy = join(directory, 'project/src/context-policy.ts');
      await writeFile(policy, (await readFile(policy, 'utf8')).replace('maxHistoryTurns: 2', 'maxHistoryTurns: 0'));
      await server.stop(); server = await start();
      const continued = await request('/api/run', { runId: 'summary-after-restart', input: '那上个月呢？', conversationId: firstId });
      assert.equal(continued.status, 'completed', continued.error);
      assert.deepEqual(continued.value.facts[0].rowIds, ['s1', 's2']);
      const sent = continued.events.find((event: { kind: string }) => event.kind === 'model-request').input.input;
      assert.equal(sent.filter((item: { role?: string }) => item.role === 'user').length, 1);
      assert.ok(sent.some((item: { content?: string }) => item.content?.includes('context_summary')));
      const failedQuery = await request('/api/run', { runId: 'unresolved-query', input: '2026-10 华北销售额', data: { dataset: 'unavailable', rows: [], readError: true }, conversationId: firstId });
      assert.equal(failedQuery.status, 'completed', failedQuery.error); assert.deepEqual(failedQuery.value.facts, []);
      await server.stop(); server = await start();
      const uncertain = await request('/api/run', { runId: 'unresolved-after-restart', input: '那上个月呢？', conversationId: firstId });
      assert.equal(uncertain.status, 'completed', uncertain.error); assert.deepEqual(uncertain.value.facts, []);
      assert.ok(!uncertain.events.some((event: { kind: string }) => event.kind === 'tool-call'));

    }
    const archive = await createProjectArchive(renamed);
    assert.equal(archive.includes(Buffer.from(firstId)), false, 'live sessions never enter a new source package');
  } finally { await server.stop(); await rm(directory, { recursive: true, force: true }); }
});
}
