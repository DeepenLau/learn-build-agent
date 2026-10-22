import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { structuredAnswerProject } from '../src/lib/project-course/structured';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ProjectScenario, SandboxResult } from '../src/lib/execution/types';

async function main() {
  const directory = await mkdtemp(join(tmpdir(), 'course-structured-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(structuredAnswerProject));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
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
    const run = async (input: string, scenario?: ProjectScenario): Promise<SandboxResult> => {
      const response = await fetch(`${url}/api/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: `structured-${++runs}`, input, scenario }) });
      assert.equal(response.status, 200); return response.json();
    };
    const cases: { input: string; scenario?: ProjectScenario; expected?: unknown; error?: string }[] = [
      { input: '{"region":"华南","amountCents":47000,"source":"south-02"}', expected: { answer: { region: '华南', amountCents: 47000, source: 'south-02' } } },
      { input: '{"region":"华北","amountCents":0,"source":"north-zero"}', expected: { answer: { region: '华北', amountCents: 0, source: 'north-zero' } } },
      { input: '{"region":"华南","amountCents":47000,"source":"south-02"}', scenario: 'structured-alternate', expected: { answer: { region: '东北', amountCents: 72000, source: 'response-72' } } },
      { input: '{"region":"华南","amountCents":47000,"source":"south-02"}', scenario: 'structured-string', error: 'schema_error' },
      { input: '{"amountCents":', error: 'parse_error' },
      { input: '{"region":"华南","amountCents":-1,"source":"south-02"}', error: 'schema_error' },
      { input: '{"region":"华南","amountCents":"47000","source":"south-02"}', error: 'schema_error' },
      { input: '{"region":"华南","amountCents":0}', error: 'schema_error' },
      { input: '  ', error: 'input_error' },
      { input: '数'.repeat(700), error: 'budget_error' },
    ];
    for (const item of cases) {
      const local = await run(item.input, item.scenario);
      const browser = await executeSandbox({ project: structuredAnswerProject, data: item.input, scenario: item.scenario }, { simulatedModel: (request, context) => simulateProjectModel(request, context, item.scenario) });
      assert.equal(local.status, browser.status, local.error);
      assert.deepEqual(local.value, browser.value);
      if (item.error) {
        assert.equal(local.status, 'failed'); assert.match(local.error ?? '', new RegExp(item.error));
        assert.equal(local.source?.file, ['input_error', 'budget_error'].includes(item.error) ? 'src/budget.ts' : 'src/answer.ts');
      } else { assert.equal(local.status, 'completed', local.error); assert.deepEqual(local.value, item.expected); }
    }
    const file = 'src/budget.ts', changed = structuredAnswerProject.files[file].replace('remainingOutputTokens: 512', 'remainingOutputTokens: 0');
    assert.equal(await readFile(join(directory, 'project', file), 'utf8'), structuredAnswerProject.files[file]);
    await writeFile(join(directory, 'project', file), changed);
    const exhausted = await run(cases[0].input);
    assert.equal(exhausted.status, 'failed'); assert.match(exhausted.error ?? '', /budget_error/);
    assert.equal(exhausted.events?.some(event => event.kind === 'model-request'), false);
    console.log(JSON.stringify({ directory, cases: cases.length, install: 'passed', sharedCore: true, changedModuleBlocksDispatch: true, liveProviders: false }, null, 2));
  } finally {
    if (server.exitCode === null && server.signalCode === null) { server.kill('SIGTERM'); await new Promise(resolve => server.once('exit', resolve)); }
  }
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
