import assert from 'node:assert/strict';
import test from 'node:test';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { requestBudgetProject, parsedAnswerProject, structuredAnswerProject } from '../src/lib/project-course/structured';

const response = async () => ({ output_text: '已收到', output: [] });
test('the current project refuses empty input and exhausted budgets before model dispatch', async () => {
  for (const input of ['x'.repeat(1800), '', '  ']) {
    const result = await executeSandbox({ project: requestBudgetProject, data: input }, { simulatedModel: response });
    assert.equal(result.status, 'failed', result.error);
    assert.equal(result.events?.some(event => event.kind === 'model-request'), false);
    assert.equal(result.source?.file, 'src/budget.ts');
  }
  const exhausted = { ...requestBudgetProject, files: { ...requestBudgetProject.files,
    'src/budget.ts': requestBudgetProject.files['src/budget.ts'].replace('remainingOutputTokens: 512', 'remainingOutputTokens: 511'),
  } };
  const blocked = await executeSandbox({ project: exhausted, data: '正常问题' }, { simulatedModel: response });
  assert.equal(blocked.status, 'failed');
  assert.match(blocked.error ?? '', /budget_error/);
  assert.equal(blocked.events?.some(event => event.kind === 'model-request'), false);
  const normal = await executeSandbox({ project: requestBudgetProject, data: '正常问题' }, { simulatedModel: response });
  assert.equal(normal.status, 'completed', normal.error);
  assert.deepEqual(normal.value, { answer: '已收到' });
});


test('JSON decoding uses the actual model response and locates malformed output separately', async () => {
  const result = await executeSandbox({ project: parsedAnswerProject, data: '任意给定事实' }, {
    simulatedModel: async () => ({ output_text: '{"region":"华南","amountCents":47000,"source":"south-02"}', output: [] }),
  });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(result.value, { answer: { region: '华南', amountCents: 47000, source: 'south-02' } });
  const malformed = await executeSandbox({ project: parsedAnswerProject, data: '任意给定事实' }, {
    simulatedModel: async () => ({ output_text: '{"amountCents":', output: [] }),
  });
  assert.equal(malformed.status, 'failed');
  assert.match(malformed.error ?? '', /parse_error/);
  assert.equal(malformed.source?.file, 'src/answer.ts');
  assert.equal(malformed.events?.some(event => event.kind === 'model-response'), true);
  assert.equal(malformed.events?.some(event => event.kind === 'final'), false);
});


test('field validation accepts zero and changed records but rejects invalid JSON values', async () => {
  for (const value of [
    { region: '华南', amountCents: 47000, source: 'south-02' },
    { region: '华北', amountCents: 0, source: 'north-zero' },
  ]) {
    const result = await executeSandbox({ project: structuredAnswerProject, data: '输入与返回不同，检查返回值' }, {
      simulatedModel: async () => ({ output_text: JSON.stringify(value), output: [] }),
    });
    assert.equal(result.status, 'completed', result.error);
    assert.deepEqual(result.value, { answer: value });
  }
  for (const value of [
    { region: '华南', amountCents: -1, source: 'south-02' },
    { region: '华南', amountCents: '47000', source: 'south-02' },
    { region: '华南', amountCents: 0 },
    { region: '', amountCents: 0, source: 'south-02' },
    { region: '华南', amountCents: 1.5, source: 'south-02' },
    { region: '华南', amountCents: 9007199254740992, source: 'south-02' },
    null,
  ]) {
    const result = await executeSandbox({ project: structuredAnswerProject, data: '输入与返回不同，检查返回值' }, {
      simulatedModel: async () => ({ output_text: JSON.stringify(value), output: [] }),
    });
    assert.equal(result.status, 'failed', JSON.stringify(value));
    assert.match(result.error ?? '', /schema_error/);
    assert.doesNotMatch(result.error ?? '', /parse_error/);
    assert.equal(result.source?.file, 'src/answer.ts');
    assert.equal(result.events?.some(event => event.kind === 'final'), false);
  }
});


test('the structured scenario returns submitted JSON through the actual model boundary', async () => {
  const input = '{"region":"华北","amountCents":0,"source":"north-zero"}';
  const result = await executeSandbox({ project: structuredAnswerProject, data: input }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(result.value, { answer: { region: '华北', amountCents: 0, source: 'north-zero' } });
});

test('a full window is rejected using UTF-8 estimates while one spare unit permits dispatch', async () => {
  for (const [input, fullWindow] of [['x', 671], ['中', 673], ['😀', 674]] as const) {
    for (const spare of [0, 1]) {
      const edited = { ...requestBudgetProject, files: { ...requestBudgetProject.files,
        'src/prompt.ts': `export const instructions = '';`,
        'src/budget.ts': requestBudgetProject.files['src/budget.ts'].replace('contextWindow: 2048', `contextWindow: ${fullWindow + spare}`),
      } };
      const result = await executeSandbox({ project: edited, data: input }, { simulatedModel: response });
      assert.equal(result.status, spare ? 'completed' : 'failed', result.error);
      assert.equal(result.events?.filter(event => event.kind === 'model-request').length, spare);
    }
  }
});
