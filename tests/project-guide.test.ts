import assert from 'node:assert/strict';
import test from 'node:test';
import { projectLessons } from '../src/lib/project-course/lessons';
import { locateReference, referenceCode } from '../src/lib/project-course/guide';
import { runGuideChecks } from '../src/lib/project-course/guide-checks';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';

for (const lesson of projectLessons) {
  test(`${lesson.id} has runnable preceding/reference versions and honest code references`, async () => {
    const starter = await executeSandbox({ project: lesson.starter, data: lesson.input }, { simulatedModel: simulateProjectModel });
    assert.equal(starter.status, 'completed', starter.error);
    const reference = await executeSandbox({ project: lesson.reference, data: lesson.input }, { simulatedModel: simulateProjectModel });
    assert.equal(reference.status, 'completed', reference.error);
    assert.deepEqual(reference.value, { answer: lesson.sampleOutput });
    for (const block of lesson.blocks) if (block.kind === 'code') {
      const snippet = referenceCode(lesson, block);
      assert.ok(snippet.length);
      assert.deepEqual(locateReference(lesson[block.version], block.file, snippet), { file: block.file, line: block.startLine, column: 1 });
      const alternate = { ...lesson.reference, files: { ...lesson.reference.files, [block.file]: 'export const different = true;' } };
      assert.equal(locateReference(alternate, block.file, snippet), undefined);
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
