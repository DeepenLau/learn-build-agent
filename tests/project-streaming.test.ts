import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { streamingProject } from '../src/lib/project-course/streaming';

test('the current project receives actual deltas before its final answer', async () => {
  const seen: string[] = [];
  const result = await executeSandbox({ project: streamingProject, data: '华南销售记录', budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel, onEvent: event => { if (event.kind === 'text-delta') seen.push(String(event.output)); } });
  assert.equal(result.status, 'completed', result.error);
  assert.ok(seen.length >= 2);
  assert.deepEqual(result.value, { answer: seen.join('') });
  assert.equal(result.outputText, seen.join(''));
  assert.ok(result.events!.findIndex(event => event.kind === 'text-delta') < result.events!.findIndex(event => event.kind === 'model-response'));
});

import { streamingRecoveryProject } from '../src/lib/project-course/streaming';

test('failure before a chunk, partial disconnection, and completion retain distinct evidence', async () => {
  for (const scenario of ['stream-start-failure', 'stream-interrupted'] as const) {
    const result = await executeSandbox({ project: streamingRecoveryProject, data: '观察中断时保留的片段', scenario, budget: { timeMs: 5000 } }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'failed', result.error);
    assert.equal(result.events?.filter(event => event.kind === 'text-delta').length, scenario === 'stream-start-failure' ? 0 : 2);
    assert.match(result.error ?? '', scenario === 'stream-start-failure' ? /stream_start_failed/ : /stream_interrupted/);
    assert.equal(result.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), false);
    assert.equal(result.value, undefined);
    assert.equal(Boolean(result.outputText), scenario === 'stream-interrupted');
  }
});

test('stopping a live project stream retains received text and rejects late model writes', async () => {
  const controller = new AbortController();
  let late!: () => void;
  const running = executeSandbox({ project: streamingProject, data: 'stop', budget: { timeMs: 5000 } }, {
    signal: controller.signal,
    onEvent: event => { if (event.kind === 'text-delta') controller.abort(); },
    simulatedModel: (_request, context) => new Promise(resolve => {
      late = () => { assert.throws(() => context.onDelta('迟到片段')); resolve({ output_text: '错误完成', output: [] }); };
      context.onDelta('收到的片段');
    }),
  });
  const result = await running;
  assert.equal(result.status, 'stopped');
  assert.equal(result.outputText, '收到的片段');
  late(); await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(result.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), false);
  assert.equal(result.outputText, '收到的片段');
});

test('the stream helper returns the complete provider response instead of losing non-text items', async () => {
  const response = { output_text: '实际响应', output: [{ type: 'reasoning', encrypted_content: 'provider-metadata' }], usage: { output_tokens: 7 } };
  const project = { ...streamingProject, files: { ...streamingProject.files, 'src/main.ts': `import { streamAnswer } from './model'; export async function run(input, adapters) { return streamAnswer({input, max_output_tokens: 512}, adapters); }` } };
  const result = await executeSandbox({ project, data: '保留原始响应' }, { simulatedModel: async (_request, context) => { context.onDelta(response.output_text); return response; } });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(result.value, response);
});


test('an unknown named simulation is rejected instead of silently becoming a normal stream', async () => {
  const scenario = JSON.parse('"missing-scenario"');
  const result = await executeSandbox({ project: streamingRecoveryProject, data: 'test', scenario }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
  assert.equal(result.status, 'failed');
  assert.match(result.error ?? '', /simulation_scope/);
  assert.equal(result.events?.some(event => event.kind === 'text-delta' || event.kind === 'model-response'), false);
});
