import assert from 'node:assert/strict';
import test from 'node:test';
import { projectLessons } from '../src/lib/project-course/lessons';
import { collectLessonCodeAnchors, isConversationalLesson, locateReference, referenceCode, resolveCodeAnchor } from '../src/lib/project-course/guide';
import { runGuideChecks } from '../src/lib/project-course/guide-checks';
import { executeSandbox } from '../src/lib/execution/sandbox';
import type { ProjectSource } from '../src/lib/execution/types';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';

for (const lesson of projectLessons) {
  test(`${lesson.id} has runnable preceding/reference versions and honest code references`, async () => {
    const starter = await executeSandbox({ project: lesson.starter, data: lesson.input, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
    assert.equal(starter.status, 'completed', starter.error);
    const reference = await executeSandbox({ project: lesson.reference, ...(lesson.sampleInput === undefined ? {data:lesson.input} : {input:lesson.sampleInput}), budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
    assert.equal(reference.status, 'completed', reference.error);
    assert.deepEqual(reference.value, lesson.sampleResult ?? { answer: lesson.sampleOutput });
    if (isConversationalLesson(lesson)) {
      const anchors = collectLessonCodeAnchors(lesson.conversation);
      assert.ok(anchors.length > 0);
      for (const anchor of anchors) {
        const resolved = resolveCodeAnchor(lesson, anchor);
        assert.equal(resolved.ok, true, resolved.ok ? '' : resolved.reason);
        if (resolved.ok) {
          assert.ok(resolved.code.length > 0);
          assert.equal(referenceCode(lesson, { version: resolved.target, file: resolved.file, startLine: resolved.startLine, endLine: resolved.endLine }), resolved.code);
        }
      }
    } else {
      for (const block of lesson.blocks) if (block.kind === 'code') {
        const snippet = referenceCode(lesson, block);
        assert.ok(snippet.length);
        assert.deepEqual(locateReference(lesson[block.version], block.file, snippet), { file: block.file, line: block.startLine, column: 1 });
        const alternate: ProjectSource = { ...lesson.reference, files: { ...lesson.reference.files, [block.file]: 'export const different = true;' } };
        assert.equal(locateReference(alternate, block.file, snippet), undefined);
      }
    }
  });

  test(`${lesson.id} checks actual requests, tolerates equivalent code, and rejects fixed answers`, async () => {
    const execute = (request: Parameters<typeof executeSandbox>[0], options: Parameters<typeof executeSandbox>[1] = {}) => executeSandbox(request, { ...options, simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario) });
    assert.ok((await runGuideChecks(lesson, lesson.reference, execute)).every(row => row.passed));
    const equivalent = { ...lesson.reference, files: { ...lesson.reference.files, 'src/main.ts': lesson.reference.files['src/main.ts'].replaceAll('response', 'received') } };
    assert.ok((await runGuideChecks(lesson, equivalent, execute)).every(row => row.passed));
    const fixed = { ...lesson.reference, files: { ...lesson.reference.files, 'src/main.ts': `export function run() { return { answer: '模拟回答：华南 2026-02：47000 分，来源 south-02。' }; }` } };
    assert.ok((await runGuideChecks(lesson, fixed, execute)).some(row => !row.passed));
  });
}

test('structured checks reject copied input and the injected number-rule fault, and never pass interrupted execution', async () => {
  const lesson = projectLessons.find(item => item.id === 'structured-answer-challenge')!;
  const execute = (request: Parameters<typeof executeSandbox>[0]) => executeSandbox(request, { simulatedModel: (modelRequest, context) => simulateProjectModel(modelRequest, context, request.scenario) });
  const copyingInput = { ...lesson.reference, files: { ...lesson.reference.files,
    'src/main.ts': lesson.reference.files['src/main.ts'].replace('parseAnswer(response.output_text)', 'parseAnswer(input)'),
  } };
  assert.ok((await runGuideChecks(lesson, copyingInput, execute)).some(row => !row.passed));
  assert.ok((await runGuideChecks(lesson, lesson.starter, execute)).some(row => !row.passed));
  for (const result of [
    { status: 'stopped' as const, logs: [], elapsedMs: 0 },
    { status: 'failed' as const, logs: [], elapsedMs: 0, errorKind: 'infrastructure' as const },
  ]) {
    const rows = await runGuideChecks(lesson, lesson.reference, async () => result);
    assert.ok(rows.length > 1, 'unexecuted planned checks remain visible');
    assert.ok(rows.every(row => !row.passed));
  }
});
