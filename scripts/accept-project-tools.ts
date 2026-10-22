import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { salesToolProject } from '../src/lib/project-course/sales-tools';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario, SandboxResult } from '../src/lib/execution/types';

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'course-tools-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(salesToolProject));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  for (const [file, source] of Object.entries(salesToolProject.files)) assert.equal(await readFile(join(directory, 'project', file), 'utf8'), source);
  const install = spawn('pnpm', ['install', '--ignore-scripts'], { cwd: directory, stdio: 'inherit' });
  assert.equal(await new Promise(resolve => install.once('exit', resolve)), 0);
  const server = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0', PATH: process.env.PATH }, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stderr.on('data', chunk => process.stderr.write(chunk));
  try {
    const url = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('独立服务启动超时')), 10000);
      server.stdout.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolve(match[0]); } });
      server.once('exit', code => { clearTimeout(timer); reject(new Error(`独立服务退出：${code}`)); });
    });
    let runs = 0;
    const run = async (options: { input: string; data?: unknown; scenario?: ProjectScenario }): Promise<SandboxResult> => {
      const response = await fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: `sales-${++runs}`, ...options }) });
      assert.equal(response.status, 200); return response.json();
    };
    const data = { dataset: 'local-override', rows: [{ id: 'changed-local', amountCents: 76543, month: '2026-10', region: '华南', channel: 'online', product: 'A', quantity: 1 }] };
    const input = '2026-10 华南销售额是多少？';
    const cases: { input: string; data?: unknown; scenario?: ProjectScenario; status: string }[] = [
      { input, status: 'completed' },
      { input, data, scenario: 'tool-changed-id', status: 'completed' },
      { input, data: { ...data, rows: [] }, status: 'completed' },
      { input, data: { ...data, readError: true }, status: 'completed' },
      { input, data: null, status: 'completed' },
      { input, scenario: 'tool-prototype', status: 'completed' },
      { input, scenario: 'tool-extra-args', status: 'completed' },
      { input, scenario: 'tool-wrong-fact', status: 'failed' },
      { input, scenario: 'tool-bad-final', status: 'failed' },
    ];
    const results = [];
    for (const item of cases) {
      const local = await run(item);
      const shared = await executeSandbox({ project: salesToolProject, ...item, budget: { timeMs: 5000 } }, { simulatedModel: (request, context) => simulateProjectModel(request, context, item.scenario) });
      assert.equal(local.status, item.status, local.error);
      assert.equal(local.status, shared.status, local.error);
      assert.deepEqual(local.value, shared.value);
      assert.deepEqual(local.projectSnapshot?.data, item.data);
      const calls = local.events?.filter(event => event.kind === 'tool-call');
      assert.equal(calls?.length, shared.events?.filter(event => event.kind === 'tool-call').length);
      assert.deepEqual(local.events?.filter(event => event.kind === 'model-request').map(event => event.input), shared.events?.filter(event => event.kind === 'model-request').map(event => event.input));
      results.push({ input, scenario: item.scenario ?? 'normal', injected: Object.hasOwn(item, 'data'), status: local.status, value: local.value });
    }
    await writeFile(join(directory, 'project/src/sales-data.ts'), 'export const salesFixture = ' + JSON.stringify(data) + ';\n');
    const changed = await run({ input });
    assert.equal(changed.status, 'completed', changed.error);
    assert.equal((changed.value as { facts: { amountCents: number }[] }).facts[0].amountCents, 76543);
    console.log(JSON.stringify({ directory, cases: results, install: 'passed', exactCoreFiles: true, editedFixtureChangesAnswer: true, liveProviders: false }, null, 2));
  } finally {
    if (server.exitCode === null && server.signalCode === null) { server.kill('SIGTERM'); await new Promise(resolve => server.once('exit', resolve)); }
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
