import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { executeStandaloneEvaluation } from '../src/lib/project-course/standalone/evaluation-transport';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';
import { evaluationProject } from '../src/lib/project-course/evaluation-projects';
import { startStandaloneExecution } from '../src/lib/project-course/standalone/transport';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { projectModelBudget } from '../src/lib/models/project';
import type { ProjectSource, SandboxResult } from '../src/lib/execution/types';

const project: ProjectSource = {
  id: 'stream-boundary', version: '1', entry: 'src/main.ts',
  files: { 'src/main.ts': String.raw`export function run(input: string) {
    if (input === 'return-nul') return '\0suffix';
    const count = input === 'chunk-control' ? 120 : 200;
    const character = input === 'nul' ? '\0' : '\u0001';
    for (let i = 0; i < count; i++) console.log(character.repeat(75));
    return { ok: true };
  }` },
};

async function serveProject(source: ProjectSource) {
  const directory = await mkdtemp(join(tmpdir(), 'course-stream-export-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(source));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  assert.equal(await readFile(join(directory, 'project', source.entry), 'utf8'), source.files[source.entry]);
  await symlink(resolve('node_modules'), join(directory, 'node_modules'), 'dir');
  const child = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', value => { stderr += value; });
  const url = await new Promise<string>((done, fail) => {
    const timer = setTimeout(() => fail(new Error('server startup: ' + stderr)), 10000);
    child.stdout.on('data', chunk => {
      const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) { clearTimeout(timer); done(match[0]); }
    });
    child.once('exit', code => { clearTimeout(timer); fail(new Error(`server exited ${code}: ${stderr}`)); });
  });
  return { url, close: async () => {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(done => child.once('exit', done));
      child.kill('SIGTERM'); await exited;
    }
    await rm(directory, { recursive: true, force: true });
    assert.equal(stderr, '');
  } };
}

test('the actual exported client preserves legal escaped logs and agrees with the JSON API', { timeout: 20000 }, async () => {
  const expected = await executeSandbox({ project, input: 'full', budget: projectModelBudget });
  assert.equal(expected.status, 'completed');
  assert.equal(expected.logs.length, 200);
  assert.equal(expected.logs.join('').length, 15000);
  const server = await serveProject(project), originalFetch = globalThis.fetch;
  try {
    for (const input of ['full', 'nul', 'return-nul']) {
      const expected = await executeSandbox({ project, input, budget: projectModelBudget });
      assert.equal(expected.status, 'completed', expected.error);
      const jsonResponse = await originalFetch(server.url + '/api/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: crypto.randomUUID(), input }) });
      assert.equal(jsonResponse.status, 200);
      const json: SandboxResult = await jsonResponse.json();
      assert.equal(json.status, 'completed');
      assert.deepEqual(json.value, expected.value);
      assert.deepEqual(json.logs, expected.logs);
      assert.equal(json.events?.length, expected.events?.length);
      const response = await originalFetch(server.url + '/api/run', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' }, body: JSON.stringify({ runId: crypto.randomUUID(), input }) });
      const messages = (await response.text()).trim().split('\n').map(line => JSON.parse(line));
      const terminal = messages.at(-1).result;
      assert.equal(terminal.status, 'completed');
      assert.equal(terminal.events, undefined);
      assert.equal(terminal.logs, undefined);
      assert.equal(terminal.outputText, undefined);
      assert.equal(messages.filter(message => message.type === 'event').length, expected.events?.length);
      globalThis.fetch = (input, options) => originalFetch(new URL(String(input), server.url), options);
      const streamed = await startStandaloneExecution(input, 'normal').result;
      assert.equal(streamed.status, 'completed', streamed.error);
      assert.deepEqual(streamed.value, expected.value);
      assert.deepEqual(streamed.logs, json.logs);
      assert.deepEqual(streamed.events?.map(event => event.kind), json.events?.map(event => event.kind));
    }
  } finally { globalThis.fetch = originalFetch; await server.close(); }
});

function byteStream(chunks: Uint8Array[]) {
  let index = 0;
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) { if (index < chunks.length) controller.enqueue(chunks[index++]); else controller.close(); },
  }), { headers: { 'content-type': 'application/x-ndjson' } });
}

test('the same actual output evidence survives separate, fragmented and coalesced network messages', async () => {
  const runId = '00000000-0000-4000-8000-000000000001';
  const actual = await executeSandbox({ project, input: 'chunk-control', runId, budget: projectModelBudget });
  assert.equal(actual.status, 'completed');
  // Preserve the previous server's full terminal envelope as a valid protocol input.
  const lines = [...actual.events!.map(event => JSON.stringify({ type: 'event', runId, event }) + '\n'), JSON.stringify({ type: 'result', runId, result: actual }) + '\n'];
  const bytes = Buffer.from(lines.join(''));
  assert.ok(lines.every(line => line.length < 200000));
  assert.ok(bytes.length > 200000);
  const originalFetch = globalThis.fetch, originalId = crypto.randomUUID;
  crypto.randomUUID = (): typeof runId => runId;
  try {
    for (const chunks of [lines.map(line => Buffer.from(line)), Array.from({ length: Math.ceil(bytes.length / 1024) }, (_, index) => bytes.subarray(index * 1024, (index + 1) * 1024)), [bytes]]) {
      assert.deepEqual(Buffer.concat(chunks), bytes);
      globalThis.fetch = async () => byteStream(chunks);
      const result = await startStandaloneExecution('chunk-control', 'normal').result;
      assert.equal(result.status, 'completed', result.error);
      assert.deepEqual(result.value, { ok: true });
      assert.deepEqual(result.logs, actual.logs);
      assert.deepEqual(result.events, actual.events);
    }
  } finally { globalThis.fetch = originalFetch; crypto.randomUUID = originalId; }
});


test('valid evaluation snapshots may share one network chunk without exceeding the per-message limit', async () => {
  const report = await runProjectEvaluation({ rules: evaluationProject, candidates: [{ label: 'before', project: evaluationProject }, { label: 'after', project: evaluationProject }] });
  assert.ok(report.rows.every(row => row.passed));
  const progress = JSON.stringify({ type: 'progress', report }) + '\n';
  // Compare the complete JSON payload: optional SDK params: undefined is absent on the wire.
  const transmittedReport = JSON.parse(progress).report;
  assert.ok(progress.length < 8000000);
  // Repeated identical progress notifications are harmless; their network grouping is arbitrary.
  const lines = [...Array.from({ length: Math.ceil(8000000 / progress.length) + 1 }, () => progress), JSON.stringify({ type: 'result', report }) + '\n'];
  const bytes = Buffer.from(lines.join(''));
  const originalFetch = globalThis.fetch;
  try {
    for (const chunks of [lines.map(line => Buffer.from(line)), [bytes]]) {
      assert.deepEqual(Buffer.concat(chunks), bytes);
      let seen = 0;
      globalThis.fetch = async () => byteStream(chunks);
      const actual = await executeStandaloneEvaluation({ onProgress: () => { seen++; } });
      assert.deepEqual(actual, transmittedReport);
      assert.equal(seen, lines.length);
    }
  } finally { globalThis.fetch = originalFetch; }
});

test('a genuinely oversized or interrupted execution message retains earlier evidence', async () => {
  const originalFetch = globalThis.fetch;
  try {
    for (const ending of ['oversized-line', 'oversized-remainder', 'disconnected']) {
      globalThis.fetch = async (_input, options) => {
        const { runId } = JSON.parse(String(options?.body));
        const event = { id: `${runId}:1`, runId, sequence: 1, elapsedMs: 0, kind: 'log', label: 'log', output: 'kept' };
        const good = JSON.stringify({ type: 'event', runId, event }) + '\n';
        const oversized = JSON.stringify({ type: 'result', runId, result: { status: 'completed', value: 'x'.repeat(200001) } });
        return byteStream([Buffer.from(good + (ending === 'disconnected' ? '' : oversized + (ending === 'oversized-line' ? '\n' : '')))]);
      };
      const result = await startStandaloneExecution('', 'normal').result;
      assert.equal(result.status, 'failed');
      assert.equal(result.errorKind, 'infrastructure');
      assert.match(result.error!, ending === 'disconnected' ? /提前结束/ : /超过上限/);
      assert.deepEqual(result.logs, ['kept']);
      assert.equal(result.events?.length, 1);
      assert.equal(result.value, undefined);
    }
  } finally { globalThis.fetch = originalFetch; }
});

test('stopping the public execution transport keeps evidence received before the stop', async () => {
  const originalFetch = globalThis.fetch;
  let stops = 0;
  try {
    globalThis.fetch = async (input, options) => {
      if (input === '/api/stop') { stops++; return new Response('{}'); }
      const { runId } = JSON.parse(String(options?.body));
      const event = { id: `${runId}:1`, runId, sequence: 1, elapsedMs: 0, kind: 'log', label: 'log', output: 'kept' };
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(Buffer.from(JSON.stringify({ type: 'event', runId, event }) + '\n'));
        options?.signal?.addEventListener('abort', () => controller.error(new Error('aborted')), { once: true });
      } }));
    };
    const execution = startStandaloneExecution('', 'normal', { onEvent: () => execution.stop() });
    const result = await execution.result;
    assert.equal(result.status, 'stopped');
    assert.deepEqual(result.logs, ['kept']);
    assert.equal(result.events?.length, 1);
    assert.equal(stops, 1);
  } finally { globalThis.fetch = originalFetch; }
});

test('evaluation interruption and oversized lines retain progress, and cancellation keeps the stopped report', async () => {
  const report = await runProjectEvaluation({ rules: evaluationProject, candidates: [{ label: 'before', project: evaluationProject }, { label: 'after', project: evaluationProject }] });
  const progress = JSON.stringify({ type: 'progress', report }) + '\n';
  const transmittedReport = JSON.parse(progress).report;
  const originalFetch = globalThis.fetch;
  try {
    for (const ending of ['oversized-line', 'oversized-remainder', 'disconnected', 'cancelled']) {
      const controller = new AbortController(), seen: typeof report[] = [];
      let stops = 0;
      globalThis.fetch = async input => {
        if (input === '/api/stop') { stops++; return new Response('{}'); }
        const oversized = JSON.stringify({ type: 'error', error: 'x'.repeat(8000001) });
        const last = ending === 'cancelled' ? JSON.stringify({ type: 'result', report: { ...report, status: 'stopped' } }) + '\n' : ending === 'disconnected' ? '' : oversized + (ending === 'oversized-line' ? '\n' : '');
        return byteStream([Buffer.from(progress + last)]);
      };
      const running = executeStandaloneEvaluation({ signal: controller.signal, onProgress: value => { seen.push(value); if (ending === 'cancelled' && seen.length === 1) controller.abort(); } });
      if (ending === 'cancelled') assert.equal((await running).status, 'stopped');
      else await assert.rejects(running, ending === 'disconnected' ? /提前结束/ : /超过传输上限/);
      assert.deepEqual(seen[0], transmittedReport);
      assert.equal(seen.length, ending === 'cancelled' ? 2 : 1);
      assert.equal(stops, 1);
    }
  } finally { globalThis.fetch = originalFetch; }
});
