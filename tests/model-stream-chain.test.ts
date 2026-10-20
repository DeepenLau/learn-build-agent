import assert from 'node:assert/strict';
import test from 'node:test';
import { getLesson } from '../src/lib/course/catalog';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { createModelHandler } from '../src/lib/models/client';
import { handleModelRequest } from '../src/lib/models/server';
import { providers, type Provider } from '../src/lib/models/config';

const lesson = getLesson('0.11')!;
const text = '合计 380 元。';
const response = { status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text, annotations: [] }] }], usage: { output_tokens: 8 } };

// Only the external SDK transport is replaced; response shape follows the actual wire flag.
function modelChain(provider: Provider, partial = false) {
  const requests: boolean[] = [], verified: string[] = [];
  let aborted = false;
  const model = createModelHandler({ provider, apiKey: 'synthetic-stream-regression', model: providers[provider].defaultModel }, lesson.id, lesson.exercise!.budget, async (_url, init) => {
    return handleModelRequest(new Request('http://localhost/api/model', { method: 'POST', headers: { 'content-type': 'application/json' }, body: String(init!.body), signal: init!.signal }), async (url, options) => {
      assert.equal(String(url), `${providers[provider].baseURL}/responses`);
      const body = JSON.parse(String(options!.body));
      requests.push(body.stream);
      if (!body.stream) return Response.json(response);
      const encoder = new TextEncoder();
      return new Response(new ReadableStream<Uint8Array>({
        start(controller) {
          const send = (event: unknown) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          send({ type: 'response.output_text.delta', delta: '合计 ' });
          if (partial) {
            options!.signal!.addEventListener('abort', () => { aborted = true; controller.error(new DOMException('Stopped', 'AbortError')); }, { once: true });
          } else {
            send({ type: 'response.output_text.delta', delta: '380 元。' });
            send({ type: 'response.completed', response });
            controller.close();
          }
        },
      }), { headers: { 'content-type': 'text/event-stream' } });
    });
  }, kind => verified.push(kind));
  return { model, requests, verified, get aborted() { return aborted; } };
}

for (const provider of ['openai', 'deepseek'] as const) {
  test(`${provider}: lesson 0.11 streams across guest, host, proxy and SDK without a redundant stream flag`, async () => {
    const chain = modelChain(provider);
    const result = await executeSandbox({ code: lesson.exercise!.reference, mode: 'real', budget: lesson.exercise!.budget }, { model: chain.model });
    assert.deepEqual(chain.requests, [true]);
    assert.equal(result.status, 'completed');
    assert.equal(result.value, text);
    assert.equal(result.outputText, text);
    assert.deepEqual(result.events?.filter(event => event.kind === 'text-delta').map(event => event.output), ['合计 ', '380 元。']);
    assert.deepEqual(chain.verified, ['流式文本']);
  });
}

for (const provider of ['openai', 'deepseek'] as const) {
  test(`${provider}: explicit false cannot disable course.stream semantics`, async () => {
    const chain = modelChain(provider);
    const result = await executeSandbox({ mode: 'real', code: 'let text=""; for await (const delta of course.stream({input:"合计",stream:false})) text+=delta; return text;' }, { model: chain.model });
    assert.deepEqual(chain.requests, [true]);
    assert.equal(result.status, 'completed');
    assert.equal(result.value, text);
    assert.equal(result.outputText, text);
    assert.deepEqual(chain.verified, ['流式文本']);
  });

  test(`${provider}: course.model preserves ordinary default and explicit streaming behavior`, async () => {
    for (const stream of [undefined, false, true]) {
      const chain = modelChain(provider);
      const result = await executeSandbox({ mode: 'real', code: `return (await course.model(${JSON.stringify({ input: '合计', stream })})).output_text;` }, { model: chain.model });
      assert.deepEqual(chain.requests, [stream === true]);
      assert.equal(result.status, 'completed');
      assert.equal(result.value, text);
      assert.equal(result.events?.filter(event => event.kind === 'text-delta').length, stream ? 2 : 0);
      assert.deepEqual(chain.verified, [stream ? '流式文本' : '普通响应']);
    }
  });

  test(`${provider}: stopping the full stream chain retains partial text and cancels SDK dispatch`, async () => {
    const chain = modelChain(provider, true);
    const controller = new AbortController();
    const result = await executeSandbox({ mode: 'real', code: 'for await (const delta of course.stream({input:"合计"})) console.log(delta); await course.model({input:"不应派发"});' }, {
      model: chain.model,
      signal: controller.signal,
      onEvent: event => { if (event.kind === 'text-delta') controller.abort(); },
    });
    assert.equal(result.status, 'stopped');
    assert.equal(result.outputText, '合计 ');
    assert.equal(result.events?.filter(event => event.kind === 'text-delta').length, 1);
    assert.deepEqual(chain.requests, [true]);
    assert.equal(chain.aborted, true);
    assert.deepEqual(chain.verified, []);
    assert.ok(!result.events?.some(event => event.kind === 'final'));
  });
}
