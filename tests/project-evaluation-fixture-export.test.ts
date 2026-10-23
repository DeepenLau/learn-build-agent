import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, writeFile, symlink, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createProjectArchive } from '../src/lib/project-course/export';
import { analysisProject } from '../src/lib/project-course/analysis-projects';
import type { EvaluationSample, ProjectEvaluation } from '../src/lib/project-course/evaluation';
import type { ProjectSource } from '../src/lib/execution/types';

const data = { dataset: 'export-evaluation', rows: [
  { id: 'oct', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 7300, quantity: 4 },
  { id: 'sept', month: '2026-09', region: '华东', channel: 'online', product: 'A', amountCents: 2100, quantity: 2 },
] };
const sample = (kind: EvaluationSample['kind']): EvaluationSample => ({ id: kind!, kind, label: kind!, input: '2026-10华东线上销售额', ...(kind === 'chat-followup' ? { followup: '那上个月呢？' } : {}), data, expectedFacts: [], scenario: 'normal' });
function entry(samples: EvaluationSample[]) {
  return `import { run as business } from './main';
  export async function run(input, adapters) {
    if(input && typeof input==='object' && input.evaluation) {
      if(adapters.report || adapters.task || adapters.preference || adapters.session || adapters.mcp) throw new Error('private_capability_in_rules');
      if(input.evaluation==='plan') return ${JSON.stringify({ version: '1', rulesVersion: 'fixture-only', samples })};
      return adapters.data.runs.map(run=>({candidate:run.candidate,sampleId:run.sampleId,passed:false,outcome:'failed',issues:['fixture-only-no-business-score']}));
    }
    return business(input,adapters);
  }`;
}

function descendants(parent: number) {
  const processes = execFileSync('ps', ['-axo', 'pid=,ppid=,command='], { encoding: 'utf8' }).trim().split('\n').map(line => {
    const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.*)$/)!;
    return { pid: Number(match[1]), parent: Number(match[2]), command: match[3] };
  });
  const owned = new Set([parent]);
  for (let pass = 0; pass < 5; pass++) for (const process of processes) if (owned.has(process.parent)) owned.add(process.pid);
  return processes.filter(process => process.pid !== parent && owned.has(process.pid));
}

test('the actual export uses isolated evaluation stores and real MCP while personal files remain untouched', { timeout: 120000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'course-evaluation-fixture-'));
  const samples = ['chat-followup', 'corrected-preference', 'task-delivery'].map(kind => sample(kind as EvaluationSample['kind']));
  const project: ProjectSource = { ...analysisProject, entry: 'src/evaluation-fixture.ts', files: { ...analysisProject.files, 'src/evaluation-fixture.ts': entry(samples) } };
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(project));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  await symlink(resolve('node_modules'), join(directory, 'node_modules'), 'dir');
  const originals = new Map<string, string>([
    ['.project-conversations.json', 'private-conversation-must-not-be-read'],
    ['.course-preferences.json', 'private-preference-must-not-be-read'],
    ['.course-tasks/records.json', 'private-task-must-not-be-read'],
    ['.course-reports/ledger.json', 'private-report-must-not-be-read'],
  ]);
  for (const [file, raw] of originals) { await mkdir(resolve(directory, file, '..'), { recursive: true }); await writeFile(join(directory, file), raw); }
  const child = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0', EVALUATION_TEST_SECRET: 'private-evaluation-fixture-canary' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  try {
    const url = await new Promise<string>((done, fail) => {
      const timer = setTimeout(() => fail(new Error(stderr || 'server startup timeout')), 10000);
      child.stdout.on('data', chunk => { const found = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (found) { clearTimeout(timer); done(found[0]); } });
      child.once('exit', code => { clearTimeout(timer); fail(new Error('server exited ' + code)); });
    });
    const evaluate = async (id: string) => {
      const response = await fetch(url + '/api/evaluate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: id }) });
      assert.equal(response.status, 200);
      const messages = (await response.text()).trim().split('\n').map(line => JSON.parse(line));
      const last = messages.at(-1); assert.equal(last.type, 'result', JSON.stringify(last));
      assert.ok(!JSON.stringify(last).includes('private-evaluation-fixture-canary'));
      return last.report as ProjectEvaluation;
    };
    const report = await evaluate('http-evaluation');
    for (const run of report.runs) {
      assert.ok(run.steps.every(step => step.result.status === 'completed'), run.steps.map(step => step.result.error).join('\n'));
      assert.equal(run.effects.activeTaskLocks, 0);
      assert.ok(run.steps.some(step => step.result.events?.some(event => event.kind === 'mcp-message' && JSON.stringify(event.output).includes('"transport":"http"'))));
      if (run.sampleId === 'chat-followup') assert.equal((run.result?.value as { facts: { amountCents: number }[] }).facts[0].amountCents, 2100);
      if (run.sampleId === 'corrected-preference') assert.equal((run.effects.preferences?.state as { entries: { value: string }[] }).entries[1].value, 'detailed');
      if (run.sampleId === 'task-delivery') { assert.equal(run.effects.files.length, 1); assert.equal(run.effects.deliverAttempts, 1); }
    }
    assert.equal(new Set(report.runs.flatMap(run => run.effects.conversations?.sessions.map(session => session.id) ?? [])).size, 8);
    for (const name of ['project', 'base']) {
      await writeFile(join(directory, name, 'src/mcp-transport.ts'), "export const mcpTransport: 'stdio' | 'http' = 'stdio';\n");
      await writeFile(join(directory, name, 'src/evaluation-fixture.ts'), entry([sample('chat-followup')]));
    }
    const stdio = await evaluate('stdio-evaluation');
    assert.ok(stdio.runs.every(run => run.result?.status === 'completed'));
    assert.ok(stdio.runs.every(run => run.steps.some(step => step.result.events?.some(event => event.kind === 'mcp-message' && JSON.stringify(event.output).includes('"transport":"stdio"')))));
    const originalQuery = project.files['src/sales-query.ts'];
    const waitingQuery = originalQuery.replace('export function querySales(input: unknown, query: Query): QueryFact {', 'export function querySales(input: unknown, query: Query): QueryFact { const start = Date.now(); while(Date.now()-start<3000) {}');
    assert.notEqual(waitingQuery, originalQuery);
    for (const name of ['project', 'base']) {
      await writeFile(join(directory, name, 'src/sales-query.ts'), waitingQuery);
      await writeFile(join(directory, name, 'src/evaluation-fixture.ts'), entry([sample('task-delivery')]));
    }
    const pending = fetch(url + '/api/evaluate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'cancel-active-mcp' }) }).then(async response => { assert.equal(response.status, 200); return response.text(); });
    let owned: ReturnType<typeof descendants> = [];
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) { owned = descendants(child.pid!); if (owned.some(process => process.command.includes('mcp-query-worker.mjs'))) break; await new Promise(done => setTimeout(done, 25)); }
    assert.ok(owned.some(process => process.command.includes('mcp-query-worker.mjs')), 'stop only after the owned MCP query process starts');
    const stopped = await fetch(url + '/api/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: 'cancel-active-mcp' }) });
    assert.equal(stopped.status, 200);
    const messages = (await pending).trim().split('\n').map(line => JSON.parse(line));
    const cancelled = messages.at(-1).report as ProjectEvaluation;
    assert.equal(cancelled.status, 'stopped');
    assert.equal(cancelled.runs[0].state, 'cancelled');
    assert.equal(cancelled.runs[0].effects.activeTaskLocks, 0);
    assert.deepEqual(cancelled.runs[0].effects.files, []);
    assert.equal(cancelled.runs[1].state, 'skipped');
    for (const process of owned) assert.throws(() => globalThis.process.kill(process.pid, 0), /ESRCH/, 'owned child must be gone: ' + process.command);
    for (const name of ['project', 'base']) {
      await writeFile(join(directory, name, 'src/sales-query.ts'), originalQuery);
      await writeFile(join(directory, name, 'src/evaluation-fixture.ts'), entry([sample('chat-followup')]));
    }
    const recovered = await evaluate('after-active-stop');
    assert.ok(recovered.runs.every(run => run.result?.status === 'completed'));
    for (const [file, raw] of originals) assert.equal(await readFile(join(directory, file), 'utf8'), raw, file);
    assert.equal(stderr, '');
  } finally {
    if (child.exitCode === null && child.signalCode === null) { child.kill('SIGTERM'); await new Promise(done => child.once('exit', done)); }
    await rm(directory, { recursive: true, force: true });
  }
});
