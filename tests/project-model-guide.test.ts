import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { firstModelProject, instructionProject } from '../src/lib/project-course/stage-one';

test('the first request project sends current input and returns the actual model output', async () => {
  const result = await executeSandbox({ project: firstModelProject, data: '华南本月销售记录' }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  const request = result.events?.find(event => event.kind === 'model-request');
  assert.deepEqual(request?.input, { input: '华南本月销售记录', max_output_tokens: 512 });
  assert.deepEqual(result.value, { answer: '模拟回答：华南本月销售记录' });
  const changed = await executeSandbox({ project: firstModelProject, data: '新问题' }, { simulatedModel: async () => ({ output_text: '不同的服务响应', output: [] }) });
  assert.deepEqual(changed.value, { answer: '不同的服务响应' });
  const empty = await executeSandbox({ project: firstModelProject, data: '  ' }, { simulatedModel: simulateProjectModel });
  assert.equal(empty.status, 'failed');
  assert.equal(empty.events?.some(event => event.kind === 'model-request'), false);
});

test('editing the instruction module changes the actual model request while retaining its input', async () => {
  const first = await executeSandbox({ project: instructionProject, data: '华南：47000 分，来源 south-02' }, { simulatedModel: simulateProjectModel });
  const changed = { ...instructionProject, files: { ...instructionProject.files, 'src/prompt.ts': `export const instructions = '只输出给定来源，不补金额。';` } };
  const second = await executeSandbox({ project: changed, data: '华南：47000 分，来源 south-02' }, { simulatedModel: simulateProjectModel });
  assert.equal(second.status, 'completed', second.error);
  const sent = second.events?.find(event => event.kind === 'model-request')?.input;
  assert.deepEqual(sent, { input: '华南：47000 分，来源 south-02', instructions: '只输出给定来源，不补金额。', max_output_tokens: 512 });
  assert.notDeepEqual(second.value, first.value);
  assert.deepEqual(second.value, { answer: '模拟回答：华南：47000 分，来源 south-02\n收到的指令：只输出给定来源，不补金额。' });
});
