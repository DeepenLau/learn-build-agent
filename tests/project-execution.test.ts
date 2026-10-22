import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

const project = {
  id: 'business-assistant', version: 'minimal-v1', entry: 'src/main.ts',
  files: {
    'src/main.ts': `import { greeting } from './greeting';
export function run(input: string) { return greeting(input); }`,
    'src/greeting.ts': `export const greeting = (name: string) => '你好，' + name;`,
  },
};

test('a project runs its current imported TypeScript module without a course global', async () => {
  const first = await executeSandbox({ project, data: '学习者' });
  assert.equal(first.status, 'completed', first.error);
  assert.equal(first.value, '你好，学习者');
  const edited = { ...project, files: { ...project.files, 'src/greeting.ts': `export const greeting = (name: string) => '欢迎，' + name + ':' + typeof course;` } };
  const second = await executeSandbox({ project: edited, data: '开发者' });
  assert.equal(second.status, 'completed', second.error);
  assert.equal(second.value, '欢迎，开发者:undefined');
});

function withEntry(code: string) { return { ...project, files: { ...project.files, 'src/main.ts': code } }; }

test('project imports are confined to its own files and the preset dependency', async () => {
  for (const path of ['../../secret', 'node:fs', 'https://example.com/module.ts', '/host.ts', './absent']) {
    const result = await executeSandbox({ project: withEntry(`import value from ${JSON.stringify(path)}; export function run() { return value; }`) });
    assert.equal(result.status, 'failed', path);
  }
  const allowed = await executeSandbox({ project: withEntry(`import { z } from 'zod'; export function run() { return z.string().parse('ok'); }`) });
  assert.equal(allowed.status, 'completed', allowed.error);
  assert.equal(allowed.value, 'ok');
});

test('projects keep host capabilities inaccessible and preserve cancellation and resource limits', async () => {
  const isolated = await executeSandbox({ project: withEntry(`export function run() { return [typeof process, typeof fetch, typeof document, typeof localStorage, typeof postMessage]; }`) });
  assert.deepEqual(isolated.value, Array(5).fill('undefined'));
  const abort = new AbortController(); abort.abort();
  assert.equal((await executeSandbox({ project }, { signal: abort.signal })).status, 'stopped');
  assert.equal((await executeSandbox({ project: withEntry('export function run() { while (true) {} }'), budget: { timeMs: 50 } })).status, 'limited');
  assert.equal((await executeSandbox({ project: withEntry(`export function run() { console.log('x'.repeat(200)); }`), budget: { outputChars: 100 } })).status, 'limited');
  assert.equal((await executeSandbox({ code: 'return 42' })).value, 42);
});

test('project errors and actual adapter events locate the imported TypeScript source', async () => {
  const broken = { ...project, files: { ...project.files, 'src/greeting.ts': 'export function greeting() {\n  const broken = ;\n}' } };
  const syntax = await executeSandbox({ project: broken });
  assert.equal(syntax.status, 'failed');
  assert.deepEqual(syntax.source, { file: 'src/greeting.ts', line: 2, column: 18 });

  const throwing = { ...project, files: { ...project.files, 'src/greeting.ts': 'export function greeting(name: string) {\n\n  const value: string = name;\n  throw new Error(value);\n}' } };
  const runtime = await executeSandbox({ project: throwing, data: 'broken' });
  assert.equal(runtime.status, 'failed');
  assert.deepEqual(runtime.source, { file: 'src/greeting.ts', line: 4, column: 18 });

  const logging = { ...project, files: { ...project.files, 'src/greeting.ts': 'export function greeting(name: string) {\n  console.log(name);\n  return name;\n}' } };
  const event = await executeSandbox({ project: logging, data: 'source evidence' });
  assert.equal(event.status, 'completed');
  assert.deepEqual(event.events?.find(item => item.kind === 'log')?.source, { file: 'src/greeting.ts', line: 2, column: 14 });
});

test('a running project captures files and input before asynchronous startup', async () => {
  const editable = structuredClone(project);
  const input = { label: 'original input' };
  editable.files['src/main.ts'] = `import { greeting } from './greeting'; export function run(input: {label: string}) { return greeting(input.label); }`;
  const running = executeSandbox({ project: editable, data: input });
  editable.files['src/greeting.ts'] = `export const greeting = () => 'later edit';`;
  input.label = 'later input';
  const result = await running;
  assert.equal(result.status, 'completed', result.error);
  assert.equal(result.value, '你好，original input');
  assert.equal((await executeSandbox({ project: editable, data: input })).value, 'later edit');
});

test('a blocked import points to its original module specifier without running guest code', async () => {
  for (const imported of ['../../outside', 'node:fs', './missing']) {
    const result = await executeSandbox({ project: withEntry(`// import boundary\nimport { value } from '${imported}';\nconsole.log('must not run');\nexport function run() { return value; }`) });
    assert.equal(result.status, 'failed');
    assert.deepEqual(result.source, { file: 'src/main.ts', line: 2, column: 23 });
    assert.deepEqual(result.logs, []);
  }
});

const workProject = (code: string) => ({ ...project, files: {
  'src/main.ts': `import { work } from './work'; export async function run(_input: unknown, adapters: any) { return work(adapters); }`,
  'src/work.ts': code,
} });

test('project cancellation retains received output and ignores a late model response', async () => {
  const controller = new AbortController();
  let release!: () => void;
  let started!: () => void;
  const called = new Promise<void>(resolve => { started = resolve; });
  let calls = 0;
  const running = executeSandbox({ project: workProject(`export async function work(adapters: any) {\n  await adapters.model({input: 'first'});\n  return adapters.model({input: 'must not dispatch'});\n}`), mode: 'real' }, {
    signal: controller.signal,
    model: (_request, context) => new Promise(resolve => {
      calls++; context.onDelta('retained fragment'); started();
      release = () => resolve({ output_text: 'late answer', output: [] });
    }),
  });
  await called; controller.abort();
  const stopped = await running;
  release();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.outputText, 'retained fragment');
  assert.equal(stopped.value, undefined);
  assert.equal(calls, 1);
  assert.deepEqual(stopped.events?.find(event => event.kind === 'model-request')?.source, { file: 'src/work.ts', line: 2, column: 23 });
  assert.equal(stopped.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), false);
  assert.equal((await executeSandbox({ project, data: 'restart' })).value, '你好，restart');
});

test('project time, output and memory limits retain earlier evidence and a fresh run recovers', async () => {
  for (const [code, budget] of [
    [`console.log('before limit'); while (true) {}`, { timeMs: 100 }],
    [`console.log('before limit'); console.log('x'.repeat(200));`, { outputChars: 100 }],
    [`console.log('before limit'); const values = []; while (true) values.push(new Array(10000).fill('allocated'));`, { memoryBytes: 8 * 1024 * 1024, timeMs: 1500 }],
  ] as const) {
    const result = await executeSandbox({ project: workProject(`export function work() { ${code} }`), budget });
    assert.equal(result.status, 'limited', result.error);
    assert.deepEqual(result.logs, ['before limit']);
    assert.equal(result.events?.some(event => event.kind === 'final'), false);
    assert.equal((await executeSandbox({ project, data: 'next' })).value, '你好，next');
  }
});

test('project entry waits for imported module initialization before calling run', async () => {
  const initialized = workProject(`const value = await Promise.resolve('initialized');\nexport async function work() { const module = await import('./main'); return value + ':' + typeof module.run; }`);
  const complete = await executeSandbox({ project: initialized });
  assert.equal(complete.status, 'completed', complete.error);
  assert.equal(complete.value, 'initialized:function');
});

test('an imported module initialization error keeps its own source location', async () => {
  const result = await executeSandbox({ project: workProject('const name: string = "initialization";\nthrow new Error(name);\nexport function work() { return name; }') });
  assert.equal(result.status, 'failed');
  assert.deepEqual(result.source, { file: 'src/work.ts', line: 2, column: 16 });
});
