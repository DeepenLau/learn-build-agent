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

import { instructionProject } from '../src/lib/project-course/stage-one';
import { streamingStarter } from '../src/lib/project-course/streaming';
import { ProjectDraftStore } from '../src/lib/project-course/drafts';

test('a modified previous project reaches streaming by adding the helper and wiring existing files without replacing its work', async () => {
  let saved: string | null = null;
  const store = new ProjectDraftStore(() => ({ getItem: () => saved, setItem: (_key, value) => { saved = value; } }));
  await store.load({ lessonId: 'model-instructions', stage: 'S1', kind: 'reference', project: instructionProject });
  const prompt = `export const instructions = '保留我上一课的指令，只列出来源。';`;
  const main = `import type { Adapters } from './contracts';
import { instructions } from './prompt';
export async function run(input: string, adapters: Adapters) {
  const cleaned = input.trim();
  if (!cleaned) throw new Error('我的空输入检查');
  const reply = await adapters.model({ input: cleaned, instructions, max_output_tokens: 512 });
  return { answer: reply.output_text };
}`;
  const contracts = instructionProject.files['src/contracts.ts'] + `\nexport type MyLabel = 'mine';\n`;
  store.edit('src/prompt.ts', prompt); store.edit('src/main.ts', main); store.edit('src/contracts.ts', contracts);
  await store.load({ lessonId: 'stream-text', stage: 'S1', kind: 'starter', project: streamingStarter });
  assert.equal(await store.addProvidedFiles(streamingStarter), true);
  const before = await executeSandbox({ project: store.getSnapshot().record!.current.project, data: '  我自己的问题  ' }, { simulatedModel: simulateProjectModel });
  assert.equal(before.status, 'completed');
  assert.equal(before.events?.some(event => event.kind === 'text-delta'), false);
  store.edit('src/main.ts', main.replace("import { instructions } from './prompt';", "import { instructions } from './prompt';\nimport { streamAnswer } from './model';").replace('await adapters.model({', 'await streamAnswer({').replace('max_output_tokens: 512 });', 'max_output_tokens: 512 }, adapters);'));
  store.edit('src/contracts.ts', contracts.replace('max_output_tokens: number;', 'max_output_tokens: number;\n  stream?: boolean;').replace('export interface ModelResponse { output_text: string }', 'export interface ModelResponse { output_text: string; output: unknown[]; usage?: { output_tokens: number } }').replace('model(request: ModelRequest): Promise<ModelResponse>;', 'model(request: ModelRequest): Promise<ModelResponse>;\n  stream(request: ModelRequest): AsyncIterator<string, ModelResponse>;'));
  store.edit('src/model.ts', streamingProject.files['src/model.ts']);
  assert.equal(await store.flush(), true);
  const project = store.getSnapshot().record!.current.project;
  const after = await executeSandbox({ project, data: '  我自己的问题  ', budget: { timeMs: 5000 } }, { simulatedModel: simulateProjectModel });
  assert.equal(after.status, 'completed', after.error);
  assert.ok(after.events!.filter(event => event.kind === 'text-delta').length > 1);
  assert.deepEqual(after.value, { answer: '模拟回答：我自己的问题\n收到的指令：保留我上一课的指令，只列出来源。' });
  const empty = await executeSandbox({ project, data: '  ' }, { simulatedModel: simulateProjectModel });
  assert.equal(empty.error, '我的空输入检查');
  assert.equal(project.files['src/prompt.ts'], prompt);
  assert.ok(project.files['src/contracts.ts'].includes("export type MyLabel = 'mine'"));
  assert.equal(store.getSnapshot().record!.current.base.project.version, instructionProject.version);
});
