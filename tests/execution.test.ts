import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';

test('executes edited TypeScript against supplied lesson data and returns actual output', async () => {
  const result = await executeSandbox({ code: 'const total: number = course.data.reduce((n, row) => n + row.amount, 0); console.log(total); return { total };', data: [{ amount: 10 }, { amount: 25 }] });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, { total: 35 });
  assert.deepEqual(result.logs, ['35']);
});

test('guest has no page, storage, network, host process, or worker bridge capabilities', async () => {
  const result = await executeSandbox({ code: `return [typeof document, typeof window, typeof localStorage, typeof indexedDB, typeof fetch, typeof XMLHttpRequest, typeof WebSocket, typeof importScripts, typeof postMessage, typeof process, Function('return typeof fetch')()];` });
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.value, Array(11).fill('undefined'));
});

test('errors, infinite loops and excess output remain bounded and a later execution works', async () => {
  assert.equal((await executeSandbox({ code: 'throw new Error("bad input")' })).status, 'failed');
  assert.equal((await executeSandbox({ code: 'while (true) {}', budget: { timeMs: 30 } })).status, 'limited');
  const spam = await executeSandbox({ code: 'for(let i=0;i<1000;i++) console.log("x".repeat(100));', budget: { outputChars: 150 } });
  assert.equal(spam.status, 'limited');
  assert.ok(spam.logs.join('').length <= 150);
  assert.equal((await executeSandbox({ code: 'return 42' })).value, 42);
});

test('exception messages are bounded like normal output', async () => {
  const result = await executeSandbox({ code: 'throw new Error("x".repeat(9000))', budget: { outputChars: 150 } });
  assert.equal(result.status, 'limited');
  assert.ok(result.error!.length <= 150);
});
