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
