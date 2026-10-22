import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectRunOutput } from '../src/components/course/project-console';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import type { ModelHandler } from '../src/lib/execution/types';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { requestBudgetProject, parsedAnswerProject, structuredAnswerProject } from '../src/lib/project-course/structured';

const reply = (text: string): ModelHandler => async (request, { onDelta }) => { if (request.stream) onDelta(text); return { output_text: text, output: [] }; };
const response = reply('已收到');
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
    simulatedModel: reply('{"region":"华南","amountCents":47000,"source":"south-02"}'),
  });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual(result.value, { answer: { region: '华南', amountCents: 47000, source: 'south-02' } });
  const malformed = await executeSandbox({ project: parsedAnswerProject, data: '任意给定事实' }, {
    simulatedModel: reply('{"amountCents":'),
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
      simulatedModel: reply(JSON.stringify(value)),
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
      simulatedModel: reply(JSON.stringify(value)),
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
  assert.equal((result.events?.find(event => event.kind === 'model-request')?.input as { stream?: boolean }).stream, true);
  assert.ok((result.events?.filter(event => event.kind === 'text-delta').length ?? 0) > 1);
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


test('the shared result UI distinguishes a completed stream with invalid JSON from a disconnected stream', async () => {
  const decoded = await executeSandbox({ project: structuredAnswerProject, data: '{"amountCents":' }, { simulatedModel: simulateProjectModel });
  assert.equal(decoded.status, 'failed');
  assert.match(decoded.error ?? '', /parse_error/);
  const html = renderToStaticMarkup(createElement(ProjectRunOutput, { result: decoded, events: decoded.events ?? [], running: false }));
  assert.match(html, /data-stream-state="complete"/);
  assert.match(html, /parse_error/);
  const partial = await executeSandbox({ project: structuredAnswerProject, data: '{"region":"华东","amountCents":32000,"source":"row-01"}', scenario: 'stream-interrupted' }, {
    simulatedModel: (request, context) => simulateProjectModel(request, context, 'stream-interrupted'),
  });
  assert.equal(partial.status, 'failed');
  const interrupted = renderToStaticMarkup(createElement(ProjectRunOutput, { result: partial, events: partial.events ?? [], running: false }));
  assert.match(interrupted, /data-stream-state="partial"/);
});
