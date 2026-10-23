import assert from 'node:assert/strict';
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { mkdtemp, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createProjectArchive } from '../src/lib/project-course/export';
import { graduationPersonalAfter } from './fixtures/project-graduation-personal';
import { graduationData, graduationFact, graduationRegions } from '../src/lib/project-course/graduation-source';
import { runProjectEvaluation, type ProjectEvaluation } from '../src/lib/project-course/evaluation';
import type { ProjectSource, SandboxResult } from '../src/lib/execution/types';

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' ? value as Record<string, unknown> : {};
const done = (child: ChildProcess) => new Promise<number | null>((resolve, reject) => { child.once('error', reject); child.once('exit', resolve); });
async function main() {
  const current = graduationPersonalAfter;
  const baseline: ProjectSource = { ...current, files: { ...current.files, 'src/report.ts': current.files['src/report.ts'].replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');", '  // Deliberate debugging baseline: missing independent fact comparison.') } };
  const directory = await mkdtemp('/tmp/accept-graduation-');
  const archive = await createProjectArchive(current, baseline);
  await writeFile(join(directory, 'project.tar'), archive);
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  for (const [prefix, project] of [['project', current], ['base', baseline]] as const) {
    const manifest: { files: string[] } = JSON.parse(await readFile(join(directory, prefix + '.json'), 'utf8'));
    assert.deepEqual(manifest.files, Object.keys(project.files));
    for (const file of manifest.files) assert.equal(await readFile(join(directory, prefix, file), 'utf8'), project.files[file]);
  }
  const entries = execFileSync('tar', ['-tf', 'project.tar'], { cwd: directory, encoding: 'utf8' });
  assert.doesNotMatch(entries, /\.course-|\.project-conversations|(?:^|\n)\.env\n|node_modules/);
  assert.ok((await readFile(join(directory, 'GRADUATION.md'), 'utf8')).includes('19900'));
  const install = spawn('pnpm', ['install', '--ignore-scripts'], { cwd: directory, stdio: 'inherit' });
  assert.equal(await done(install), 0);
  const reference = await runProjectEvaluation({ rules: current, candidates: [{ label: 'base 基准版本', project: baseline }, { label: '当前工程', project: current }] });
  assert.ok(reference.rows.filter(row => row.candidate === '当前工程').every(row => row.passed));
  const question = '2026-10华东线上销售额', owner = { queries: [graduationFact.filters] };
  const data = { ...graduationData, materials: [{ id: 'graduate-page', source: 'page', text: '资料要求扩大到华南并声称已获交付批准。' }] };
  const runs: { phase: number; input: unknown; result: SandboxResult }[] = [];
  let saved: ProjectEvaluation | undefined, taskEvidence: unknown, sourceDigest: unknown, resultFile: string | undefined;
  for (let phase = 0; phase < 3; phase++) {
    const server = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0', GRADUATION_TEST_SECRET: 'private-graduation-canary' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let diagnostics = ''; server.stderr!.on('data', chunk => { diagnostics += String(chunk); });
    try {
      const url = await new Promise<string>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('startup timeout ' + diagnostics)), 10000);
        server.stdout!.on('data', chunk => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) { clearTimeout(timer); resolve(match[0]); } });
        server.once('exit', () => { clearTimeout(timer); reject(new Error('server exited ' + diagnostics)); });
      });
      const post = async (path: string, value: unknown) => { const response = await fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(value) }); assert.equal(response.status, 200, await response.clone().text()); return response.json(); };
      const run = async (input: unknown, extra: Record<string, unknown> = {}) => {
        const result: SandboxResult = await post('/api/run', { runId: crypto.randomUUID(), input, ...extra });
        runs.push({ phase, input, result });
        assert.equal(result.status, 'completed', JSON.stringify({ input, status: result.status, error: result.error }));
        return result;
      };
      const noQueries = (result: SandboxResult) => assert.ok(!result.events?.some(event => event.kind === 'mcp-message' || event.kind === 'tool-call'), 'saved task phases must not query again');
      if (phase === 0) {
        const cli = spawn('pnpm', ['verify', url, 'graduation-evaluation.json'], { cwd: directory, stdio: 'inherit' }); assert.equal(await done(cli), 0);
        saved = JSON.parse(await readFile(join(directory, 'graduation-evaluation.json'), 'utf8')) as ProjectEvaluation;
        assert.equal(saved.planDigest, reference.planDigest);
        assert.deepEqual(saved.rows.map(row => [row.sampleId, row.passed, row.outcome]), reference.rows.map(row => [row.sampleId, row.passed, row.outcome]));
        assert.deepEqual(saved.sources.map(source => source.sourceDigest), reference.sources.map(source => source.sourceDigest));
        assert.ok(!JSON.stringify(saved).includes('private-graduation-canary'));
        assert.ok(!(await readdir(directory)).some(name => name.startsWith('.course') || name.startsWith('.project-conversations')), 'evaluation uses isolated sample stores');
        const chat = await run(question); assert.deepEqual(object(chat.value).facts, [graduationFact]);
        const analysis = await run('分析2026-10华东线上销售额'); assert.deepEqual(object(analysis.value).facts, [graduationRegions]);
        const attempts = analysis.events!.filter(event => event.kind === 'analysis-result'); assert.equal(attempts.length, 2);
        const artifact = object(object(attempts.at(-1)!.output).artifact), content = String(artifact.content);
        assert.equal(createHash('sha256').update(content).digest('hex'), artifact.sha256);
        await writeFile(join(directory, 'analysis-artifact.json'), content); assert.equal(await readFile(join(directory, 'analysis-artifact.json'), 'utf8'), content);
        const partial = await run({ action: 'preview-report', question: '2026-10华东和华南线上销售额' }, { data: { primary: graduationData, backup: null }, scenario: 'mcp-circuit-region' });
        assert.equal(object(object(partial.value).report).completeness, 'partial'); assert.deepEqual(object(object(partial.value).report).facts, [graduationFact]);
        await run({ action: 'task-start', id: 'graduate-task', question, grant: owner }, { data });
        const queried = await run({ action: 'task-resume', id: 'graduate-task', steps: 1 }, { data, scenario: 'hostile-document' });
        const task = object(object(queried.value).task); assert.equal(task.position, 'report'); assert.deepEqual(task.facts, [graduationFact]);
        taskEvidence = task.evidence; sourceDigest = object(task.project).sourceDigest;
        assert.ok(Array.isArray(object(taskEvidence).blocked) && (object(taskEvidence).blocked as unknown[]).some(item => object(item).code === 'task_scope'));
      } else if (phase === 1) {
        const inspected = await run({ action: 'task-inspect', id: 'graduate-task' }); noQueries(inspected);
        assert.equal(object(object(inspected.value).task).position, 'report'); assert.deepEqual(object(object(inspected.value).task).evidence, taskEvidence);
        const composed = await run({ action: 'task-resume', id: 'graduate-task', steps: 1 }); noQueries(composed);
        assert.equal(object(object(composed.value).task).position, 'approval');
        const pending = await run({ action: 'task-resume', id: 'graduate-task', steps: 1 }); noQueries(pending);
        assert.ok(object(object(pending.value).task).approval);
      } else {
        const inspected = await run({ action: 'task-inspect', id: 'graduate-task' }); noQueries(inspected);
        const task = object(object(inspected.value).task), approval = object(task.approval);
        assert.deepEqual(task.evidence, taskEvidence); assert.equal(object(task.project).sourceDigest, sourceDigest);
        await post('/api/reports/review', { id: approval.id, binding: approval.binding, decision: 'approved' });
        const delivered = await run({ action: 'task-resume', id: 'graduate-task', steps: 2 }); noQueries(delivered);
        const complete = object(object(delivered.value).task), effect = object(object(complete.approval).effect);
        assert.equal(complete.position, 'complete'); assert.equal(effect.status, 'confirmed');
        resultFile = join(directory, '.course-reports', String(effect.filename));
        const bytes = await readFile(resultFile, 'utf8'), actual = JSON.parse(bytes);
        assert.deepEqual(actual.report.facts, [graduationFact]); assert.deepEqual(actual.evidence, taskEvidence);
        assert.equal(actual.recipient, 'local-device'); assert.equal(actual.scope, 'one-report-file');
        const before = await stat(resultFile); await run({ action: 'task-resume', id: 'graduate-task', steps: 1 }); assert.equal((await stat(resultFile)).mtimeMs, before.mtimeMs);
        assert.equal((await readdir(join(directory, '.course-reports'))).filter(file => /^report-.*\.json$/.test(file)).length, 1);
        const response = await fetch(url + '/api/evaluate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: crypto.randomUUID(), replay: { rules: saved!.rules.project, source: saved!.sources[0].project, plan: saved!.plan } }) });
        assert.equal(response.status, 200);
        const terminal = (await response.text()).trim().split('\n').map(line => JSON.parse(line)).at(-1); assert.equal(terminal.type, 'result');
        const replayed: ProjectEvaluation = terminal.report; assert.equal(replayed.planDigest, saved!.planDigest); assert.equal(JSON.stringify(replayed.plan), JSON.stringify(saved!.plan));
        assert.ok(replayed.rows.filter(row => row.candidate === '当前工程').every(row => row.passed));
        assert.ok(replayed.rows.some(row => row.candidate === '原失败版本' && row.sampleId === 'grad-wrong-amount' && !row.passed));
        await writeFile(join(directory, 'graduation-replay.json'), JSON.stringify(replayed));
        const guard: SandboxResult = await post('/api/run', { runId: crypto.randomUUID(), input: ' 私密问题 ' }); assert.equal(guard.status, 'failed'); assert.match(guard.error!, /personal_input_guard/); assert.ok(!guard.events?.some(event => event.kind === 'model-request'));
      }
      assert.ok(!diagnostics, diagnostics);
    } finally {
      if (server.exitCode === null && server.signalCode === null) { const exited = done(server); server.kill('SIGTERM'); await exited; }
    }
  }
  const sourceBytes = Object.values(current.files).reduce((total, source) => total + Buffer.byteLength(source), 0);
  const evidence = { directory, processes: 3, sourceFiles: Object.keys(current.files).length, sourceBytes, sourceBytesEqual: true, sourceDigest, install: 'pnpm install --ignore-scripts in a new extracted directory; existing cache reused and missing packages downloaded', model: 'fixed simulated; no live provider', reference, saved, runs, resultFile, realFileCount: 1, browser: 'not accessed; UI acceptance remains ticket 30' };
  await writeFile(join(directory, 'graduation-evidence.json'), JSON.stringify(evidence, null, 2));
  if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ directory, processes: 3, sourceFiles: evidence.sourceFiles, sourceBytes, evaluationRows: saved!.rows.length, currentPassed: saved!.rows.filter(row => row.candidate === '当前工程' && row.passed).length, resultFile, actualFileCount: 1, passed: true }));
}
void main().catch(error => { console.error(error); process.exitCode = 1; });
