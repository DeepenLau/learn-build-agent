import assert from 'node:assert/strict';
import test from 'node:test';
import { deriveLessonStep, lessonSteps, summarizeRunAnswer, type LessonStepInput } from '../src/lib/project-course/workspace-helpers';

const base: LessonStepInput = {
  phase: 'unstarted',
  observedStarter: false,
  isDiagnostic: false,
  passed: false,
  viewingStarterRun: false,
  reviewAcknowledged: false,
  checksRunThisVisit: false,
};

test('a fresh lesson starts at observe and stays there while the learner reads the starter run', () => {
  assert.equal(deriveLessonStep(base), 'observe');
  assert.equal(deriveLessonStep({ ...base, observedStarter: true, viewingStarterRun: true }), 'observe');
  assert.equal(deriveLessonStep({ ...base, observedStarter: true }), 'prompt');
});

test('a finished conversation goes to review, then verify once acknowledged or checks ran', () => {
  const done = { ...base, observedStarter: true, phase: 'completed' as const };
  assert.equal(deriveLessonStep(done), 'review');
  assert.equal(deriveLessonStep({ ...done, reviewAcknowledged: true }), 'verify');
  assert.equal(deriveLessonStep({ ...done, checksRunThisVisit: true }), 'verify');
  assert.equal(deriveLessonStep({ ...done, isDiagnostic: true }), 'verify');
});

test('a passed lesson always shows verify, and diagnostic lessons have no review step', () => {
  assert.equal(deriveLessonStep({ ...base, passed: true }), 'verify');
  assert.deepEqual(lessonSteps(true).map(step => step.id), ['observe', 'prompt', 'verify']);
  assert.equal(lessonSteps(false).length, 4);
});

test('summarizeRunAnswer prefers answer, then output text, then compact JSON', () => {
  assert.equal(summarizeRunAnswer({ value: { answer: '你好' } }), '你好');
  assert.equal(summarizeRunAnswer({ outputText: '流式文本' }), '流式文本');
  assert.equal(summarizeRunAnswer({ value: { total: 1 } }), '{"total":1}');
  assert.equal(summarizeRunAnswer(null), null);
});
