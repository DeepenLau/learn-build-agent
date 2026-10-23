import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { projectModelBudget } from '../src/lib/models/project';

test('primitive VM strings retain NUL and Unicode in returns, logs and rejections', async () => {
  const value = '\0汉字🙂\ud800suffix';
  const source = `export function run() { const value = ${JSON.stringify(value)}; console.log(value); JSON.stringify = () => 'changed'; return value; }`;
  const result = await executeSandbox({ project: { id: 'string-boundary', version: '1', entry: 'main.ts', files: { 'main.ts': source } }, input: '', budget: projectModelBudget });
  assert.equal(result.status, 'completed', result.error);
  assert.equal(result.value, value);
  assert.deepEqual(result.logs, [value]);
  assert.equal(result.events?.find(event => event.kind === 'final')?.output, value);
  const nested = await executeSandbox({ code: `return { value: ${JSON.stringify(value)} };` });
  assert.deepEqual(nested.value, { value });
  const rejected = await executeSandbox({ code: `throw ${JSON.stringify(value)};` });
  assert.equal(rejected.status, 'failed');
  assert.equal(rejected.error, JSON.stringify(value));
});

test('NUL strings still consume the existing log and serialized-output budgets', async () => {
  const logs = await executeSandbox({ code: String.raw`for (let i = 0; i < 200; i++) console.log('\0'.repeat(75)); return {ok:true};`, budget: projectModelBudget });
  assert.equal(logs.status, 'completed', logs.error);
  assert.equal(logs.logs.length, 200);
  assert.equal(logs.logs.join(''), '\0'.repeat(15000));
  for (const code of [String.raw`console.log('\0'.repeat(16001));`, String.raw`return '\0'.repeat(3000);`]) {
    const limited = await executeSandbox({ code, budget: projectModelBudget });
    assert.equal(limited.status, 'limited');
    assert.match(limited.error!, /输出/);
    assert.equal(limited.value, undefined);
  }
  const memory = await executeSandbox({ code: String.raw`return '\0'.repeat(2500000);`, budget: { ...projectModelBudget, memoryBytes: 1024 * 1024 } });
  assert.equal(memory.status, 'limited');
  const next = await executeSandbox({ code: String.raw`return 'next\0run';` });
  assert.equal(next.status, 'completed');
  assert.equal(next.value, 'next\0run');
});
