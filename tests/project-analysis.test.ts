import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { executeSandbox } from '../src/lib/execution/sandbox';

const project = { id: 'business-assistant', version: 'analysis-probe-v1', entry: 'main.ts', files: { 'main.ts': `export async function run(input: string, adapters: any) {
  adapters.registerTool('analyze', async (_args: unknown, context: any) => context.analyze({ code: input, data: adapters.data, name: 'sales-analysis.json' }));
  return adapters.tool('analyze', {}, 'original-analysis-call');
}` } };
const data = { dataset: 'analysis-test', filters: { month: '2026-10', region: '华东', channel: 'online' }, rows: [
  { id: 'one', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 29, quantity: 1 },
  { id: 'two', month: '2026-10', region: '华东', channel: 'online', product: 'B', amountCents: 40, quantity: 2 },
] };

test('a registered tool really executes TypeScript analysis and receives a readable artifact under the original call id', async () => {
  const code = `export function analyze(data: { rows: { id: string; amountCents: number }[] }) {
  return { amountCents: data.rows.reduce((sum, row) => sum + row.amountCents, 0), rowIds: data.rows.map(row => row.id) };
}`;
  const result = await executeSandbox({ project, input: code, data, budget: { timeMs: 5000, outputChars: 32000 } });
  assert.equal(result.status, 'completed', result.error);
  const analysis = result.value as { status: string; artifact: { name: string; mediaType: string; content: string; sha256: string }; snapshot: { code: string; sourceDigest: string } };
  assert.equal(analysis.status, 'completed');
  assert.equal(analysis.artifact.name, 'sales-analysis.json'); assert.equal(analysis.artifact.mediaType, 'application/json');
  assert.deepEqual(JSON.parse(analysis.artifact.content), { amountCents: 69, rowIds: ['one', 'two'] });
  assert.equal(analysis.artifact.sha256, createHash('sha256').update(analysis.artifact.content).digest('hex'));
  assert.equal(analysis.snapshot.code, code); assert.match(analysis.snapshot.sourceDigest, /^[a-f0-9]{64}$/);
  assert.equal(result.events?.find(event => event.kind === 'analysis-start')?.callId, 'original-analysis-call');
  assert.equal(result.events?.find(event => event.kind === 'analysis-result')?.callId, 'original-analysis-call');
  assert.equal(result.events?.find(event => event.kind === 'tool-result')?.callId, 'original-analysis-call');
});

test('analysis receives a frozen task snapshot and no parent capabilities, including through the guest Function constructor', async () => {
  let privilegedCalls = 0;
  const forbidden = async () => { privilegedCalls++; throw new Error('unexpected parent capability'); };
  const code = `export function analyze(data: any, second: unknown) {
  let mutationBlocked = false;
  try { data.rows[0].amountCents = 999; } catch { mutationBlocked = true; }
  const root = Function('return this')();
  return { mutationBlocked, amountCents: data.rows[0].amountCents, second: typeof second,
    capabilities: ['__projectAdapters','__courseDispatch','course','process','require','fetch','WebSocket','__projectZod'].map(name => [name, typeof root[name]]) };
}`;
  const result = await executeSandbox({ project, input: code, data, budget: { timeMs: 5000, outputChars: 32000 } }, { preference: forbidden, report: forbidden, model: forbidden, mcp: forbidden });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(privilegedCalls, 0);
  const value = JSON.parse((result.value as { artifact: { content: string } }).artifact.content);
  assert.equal(value.mutationBlocked, true); assert.equal(value.amountCents, 29); assert.equal(value.second, 'undefined');
  assert.ok(value.capabilities.every((entry: string[]) => entry[1] === 'undefined'));
  assert.equal(data.rows[0].amountCents, 29);
});

test('compile and runtime failures retain the exact immutable analysis source instead of using the parent file location', async () => {
  for (const [code, kind, line] of [
    ['export function analyze(data: unknown) {\n  return (;\n}', 'compile', 2],
    ['export function analyze(data: unknown) {\n  throw new Error("broken analysis");\n}', 'runtime', 2],
  ] as const) {
    const request = { project, input: String(code), data, budget: { timeMs: 5000, outputChars: 32000 } };
    const running = executeSandbox(request); request.input = 'export function analyze() { return "newer code"; }';
    const result = await running;
    assert.equal(result.status, 'completed', result.error);
    const analysis = result.value as { status: string; snapshot: { code: string }; failure: { kind: string; source: { file: string; line: number; column: number } }; artifact?: unknown };
    assert.equal(analysis.status, 'failed'); assert.equal(analysis.failure.kind, kind); assert.equal(analysis.snapshot.code, code);
    assert.equal(analysis.failure.source.file, 'analysis.ts'); assert.equal(analysis.failure.source.line, line); assert.ok(analysis.failure.source.column > 0); assert.equal(analysis.artifact, undefined);
    assert.equal(result.events?.find(event => event.kind === 'analysis-result')?.source?.file, 'main.ts');
  }
});

test('CPU, promise jobs, memory and output are bounded by the parent run and a later run is clean', async () => {
  const cases = [
    'export function analyze() { while (true) {} }',
    'export async function analyze() { while (true) await Promise.resolve(); }',
    "export function analyze() { const values = []; for (;;) values.push(new Array(100000).fill('allocation')); }",
    "export function analyze() { console.error('x'.repeat(10000)); return {}; }",
    "export function analyze() { return { rows: new Array(10000).fill('large-output') }; }",
  ];
  for (const code of cases) {
    const result = await executeSandbox({ project, input: code, data, budget: { timeMs: 300, outputChars: 32000, memoryBytes: 16 * 1024 * 1024 } });
    assert.equal(result.status, 'limited', result.error);
    assert.ok(result.elapsedMs < 1800, 'child cannot receive a fresh long deadline');
    assert.ok(!result.events?.some(event => event.kind === 'analysis-result' && (event.output as { artifact?: unknown })?.artifact));
    assert.ok(!result.events?.some(event => event.kind === 'final'));
    const next = await executeSandbox({ project, input: 'export function analyze(data: any) { return { count: data.rows.length }; }', data, budget: { timeMs: 5000, outputChars: 32000 } });
    assert.equal(next.status, 'completed', next.error);
    assert.deepEqual(JSON.parse((next.value as { artifact: { content: string } }).artifact.content), { count: 2 });
  }
});

test('stopping an active analysis releases it without a late artifact or a poisoned next run', async () => {
  const controller = new AbortController();
  const events: string[] = [];
  const result = await executeSandbox({ project, input: 'export async function analyze() { await new Promise(() => {}); return { late: true }; }', data, budget: { timeMs: 5000, outputChars: 32000 } }, { signal: controller.signal, onEvent: event => { events.push(event.kind); if (event.kind === 'analysis-start') setTimeout(() => controller.abort(), 20); } });
  assert.equal(result.status, 'stopped');
  const count = events.length; await new Promise(resolve => setTimeout(resolve, 30)); assert.equal(events.length, count);
  assert.ok(!result.events?.some(event => event.kind === 'analysis-result' && (event.output as { artifact?: unknown })?.artifact));
  const next = await executeSandbox({ project, input: 'export function analyze() { return { next: true }; }', data, budget: { timeMs: 5000, outputChars: 32000 } });
  assert.equal(next.status, 'completed', next.error);
});

test('analysis scope expires with its tool call and MCP query isolation never receives it', async () => {
  const escaped = { ...project, files: { 'main.ts': `export async function run(input, adapters) {
    let retained;
    adapters.registerTool('capture', (_args, context) => { retained = context; return {}; });
    await adapters.tool('capture', {}, 'ended-call');
    return retained.analyze({ code: input, data: adapters.data, name: 'escaped.json' });
  }` } };
  const result = await executeSandbox({ project: escaped, input: 'export function analyze() { return {}; }', data, budget: { timeMs: 5000, outputChars: 32000 } });
  assert.equal(result.status, 'failed'); assert.match(result.error!, /analysis_scope/); assert.ok(!result.events?.some(event => event.kind === 'analysis-start'));
  const mcp = { ...project, files: { ...project.files, 'src/mcp-service.ts': `const adapters = (globalThis as any).__projectAdapters;
    adapters.registerTool('probe', (_args, context) => ({ analyze: typeof context.analyze }));
    export function createMcpTools() { return [{ name: 'probe', description: 'probe', inputSchema: {type:'object'}, execute: () => adapters.tool('probe', {}, 'mcp-call') }]; }` } };
  const isolated = await executeSandbox({ project: mcp, input: { kind: 'call', name: 'probe', arguments: {} }, budget: { timeMs: 5000 } }, { mcp: null, mcpQuery: true });
  assert.equal(isolated.status, 'completed', isolated.error); assert.deepEqual(isolated.value, { ok: true, value: { analyze: 'undefined' } });
});

import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('real file, network and synthetic credential attempts cannot cross the analysis boundary', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'analysis-canary-'));
  const path = join(directory, 'outside.ts'), canary = 'private-analysis-canary-' + crypto.randomUUID();
  await writeFile(path, canary);
  let networkCalls = 0;
  const server = createServer((_request, response) => { networkCalls++; response.end('must not be reached'); });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address(); assert.ok(address && typeof address !== 'string');
  const previous = process.env.COURSE_ANALYSIS_TEST_SECRET, secret = 'synthetic-analysis-secret-' + crypto.randomUUID();
  process.env.COURSE_ANALYSIS_TEST_SECRET = secret;
  try {
    const attempts = [
      `import { readFileSync } from 'node:fs'; export function analyze() { return readFileSync(${JSON.stringify(path)}, 'utf8'); }`,
      "import value from '../outside.ts'; export function analyze() { return value; }",
      `export function analyze() { return Function('return require')()('node:fs').readFileSync(${JSON.stringify(path)}, 'utf8'); }`,
      `export async function analyze() { return await fetch('http://127.0.0.1:${address.port}/probe'); }`,
      `export function analyze() { return new WebSocket('ws://127.0.0.1:${address.port}/probe'); }`,
      "export function analyze() { return Function('return this')().process.env.COURSE_ANALYSIS_TEST_SECRET; }",
    ];
    for (const code of attempts) {
      const result = await executeSandbox({ project, input: code, data, budget: { timeMs: 5000, outputChars: 32000 } });
      assert.equal(result.status, 'completed', result.error);
      const analysis = result.value as { status: string; artifact?: unknown; failure: { kind: string } };
      assert.equal(analysis.status, 'failed'); assert.equal(analysis.artifact, undefined);
      assert.ok(['compile','runtime'].includes(analysis.failure.kind));
      assert.ok(!JSON.stringify(result).includes(canary)); assert.ok(!JSON.stringify(result).includes(secret));
    }
    const escapedName = { ...project, files: { 'main.ts': project.files['main.ts'].replace("'sales-analysis.json'", "'../outside.json'") } };
    const rejected = await executeSandbox({ project: escapedName, input: 'export function analyze() { return {}; }', data, budget: { timeMs: 5000, outputChars: 32000 } });
    assert.equal(rejected.status, 'failed'); assert.match(rejected.error!, /analysis_input/); assert.ok(!rejected.events?.some(event => event.kind === 'analysis-start'));
    assert.equal(networkCalls, 0); assert.equal(await readFile(path, 'utf8'), canary);
  } finally {
    if (previous === undefined) delete process.env.COURSE_ANALYSIS_TEST_SECRET; else process.env.COURSE_ANALYSIS_TEST_SECRET = previous;
    await new Promise<void>(resolve => server.close(() => resolve())); await rm(directory, { recursive: true, force: true });
  }
});

test('analysis attempts share the parent ledger and catching a limit cannot publish a fallback final result', async () => {
  const repeated={...project,files:{'main.ts':`export async function run(input, adapters) {
    adapters.registerTool('analyze', async (_, context) => {
      for (let attempt=0;attempt<3;attempt++) { try { await context.analyze({code:input,data:adapters.data,name:'sales-analysis.json'}); } catch {} }
      return {pretend:'completed'};
    });
    try { return await adapters.tool('analyze',{},'bounded-attempts'); } catch { return {pretend:'recovered'}; }
  }`}};
  const result=await executeSandbox({project:repeated,input:'export function analyze() { return (; }',data,budget:{timeMs:5000,outputChars:32000}});
  assert.equal(result.status,'limited',result.error);
  assert.equal(result.events?.filter(e=>e.kind==='analysis-start').length,2);
  assert.equal(result.events?.filter(e=>e.kind==='analysis-result').length,2);
  assert.equal(result.events?.some(e=>e.kind==='final'),false);
  assert.equal(result.value,undefined);
});
