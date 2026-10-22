import assert from 'node:assert/strict';
import test from 'node:test';
import { handleModelRequest } from '../src/lib/models/server';
import { providers, type ModelConfig } from '../src/lib/models/config';

const config: ModelConfig = { provider: 'openai', apiKey: 'synthetic-project-model-key', model: providers.openai.defaultModel };
const incoming = (body: unknown) => new Request('http://localhost/api/model', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('a project request uses the existing SDK gateway with a server-owned budget', async () => {
  let calls = 0;
  const response = await handleModelRequest(incoming({ projectId: 'business-assistant', ...config, request: { input: '项目问题', max_output_tokens: 100 } }), async (url, init) => {
    calls++; assert.equal(String(url), providers.openai.baseURL + '/responses');
    assert.equal(JSON.parse(String(init?.body)).input, '项目问题');
    return Response.json({ status: 'completed', output: [{ type: 'message', role: 'assistant', content: '项目响应' }], usage: { output_tokens: 4 } });
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).output_text, '项目响应');
  assert.equal(calls, 1);
});

for (const stream of [false, true]) test(`project SDK response retains supported usage fields (stream=${stream})`, async () => {
  const usage = { input_tokens: 11, output_tokens: 7, total_tokens: 18, input_tokens_details: { cached_tokens: 3, cache_write_tokens: 2 }, output_tokens_details: { reasoning_tokens: 4 } };
  const upstream = { status: 'completed', output: [{ type: 'message', role: 'assistant', content: 'ok' }], usage };
  const response = await handleModelRequest(incoming({ projectId: 'business-assistant', ...config, request: { input: 'usage', stream } }), async () => stream ? new Response(`data: ${JSON.stringify({ type: 'response.completed', response: upstream })}\n\n`, { headers: { 'content-type': 'text/event-stream' } }) : Response.json(upstream));
  const payload = stream ? JSON.parse((await response.text()).trim()).response : await response.json();
  assert.deepEqual(payload.usage, usage);
});

import { createModelHandler } from '../src/lib/models/client';
import { ModelError } from '../src/lib/models/config';
import { projectModelBudget, projectModelTarget } from '../src/lib/models/project';

test('rate-limit waiting information survives the SDK and host without an automatic retry', async () => {
  let calls = 0;
  const handler = createModelHandler(config, projectModelTarget, projectModelBudget, (_url, init) => handleModelRequest(incoming(JSON.parse(String(init?.body))), async () => {
    calls++;
    return Response.json({ error: { message: config.apiKey } }, { status: 429, headers: { 'retry-after-ms': '6000' } });
  }));
  await assert.rejects(handler({ input: 'rate limit' }, { signal: new AbortController().signal, onDelta: () => {} }), error => {
    assert.ok(error instanceof ModelError);
    assert.equal(error.code, 'rate_limit');
    assert.equal(error.retryAfterMs, 6000);
    assert.ok(error.remainingMs! <= projectModelBudget.timeMs);
    assert.match(error.message, /本次运行结束/);
    assert.equal(error.message.includes(config.apiKey), false);
    return true;
  });
  assert.equal(calls, 1);
});

test('supported response items preserve status, phase and refusal context for continuation', async () => {
  const output = [{ type: 'reasoning', id: 'r_1', summary: [], encrypted_content: 'opaque-context', status: 'completed' }, { type: 'message', id: 'm_1', role: 'assistant', phase: 'final_answer', status: 'completed', content: [{ type: 'refusal', refusal: '无法完成这项请求。' }] }];
  const response = await handleModelRequest(incoming({ projectId: 'business-assistant', ...config, request: { input: [{ role: 'developer', content: '遵守给定范围。' }, { role: 'user', content: '问答' }] } }), async () => Response.json({ status: 'completed', output, usage: { output_tokens: 4 } }));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).output, output);
});

import { executeSandbox } from '../src/lib/execution/sandbox';
import { runGuideChecks } from '../src/lib/project-course/guide-checks';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { modelLessons } from '../src/lib/project-course/model-lessons';

test('model failure lesson verifies the actual boundary failure and never accepts a swallowed failure', async () => {
  const lesson = modelLessons.find(lesson => lesson.id === 'model-failure-evidence')!;
  const execute = (request: Parameters<typeof executeSandbox>[0]) => executeSandbox(request, { simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario) });
  const rows = await runGuideChecks(lesson, lesson.reference, execute);
  assert.equal(rows.length, 10);
  assert.ok(rows.every(row => row.passed), JSON.stringify(rows));
  const swallowed = { ...lesson.reference, files: { ...lesson.reference.files, 'src/main.ts': `export async function run(input, adapters) { try { await adapters.model({input,stream:true}); } catch {} return {answer:'模拟成功'}; }` } };
  assert.ok((await runGuideChecks(lesson, swallowed, execute)).every(row => !row.passed));
});

for (const target of [{ projectId: '../private' }, { projectId: 'business-assistant', lessonId: 'first-model-call' }, { projectId: 'business-assistant', budget: { maxOutputTokens: 900000 } }]) test('untrusted project target or caller budget never reaches the provider', async () => {
  let calls = 0;
  const response = await handleModelRequest(incoming({ ...target, ...config, request: { input: 'invalid target' } }), async () => { calls++; return Response.json({}); });
  assert.equal(response.status, 400); assert.equal(calls, 0);
});

test('missing usage stays unknown and malformed counts fail safely', async () => {
  for (const usage of [undefined, { output_tokens: -1 }, { input_tokens: 1.5 }, { total_tokens: '7' }]) {
    const response = await handleModelRequest(incoming({ projectId: 'business-assistant', ...config, request: { input: 'usage' } }), async () => Response.json({ status: 'completed', output: [{ type: 'message', role: 'assistant', content: 'ok' }], usage }));
    const value = await response.json();
    if (usage === undefined) { assert.equal(response.status, 200); assert.equal(value.usage, undefined); }
    else { assert.equal(value.error.code, 'response_format'); }
  }
});
