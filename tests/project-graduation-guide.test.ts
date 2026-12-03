import assert from 'node:assert/strict';
import test from 'node:test';
import { graduationLessons } from '../src/lib/project-course/graduation-lessons';
import { collectLessonCodeAnchors, isConversationalLesson, referenceCode, resolveCodeAnchor } from '../src/lib/project-course/guide';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { graduationProject } from '../src/lib/project-course/graduation-projects';
import { graduationFact } from '../src/lib/project-course/graduation-source';
import { graduationPersonalAfter, graduationPersonalBefore } from '../scripts/fixtures/project-graduation-personal';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';

test('all six graduation lessons use real cumulative references and public behavior checks', { timeout: 120000 }, async () => {
  assert.equal(graduationLessons.length, 6);
  for (const lesson of graduationLessons) {
    if (isConversationalLesson(lesson)) for (const anchor of collectLessonCodeAnchors(lesson.conversation)) assert.equal(resolveCodeAnchor(lesson, anchor).ok, true);
    else for (const block of lesson.blocks) if (block.kind === 'code') assert.ok(referenceCode(lesson, block).trim());
    const report = await runProjectChecks(lesson, { project: lesson.reference, revision: 1 });
    assert.equal(report.status, 'passed', lesson.id + ': ' + JSON.stringify(report.rows.filter(row => !row.passed)));
  }
});

test('graduation checks reject a printed success without actual query evidence', async () => {
  const lesson = graduationLessons.find(lesson => lesson.check === 'graduation-data')!;
  const project = { ...graduationProject, files: { ...graduationProject.files, [graduationProject.entry]: `export function run(){console.log('passed:true query_sales success');return ${JSON.stringify({ answer: 'passed', facts: [graduationFact], errors: [] })};}` } };
  const report = await runProjectChecks(lesson, { project, revision: 2 });
  assert.equal(report.status, 'failed'); assert.ok(report.rows.some(row => row.id === 'new-records' && !row.passed));
});

test('personal graduation edits only data and sample wiring while retaining its actual guard and query core', async () => {
  for (const file of Object.keys(graduationPersonalBefore.files).filter(file => !['src/sales-data.ts', 'src/evaluation-samples.ts'].includes(file))) assert.equal(graduationPersonalAfter.files[file], graduationPersonalBefore.files[file], file);
  const result = await executeSandbox({ project: graduationPersonalAfter, input: '2026-10华东线上销售额', budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error); assert.deepEqual((result.value as { facts: unknown[] }).facts, [graduationFact]);
  const guard = await executeSandbox({ project: graduationPersonalAfter, input: '私密问题', budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(guard.status, 'failed'); assert.match(guard.error ?? '', /personal_input_guard/);
  assert.ok(!guard.events?.some(event => event.kind === 'model-request' || event.kind === 'mcp-message'));
});
