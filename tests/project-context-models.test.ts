import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { contextSummaryProject } from '../src/lib/project-course/context-budget-projects';
import { contextProject } from '../src/lib/project-course/context-project';
import { createModelHandler } from '../src/lib/models/client';
import { handleModelRequest } from '../src/lib/models/server';
import { providers } from '../src/lib/models/config';
import { projectModelBudget, projectModelTarget } from '../src/lib/models/project';
import type { ModelRequest } from '../src/lib/execution/types';

for (const project of [contextProject, contextSummaryProject]) for (const provider of ['openai', 'deepseek'] as const) test(`${project.version} ${provider} SDK continuation retains supported history without persisting credentials`, async () => {
  const config = { provider, apiKey: 'synthetic-context-only-key', model: providers[provider].defaultModel };
  const requests: ModelRequest[] = [];
  const transport: typeof fetch = async (url, init) => {
    assert.equal(String(url), providers[provider].baseURL + '/responses');
    assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer ' + config.apiKey);
    const request = JSON.parse(String(init?.body)); requests.push(request);
    const items = request.input as Record<string, unknown>[];
    const latest = items.findLastIndex(item => item.role === 'user');
    const current = items.slice(latest + 1);
    const receipt = current.find(item => item.type === 'function_call_output');
    let text: string, output: unknown[];
    if (receipt) {
      const result = JSON.parse(String(receipt.output));
      text = JSON.stringify({ answer: 'fresh query facts', facts: [result.fact], errors: [] });
      output = [{ type: 'message', role: 'assistant', phase: 'final_answer', content: [{ type: 'output_text', text }] }];
    } else {
      const previous = items.slice(0, latest).findLast(item => item.type === 'function_call_output');
      const summary = items.flatMap(item => { try { const value = JSON.parse(String(item.content)); return value.kind === 'context_summary' ? [value] : []; } catch { return []; } })[0];
      const anchor = previous ? JSON.parse(String(previous.output)).fact.filters.month : summary?.anchor?.month;
      const month = anchor ? anchor === '2026-10' ? '2026-09' : '2026-08' : '2026-10';
      text = 'read the selected month';
      output = [
        { type: 'reasoning', id: 'context_reasoning', summary: [], encrypted_content: 'opaque-supported-context', ...(provider === 'deepseek' ? { content: [{ type: 'reasoning_text', text: 'Use the current scope.' }] } : {}) },
        { type: 'message', role: 'assistant', phase: 'commentary', content: [{ type: 'output_text', text }] },
        { type: 'function_call', call_id: 'context_call', name: 'query_sales', arguments: JSON.stringify({ month, region: '华东' }) },
      ];
    }
    const response = { status: 'completed', output, usage: { output_tokens: 20 }, debug: config.apiKey };
    return new Response(`data: ${JSON.stringify({ type: 'response.output_text.delta', delta: text })}\n\ndata: ${JSON.stringify({ type: 'response.completed', response })}\n\n`, { headers: { 'content-type': 'text/event-stream' } });
  };
  const handler = () => createModelHandler(config, projectModelTarget, projectModelBudget, (_url, init) => handleModelRequest(new Request('http://localhost/api/model', { method: 'POST', headers: { 'content-type': 'application/json' }, body: String(init?.body) }), transport));
  const first = await executeSandbox({ project, input: '选择一个月份查询', conversation: { id: 'sdk', revision: 0, state: null }, mode: 'real', budget: projectModelBudget }, { model: handler() });
  assert.equal(first.status, 'completed', first.error); assert.ok(first.conversation);
  const second = await executeSandbox({ project, input: '继续前一个月', conversation: { ...first.conversation, revision: 1 }, mode: 'real', budget: projectModelBudget }, { model: handler() });
  assert.equal(second.status, 'completed', second.error);
  assert.deepEqual((second.value as { facts: { rowIds: string[] }[] }).facts[0].rowIds, ['s1', 's2']);
  const sent = requests[2].input as Record<string, unknown>[];
  assert.equal(sent.filter(item => item.role === 'user' && item.content === '继续前一个月').length, 1);
  const reasoning = sent.find(item => item.type === 'reasoning')!;
  if (provider === 'openai') { assert.equal(reasoning.encrypted_content, 'opaque-supported-context'); assert.ok(sent.some(item => item.phase === 'final_answer')); }
  else { assert.equal(reasoning.encrypted_content, undefined); assert.ok(Array.isArray(reasoning.content)); }
  assert.equal(sent.filter(item => item.type === 'function_call').length, 1);
  assert.equal(sent.filter(item => item.type === 'function_call_output').length, 1);
  assert.equal(JSON.stringify(first).includes(config.apiKey), false);
  assert.equal(JSON.stringify(second).includes(config.apiKey), false);
  if (project === contextSummaryProject) {
    const compressed = structuredClone(project);
    compressed.files['src/context-policy.ts'] = compressed.files['src/context-policy.ts'].replace('maxHistoryTurns: 2', 'maxHistoryTurns: 0');
    const third = await executeSandbox({ project: compressed, input: '继续前一个月', conversation: { ...second.conversation!, revision: 2 }, mode: 'real', budget: projectModelBudget }, { model: handler() });
    assert.equal(third.status, 'completed', third.error);
    const sentSummary = requests[4].input as Record<string, unknown>[];
    assert.equal(sentSummary.filter(item => item.type === 'function_call_output').length, 0);
    assert.ok(sentSummary.some(item => item.role === 'assistant' && String(item.content).includes('context_summary')));
    assert.equal((third.value as { facts: { filters: { month: string } }[] }).facts[0].filters.month, '2026-08');
    assert.equal(JSON.stringify(third).includes(config.apiKey), false);
  }
});
