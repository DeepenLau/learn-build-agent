// Run with: pnpm exec tsx <this-file> <repo-root> [report.json]
// Actual cumulative personal project: independent processes and files, no browser or live provider.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, readdir, realpath } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
const root = resolve(process.argv[2] ?? process.cwd());
const load = createRequire(join(root, 'package.json'));
const { continuedCircuitProject } = load(join(root, 'tests/fixtures/circuit-continuation.ts'));
const { createProjectArchive } = load(join(root, 'src/lib/project-course/export.ts'));
const { reportIdentity } = load(join(root, 'src/lib/project-course/report-store.ts'));
const outputPath = process.argv[3] ?? join(tmpdir(), 'project-course-27-circuit-export-accept.json');
const project = continuedCircuitProject();
const hash = (value) => createHash('sha256').update(value).digest('hex');
const primary = { dataset: 'export-circuit-v1', rows: [{ id: 'export-east', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 7300, quantity: 2 }, { id: 'export-south', month: '2026-10', region: '华南', channel: 'online', product: 'B', amountCents: 4200, quantity: 1 }, { id: 'excluded-offline', month: '2026-10', region: '华东', channel: 'offline', product: 'C', amountCents: 9900, quantity: 1 }] };
const partialData = { primary, backup: null };
const count = (result, kind) => result.events?.filter((e) => e.kind === kind).length ?? 0;
const mcpCalls = (result) => result.events?.filter((e) => e.kind === 'mcp-message' && e.output?.direction === 'sent' && e.output?.message?.method === 'tools/call').length ?? 0;
const quiet = (result) => { assert.equal(count(result, 'model-request'), 0); assert.equal(count(result, 'mcp-message'), 0); assert.equal(count(result, 'tool-call'), 0); };
const evidence = { scope: 'Actual archive from the personal continuation fixture; public standalone APIs, real MCP HTTP and stdio child services, real server process restarts. No browser, no real provider. Same selected ordinary TypeScript sources and standard execution limits.', started: new Date().toISOString(), commit: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), runs: [], processes: [], checks: [] };
let directory = '', server;
async function start() {
    const logPath = join(directory, 'server-' + (evidence.processes.length + 1) + '.log');
    const child = spawn(process.execPath, ['server.mjs'], { cwd: directory, env: { NODE_ENV: 'test', PORT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += String(chunk); });
    child.stderr.on('data', chunk => { stderr += String(chunk); });
    const url = await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(new Error('server startup timeout: ' + stderr)), 10000); const ready = (chunk) => { const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/); if (match) {
        clearTimeout(timer);
        child.stdout.removeListener('data', ready);
        resolve(match[0]);
    } }; child.stdout.on('data', ready); child.once('error', reject); child.once('exit', code => { clearTimeout(timer); reject(new Error('startup exit ' + code + ': ' + stderr)); }); });
    const record = { pid: child.pid, url, logPath, started: new Date().toISOString() };
    evidence.processes.push(record);
    let stopping;
    return { url, child, stop: () => stopping ??= (async () => { if (child.exitCode === null && child.signalCode === null) {
            const done = new Promise(resolve => child.once('exit', () => resolve()));
            child.kill('SIGTERM');
            const force = setTimeout(() => { record.forced = true; child.kill('SIGKILL'); }, 4000);
            await done;
            clearTimeout(force);
        } record.exitCode = child.exitCode; record.signal = child.signalCode; record.closed = new Date().toISOString(); await writeFile(logPath, stdout + '\nSTDERR\n' + stderr); })() };
}
async function restart() { await server.stop(); server = await start(); }
async function api(path, body) { const response = await fetch(server.url + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); const text = await response.text(); assert.equal(response.status, 200, path + ': ' + text); return JSON.parse(text); }
async function run(label, input, scenario = 'normal', data, expect = 'completed', conversationId) {
    const request = { runId: randomUUID(), input, scenario, mode: 'simulated', ...(data === undefined ? {} : { data }),...(conversationId?{conversationId}:{}) };
    const result = await api('/api/run', request);
    const path = join(directory, label + '.json');
    await writeFile(path, JSON.stringify({ request, result }, null, 2));
    evidence.runs.push({ label, path, status: result.status, error: result.error, modelRequests: count(result, 'model-request'), mcpMessages: count(result, 'mcp-message'), mcpCalls: mcpCalls(result), toolCalls: count(result, 'tool-call'), pid: server.child.pid });
    assert.equal(result.status, expect, label + ': ' + result.error);
    return result;
}
async function records() { const text = await readFile(join(directory, '.course-tasks', 'records.json'), 'utf8'); return { text, json: JSON.parse(text) }; }
async function physical(id, result) { const saved = await records(); const entry = saved.json.projects[project.id][id]; assert.deepEqual(entry.state, result.value.task); assert.equal(entry.revision, result.value.revision); return saved; }
async function main() {
    directory = await realpath(await mkdtemp(join(tmpdir(), 'project-course-27-circuit-export-')));
    evidence.directory = directory;
    const archive = await createProjectArchive(project);
    await writeFile(join(directory, 'project.tar'), archive);
    execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
    const install=spawn('pnpm',['install','--offline','--ignore-scripts'],{cwd:directory,stdio:'inherit'});assert.equal(await new Promise(resolve=>install.once('exit',resolve)),0);evidence.offlineInstall=true;
    evidence.archive = { path: join(directory, 'project.tar'), bytes: archive.length, sha256: hash(archive) };
    evidence.project = await reportIdentity(project);
    evidence.files = Object.keys(project.files).length;
    const manifest = JSON.parse(await readFile(join(directory, 'project.json'), 'utf8'));
    assert.deepEqual(manifest.files, Object.keys(project.files));
    for (const [file, source] of Object.entries(project.files)) {
        assert.equal(await readFile(join(directory, 'project', file), 'utf8'), source, file);
        assert.equal(await readFile(join(directory, 'base', file), 'utf8'), source, 'base/' + file);
    }
    const archiveNames = execFileSync('tar', ['-tf', 'project.tar'], { cwd: directory, encoding: 'utf8' });
    assert.ok(!archiveNames.includes('.course-tasks') && !archiveNames.includes('.course-reports') && !archiveNames.includes('.course-preferences'));
    evidence.checks.push('Every selected project and base source is byte-identical; archive contains no private task/report/preference records.');
    const transportPath = join(directory, 'project/src/mcp-transport.ts'), httpSource = await readFile(transportPath, 'utf8');
    assert.match(httpSource, /= 'http'/);
    evidence.initialTransport = 'http';
    server = await start();
    const guarded = await run('guard', { action: 'task-start', id: 'guard', question: ' 私密输入 ' }, 'normal', undefined, 'failed');
    assert.match(guarded.error, /personal_input_guard/);
    quiet(guarded);
    assert.deepEqual(await api('/api/tasks'), []);
    const context=await api('/api/conversations'),conversationId=context.record.selected;
    const chat=await run('ordinary-chat','2026-10华东线上销售额','normal',undefined,'completed',conversationId);
    assert.equal(chat.value.facts[0].amountCents,125000);assert.equal(mcpCalls(chat),1);
    const followup=await run('ordinary-followup','那上个月呢','normal',undefined,'completed',conversationId);
    assert.equal(followup.value.facts[0].amountCents,100000);assert.equal(followup.value.facts[0].filters.month,'2026-09');assert.deepEqual(followup.value.facts[0].rowIds,['s1']);
    const style={kind:'preference',key:'report_length',keywords:['报告'],explicit:true,reusable:true,ttlMs:600000};
    await run('remember-brief',{...style,action:'remember',id:'circuit-brief',value:'brief'},'normal',undefined,'completed',conversationId);
    const brief=await run('brief-preview',{action:'preview-report',question:'2026-10华东线上销售额'},'normal',undefined,'completed',conversationId);
    await run('correct-detailed',{...style,action:'correct-memory',id:'circuit-detailed',value:'detailed',oldIds:['circuit-brief']},'normal',undefined,'completed',conversationId);
    const second=await api('/api/conversations',{action:'create'});
    const detailed=await run('detailed-preview',{action:'preview-report',question:'2026-10华东线上销售额'},'normal',undefined,'completed',second.record.selected);
    assert.notEqual(brief.value.report.body,detailed.value.report.body);assert.equal(detailed.value.report.body,JSON.parse(detailed.events.filter(event=>event.kind==='model-response').at(-1).output.output_text).body);
    evidence.checks.push('The actual cached MCP chat keeps the prior month in a paired conversation; a corrected report-only preference changes actual model-generated report text in a new session.');
    const started = await run('partial-start', { action: 'task-start', id: 'partial', question: ' 2026-10华东和华南线上销售额 ' }, 'mcp-circuit-region', partialData);
    quiet(started);
    assert.equal(started.value.task.question, '2026-10华东和华南线上销售额');
    const queried = await run('partial-query', { action: 'task-resume', id: 'partial', steps: 1 }, 'mcp-circuit-region', partialData);
    assert.equal(queried.value.task.position, 'partial-report');
    assert.equal(mcpCalls(queried), 2);
    assert.ok(queried.events.some((e) => e.kind === 'mcp-message' && e.output.transport === 'http'));
    assert.equal(queried.value.task.facts.length, 1);
    assert.equal(queried.value.task.facts[0].amountCents, 7300);
    assert.deepEqual(queried.value.task.facts[0].rowIds, ['export-east']);
    assert.equal(queried.value.task.facts[0].dataset, 'export-circuit-v1');
    assert.equal(queried.value.task.missing[0].code, 'fallback_unavailable');
    assert.equal(queried.value.task.missing[0].filters.region, '华南');
    assert.ok(queried.events.filter((e) => e.kind === 'model-request').every((e) => e.input.instructions.includes('保持我的简短表达')));
    const first = await physical('partial', queried);
    await writeFile(join(directory, 'partial-query-records.json'), first.text);
    await restart();
    const inspected = await run('partial-inspect-after-restart', { action: 'task-inspect', id: 'partial' });
    quiet(inspected);
    assert.deepEqual(inspected.value.task, queried.value.task);
    assert.equal((await records()).text, first.text);
    const changed = { primary: { ...primary, rows: primary.rows.map(row => ({ ...row, amountCents: 9000 })) }, backup: null };
    const composed = await run('partial-compose-after-restart', { action: 'task-resume', id: 'partial', steps: 1 }, 'normal', changed);
    assert.equal(count(composed, 'mcp-message'), 0);
    assert.equal(count(composed, 'tool-call'), 0);
    assert.equal(count(composed, 'model-request'), 1);
    assert.equal(composed.value.task.position, 'partial');
    assert.equal(composed.value.task.retry.status, 'handoff');
    assert.equal(composed.value.task.approval, null);
    assert.equal(composed.value.task.report.completeness, 'partial');
    assert.equal(composed.value.task.report.facts[0].amountCents, 7300);
    assert.deepEqual(composed.value.task.report.facts[0].rowIds, ['export-east']);
    assert.equal(composed.value.task.report.missing[0].code, 'fallback_unavailable');
    assert.equal(composed.value.task.report.missing[0].filters.region, '华南');
    assert.ok(composed.events.find((e) => e.kind === 'model-request').input.instructions.includes('我的报告先写范围'));
    const partialSaved = await physical('partial', composed);
    await writeFile(join(directory, 'partial-composed-records.json'), partialSaved.text);
    await restart();
    const repeatedPartial = await run('partial-repeat-after-second-restart', { action: 'task-resume', id: 'partial', steps: 2 }, 'normal', changed);
    quiet(repeatedPartial);
    assert.deepEqual(repeatedPartial.events.map((e) => e.kind), ['final']);
    assert.deepEqual(repeatedPartial.value.task, composed.value.task);
    assert.deepEqual(repeatedPartial.value.task.retry.used, composed.value.task.retry.used);
    assert.equal((await records()).text, partialSaved.text);
    const denied = await run('partial-approval-denied', { action: 'task-request', id: 'partial', requestId: 'not-full', ttlMs: 300000 }, 'normal', undefined, 'failed');
    quiet(denied);
    assert.match(denied.error, /partial_handoff/);
    assert.deepEqual(await api('/api/reports'), []);
    await run('complete-start', { action: 'task-start', id: 'complete', question: '2026-10华东线上销售额' }, 'normal', partialData);
    const completeQuery = await run('complete-query', { action: 'task-resume', id: 'complete', steps: 1 }, 'normal', partialData);
    assert.equal(completeQuery.value.task.position, 'report');
    assert.equal(completeQuery.value.task.facts[0].amountCents, 7300);
    assert.equal(mcpCalls(completeQuery), 1);
    const completeReport = await run('complete-report', { action: 'task-resume', id: 'complete', steps: 1 }, 'normal', changed);
    assert.equal(completeReport.value.task.position, 'approval');
    assert.equal(completeReport.value.task.report.completeness, 'complete');
    assert.deepEqual(completeReport.value.task.report.missing, []);
    assert.equal(completeReport.value.task.report.facts[0].amountCents, 7300);
    assert.equal(count(completeReport, 'mcp-message'), 0);
    const pending = await run('complete-pending', { action: 'task-resume', id: 'complete', steps: 1 });
    quiet(pending);
    assert.equal(pending.value.task.approval.status, 'pending');
    const beforeApproval = await api('/api/reports');
    assert.equal(beforeApproval.length, 1);
    const record = beforeApproval[0];
    assert.equal(record.effect, undefined);
    const grant = await api('/api/reports/review', { id: record.state.subject.reportId, binding: record.binding, decision: 'approved' });
    await writeFile(join(directory, 'approved-record.json'), JSON.stringify(grant, null, 2));
    const delivered = await run('complete-delivery', { action: 'task-resume', id: 'complete', steps: 2 });
    quiet(delivered);
    assert.equal(delivered.value.task.position, 'complete');
    assert.equal(delivered.value.task.approval.effect.status, 'confirmed');
    const receipt = delivered.value.task.approval.effect;
    const file = join(directory, '.course-reports', receipt.filename), actual = await readFile(file, 'utf8');
    assert.equal(actual, record.state.subject.artifact);
    assert.equal(JSON.parse(actual).report.completeness, 'complete');
    assert.equal(JSON.parse(actual).report.facts[0].amountCents, 7300);
    await physical('complete', delivered);
    evidence.deliveredFile = { path: file, bytes: Buffer.byteLength(actual), sha256: hash(actual), receipt };
    await restart();
    const completedAgain = await run('complete-repeat-after-restart', { action: 'task-resume', id: 'complete', steps: 2 }, 'normal', changed);
    quiet(completedAgain);
    assert.deepEqual(completedAgain.value.task.approval.effect, receipt);
    assert.deepEqual(completedAgain.value.task.retry.used, delivered.value.task.retry.used);
    assert.equal(await readFile(file, 'utf8'), actual);
    assert.equal((await readdir(join(directory, '.course-reports'))).filter(name => /^report-.*\.json$/.test(name)).length, 1);
    await physical('complete', completedAgain);
    const east={month:'2026-10',region:'华东',channel:'online'},before={...east,month:'2026-09'},south={...east,region:'华南'},offline={...east,channel:'offline'},healthy={...south,month:'2026-09'};
    const probe=await run('actual-http-cooldown-probe','熔断实验 '+JSON.stringify({steps:[{query:east},{query:before},{waitMs:650},{parallel:[south,offline]}]}),'mcp-circuit-recover',{primary,backup:null});
    assert.equal(probe.value.circuit.phase,'closed');assert.equal(probe.value.circuit.probes,1);assert.equal(probe.value.circuit.remoteAttempts,3);assert.equal(mcpCalls(probe),3);assert.equal(probe.value.circuit.observations.filter(o=>o.route==='probe').length,1);assert.ok(probe.value.circuit.observations.some(o=>o.code==='circuit_probe_busy'));
    assert.ok(probe.events.some(e=>e.kind==='mcp-message'&&e.output.transport==='http'));assert.equal(count(probe,'tool-reuse'),0);
    const healthyRead=await run('actual-http-healthy-after-probe','熔断实验 '+JSON.stringify({steps:[{query:east},{query:before},{waitMs:650},{query:south},{query:healthy}]}),'mcp-circuit-recover',{primary,backup:null});
    assert.equal(healthyRead.value.circuit.phase,'closed');assert.equal(healthyRead.value.circuit.probes,1);assert.equal(mcpCalls(healthyRead),4);assert.equal(count(healthyRead,'tool-reuse'),0);
    // Configure the documented transport for one independent lab run, then restore exact bytes.
    await writeFile(transportPath, httpSource.replace("= 'http'", "= 'stdio'"));
    try {
        const stdio = await run('actual-stdio-outage', '熔断实验 ' + JSON.stringify({ steps: [{ query: east }, { query: before }, { query: south }] }), 'mcp-circuit-down', { primary, backup: primary });
        assert.equal(stdio.value.circuit.phase, 'open');
        assert.equal(stdio.value.circuit.remoteAttempts, 2);
        assert.equal(mcpCalls(stdio), 2);
        assert.ok(stdio.events.some((e) => e.kind === 'mcp-message' && e.output.transport === 'stdio'));
    }
    finally {
        await writeFile(transportPath, httpSource);
    }
    const afterRestore = await run('source-restored-inspect', { action: 'task-inspect', id: 'complete' });
    quiet(afterRestore);
    assert.equal(afterRestore.value.task.project.sourceDigest, evidence.project.sourceDigest);
    await physical('complete', afterRestore);
    for (const [file, source] of Object.entries(project.files))
        assert.equal(await readFile(join(directory, 'project', file), 'utf8'), source, file);
    evidence.checks.push('Partial query checkpoint survives a real process restart; report uses saved 7300-cent fact despite changed request data and never reconnects MCP.', 'Second restart returns identical partial handoff and allowance, with byte-identical TaskJSON.', 'Same exact package completes the normal report and trusted review flow; actual file equals approved artifact.', 'Another restart reuses the confirmed receipt and leaves exactly one report file.', 'Actual HTTP uses distinct keys: concurrent half-open experiment has one probe and three MCP calls; independent subsequent healthy read experiment has four calls. Separate stdio lab opens after two failures. Exact transport source restored.');
    evidence.finalTaskRecords = join(directory, '.course-tasks', 'records.json');
    evidence.finalTaskSha256 = hash(await readFile(evidence.finalTaskRecords));
    assert.equal(new Set(evidence.processes.map((p) => p.pid)).size, 4);
    evidence.passed = true;
}
void main().catch(error => { evidence.passed = false; evidence.failure = { message: String(error), stack: error?.stack }; console.error(error); process.exitCode = 1; }).finally(async () => { if (server)
    await server.stop(); evidence.finished = new Date().toISOString(); await writeFile(outputPath, JSON.stringify(evidence, null, 2)); console.log(JSON.stringify({ passed: evidence.passed, directory, archive: evidence.archive, processIds: evidence.processes.map((p) => p.pid), failure: evidence.failure?.message })); });
