import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ModelRequest } from '../src/lib/execution/types';
import { contextMcpProject } from './context-mcp-fixture';

test('one learner loop combines full conversation history with actual discovered MCP tools and fresh facts', async () => {
  const first = await executeSandbox({ project: contextMcpProject, input: '2026-10 华东线下销售额', conversation: { id: 'mcp-session', revision: 0, state: null }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const second = await executeSandbox({ project: contextMcpProject, input: '那上个月呢？', conversation: { ...first.conversation, revision: 1 }, budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(second.status, 'completed', second.error); assert.ok(second.conversation);
  const value = second.value as { facts: { amountCents: number; filters: unknown; rowIds: string[] }[] };
  assert.deepEqual(value.facts[0].filters, { month: '2026-09', region: '华东', channel: 'offline' });
  assert.deepEqual(value.facts[0].rowIds, ['s2']); assert.equal(value.facts[0].amountCents, 50000);
  const request = second.events!.find(event => event.kind === 'model-request')!.input as ModelRequest;
  assert.match(JSON.stringify(request.tools), /当前会话发现的查询描述/);
  const history = request.input as { role?: string; content?: string; type?: string }[];
  assert.deepEqual(history.filter(item => item.role === 'user').map(item => item.content), ['2026-10 华东线下销售额', '那上个月呢？']);
  assert.ok(history.some(item => item.type === 'function_call')); assert.ok(history.some(item => item.type === 'function_call_output'));
  assert.ok(second.events!.some(event => event.kind === 'mcp-state' && (event.input as { method?: string })?.method === 'tools/call'));
  assert.ok(second.events!.some(event => event.kind === 'mcp-state' && (event.input as { method?: string })?.method === 'close'));
});
