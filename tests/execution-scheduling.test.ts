import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { projectModelBudget } from '../src/lib/models/project';
import { circuitCheckData } from '../src/lib/project-course/circuit-checks';
import { getProjectLesson } from '../src/lib/project-course/lessons';

test('host timer delays do not turn consecutive queries into a cooled circuit probe', async t => {
  const nativeTimeout = setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback: () => void, ms?: number, ...args: unknown[]) =>
    nativeTimeout(callback, ms === 0 ? 100 : ms, ...args));
  const query = { month: '2026-10', region: '华东', channel: 'online' };
  const result = await executeSandbox({
    project: getProjectLesson('circuit-budget-challenge')!.reference,
    input: '熔断实验 ' + JSON.stringify({ steps: [
      { query }, { query: { ...query, month: '2026-09' } }, { query: { ...query, region: '华南' } },
    ] }),
    data: { primary: circuitCheckData, backup: null },
    scenario: 'mcp-circuit-down', budget: projectModelBudget,
  });
  assert.equal(result.status, 'completed');
  const calls = result.events?.filter(event => event.kind === 'mcp-message' &&
    JSON.stringify(event.output).includes('"method":"tools/call"') &&
    JSON.stringify(event.output).includes('"direction":"sent"'));
  assert.equal(calls?.length, 2, 'the third query must still be inside the real cooldown');
});

test('a guest promise without host work still respects its deadline and cancellation', async () => {
  const code = 'return new Promise(() => {});';
  assert.equal((await executeSandbox({ code, budget: { timeMs: 100 } })).status, 'limited');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 80);
  try {
    assert.equal((await executeSandbox({ code, budget: { timeMs: 1000 } }, { signal: controller.signal })).status, 'stopped');
  } finally { clearTimeout(timer); }
});
