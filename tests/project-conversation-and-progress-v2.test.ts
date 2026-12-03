import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LessonConversationStore,
  lessonConversationsKey,
  resolveMountedSnapshot,
} from '../src/lib/project-course/conversation-store';
import {
  ProjectProgressV2Store,
  deriveLessonProgressStatus,
  projectProgressV2Key,
  summarizeProjectProgress,
} from '../src/lib/project-course/progress-v2';
import { projectProgressKey } from '../src/lib/project-course/progress';
import { getProjectLesson, projectLessons } from '../src/lib/project-course/lessons';
import { isConversationalLesson } from '../src/lib/project-course/guide';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import type { RecordStorage } from '../src/lib/project-course/record-storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const records = new Map<string, string>(Object.entries(initial));
  const writes: { key: string; value: string }[] = [];
  const storage: RecordStorage & { records: Map<string, string>; writes: { key: string; value: string }[] } = {
    records,
    writes,
    getItem: (key: string) => records.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push({ key, value });
      records.set(key, value);
    },
  };
  return storage;
}

test('single-round, two-round (pitfall & fast-forward), and diagnostic conversation flows persist and restore cleanly', async () => {
  const singleLesson = getProjectLesson('first-model-request')!;
  const twoRoundLesson = getProjectLesson('validate-model-fields')!;
  const diagnosticLesson = getProjectLesson('model-failure-evidence')!;
  assert.ok(isConversationalLesson(singleLesson) && singleLesson.conversation.mode === 'single-round');
  assert.ok(isConversationalLesson(twoRoundLesson) && twoRoundLesson.conversation.mode === 'two-round');
  assert.ok(isConversationalLesson(diagnosticLesson) && diagnosticLesson.conversation.mode === 'diagnostic');

  const storage = memoryStorage();
  const store = new LessonConversationStore(() => storage);
  await store.load();

  // Single-round: 2 consecutive misses unlock fallback prompt, then valid prompt completes.
  const miss1 = await store.submitPrompt(singleLesson, '随便改一下');
  assert.equal(miss1.evaluation.outcome, 'needs-more-detail');
  assert.equal(miss1.record.failedAttempts, 1);
  assert.equal(miss1.evaluation.showFallbackPrompt, false);
  assert.equal(miss1.record.activeSnapshot, 'starter');

  const miss2 = await store.submitPrompt(singleLesson, '还是没写具体要求');
  assert.equal(miss2.evaluation.outcome, 'needs-more-detail');
  assert.equal(miss2.record.failedAttempts, 2);
  assert.equal(miss2.evaluation.showFallbackPrompt, true);
  assert.equal(miss2.evaluation.recommendedPrompt, singleLesson.conversation.referencePrompt);

  const singlePass = await store.submitPrompt(singleLesson, singleLesson.conversation.referencePrompt);
  assert.equal(singlePass.evaluation.outcome, 'advance');
  assert.equal(singlePass.record.phase, 'completed');
  assert.equal(singlePass.record.activeSnapshot, 'reference');
  assert.equal(singlePass.record.failedAttempts, 0);

  // Two-round pitfall path: partial -> intermediate -> boundary -> reference.
  const partial = await store.submitPrompt(twoRoundLesson, twoRoundLesson.conversation.round1.partialPrompt);
  assert.equal(partial.evaluation.outcome, 'advance-intermediate');
  assert.equal(partial.record.phase, 'round-1');
  assert.equal(partial.record.activeSnapshot, 'intermediate');

  // Reopening the store restores activeSnapshot='intermediate' identically.
  const reopenedMid = new LessonConversationStore(() => storage);
  await reopenedMid.load();
  const restoredMid = reopenedMid.getLessonState(twoRoundLesson);
  assert.equal(restoredMid.phase, 'round-1');
  assert.equal(restoredMid.activeSnapshot, 'intermediate');
  assert.deepEqual(
    resolveMountedSnapshot(twoRoundLesson, restoredMid),
    twoRoundLesson.conversation.intermediate,
  );

  // Finish round 2 on reopened store.
  const round2Done = await reopenedMid.submitPrompt(twoRoundLesson, twoRoundLesson.conversation.round2.referencePrompt);
  assert.equal(round2Done.evaluation.outcome, 'advance');
  assert.equal(round2Done.record.phase, 'completed');
  assert.equal(round2Done.record.activeSnapshot, 'reference');

  // Reset only twoRoundLesson, then verify fast-forward path while singleLesson stays completed.
  await reopenedMid.resetLesson(twoRoundLesson);
  assert.equal(reopenedMid.getLessonState(twoRoundLesson).phase, 'unstarted');
  assert.equal(reopenedMid.getLessonState(twoRoundLesson).activeSnapshot, 'starter');
  assert.equal(reopenedMid.getLessonState(singleLesson).phase, 'completed');

  const fastForward = await reopenedMid.submitPrompt(
    twoRoundLesson,
    twoRoundLesson.conversation.round2.fullReferencePrompt,
  );
  assert.equal(fastForward.evaluation.outcome, 'fast-forward');
  assert.equal(fastForward.record.phase, 'completed');
  assert.equal(fastForward.record.activeSnapshot, 'reference');
  assert.equal(fastForward.evaluation.fastForwardNote, twoRoundLesson.conversation.round2.fastForwardNote);

  // Diagnostic 2-round lesson progresses round 0 -> round 1 -> completed.
  const diagR1 = await reopenedMid.submitPrompt(
    diagnosticLesson,
    diagnosticLesson.conversation.rounds[0].referencePrompt,
  );
  assert.equal(diagR1.evaluation.outcome, 'advance-diagnostic-round');
  assert.equal(diagR1.record.phase, 'round-1');
  assert.equal(diagR1.record.roundIndex, 1);

  const diagR2 = await reopenedMid.submitPrompt(
    diagnosticLesson,
    diagnosticLesson.conversation.rounds[1].referencePrompt,
  );
  assert.equal(diagR2.evaluation.outcome, 'advance');
  assert.equal(diagR2.record.phase, 'completed');
  assert.equal(diagR2.record.roundIndex, 2);

  // lessonVersion upgrade smoothly resets only that lesson to unstarted.
  const upgraded = { ...singleLesson, version: `${singleLesson.version}-next` };
  const upgradedState = reopenedMid.getLessonState(upgraded);
  assert.equal(upgradedState.phase, 'unstarted');
  assert.equal(upgradedState.activeSnapshot, 'starter');
  assert.equal(upgradedState.turns.length, 0);
  assert.equal(storage.records.has(lessonConversationsKey), true);
});

test('v2 progress performs non-destructive read-only import from v1 and enforces diagnostic & E0 rules', async () => {
  const singleLesson = getProjectLesson('first-model-request')!;
  const diagnosticLesson = getProjectLesson('model-failure-evidence')!;
  const optionalLesson = getProjectLesson('configure-openai')!;
  assert.equal(optionalLesson.optional, true);

  const singleReport = await runProjectChecks(singleLesson, { project: singleLesson.reference, revision: 1 });
  assert.equal(singleReport.status, 'passed');

  const diagReport = await runProjectChecks(diagnosticLesson, { project: diagnosticLesson.reference, revision: 1 });
  assert.equal(diagReport.status, 'passed');

  const staleReport = { ...singleReport, checksVersion: '999-stale', snapshot: { ...singleReport.snapshot!, lessonId: 'model-instructions' } };

  const v1Raw = JSON.stringify({
    schema: 1,
    readings: ['stream-text', diagnosticLesson.id, 'removed-unknown-lesson'],
    references: [],
    checks: {
      [singleLesson.id]: singleReport,
      [diagnosticLesson.id]: diagReport,
      'model-instructions': staleReport,
    },
  });

  const storage = memoryStorage({ [projectProgressKey]: v1Raw });
  const v2Store = new ProjectProgressV2Store(() => storage, projectLessons);
  await v2Store.load();

  // Zero writes to v1!
  assert.equal(storage.records.get(projectProgressKey), v1Raw);
  assert.equal(storage.writes.some(w => w.key === projectProgressKey), false);

  const record = v2Store.getSnapshot().record;
  // Matching checksVersion passed check imported; stale checksVersion skipped.
  assert.equal(record.checks[singleLesson.id]?.status, 'passed');
  assert.equal(record.checks['model-instructions'], undefined);
  // Valid readings imported as manualRead; unknown lesson skipped.
  assert.equal(record.completedDialogs['stream-text']?.manualRead, true);
  assert.equal(record.completedDialogs['removed-unknown-lesson'], undefined);

  // Three-state derivation:
  assert.equal(deriveLessonProgressStatus(singleLesson, record), 'passed');
  assert.equal(deriveLessonProgressStatus(getProjectLesson('stream-text')!, record), 'dialog-completed');
  // Diagnostic lesson with passed check + manualRead ONLY is NOT passed until diagnostic dialog completes!
  assert.equal(deriveLessonProgressStatus(diagnosticLesson, record), 'dialog-completed');

  // Complete diagnostic dialog -> now derives 'passed'.
  await v2Store.recordDialogCompleted(diagnosticLesson.id, diagnosticLesson.version, 'diagnostic');
  assert.equal(deriveLessonProgressStatus(diagnosticLesson, v2Store.getSnapshot().record), 'passed');
  // v1 is STILL untouched after v2 writes!
  assert.equal(storage.records.get(projectProgressKey), v1Raw);
  assert.equal(storage.records.has(projectProgressV2Key), true);

  // E0 optional lesson passed does NOT count toward the 108 required denominator.
  const optionalReport = await runProjectChecks(optionalLesson, { project: optionalLesson.reference, revision: 1 });
  assert.equal(optionalReport.status, 'passed');
  await v2Store.recordDialogCompleted(optionalLesson.id, optionalLesson.version, 'diagnostic');
  await v2Store.recordCheck(optionalReport);

  const summary = summarizeProjectProgress(projectLessons, v2Store.getSnapshot().record);
  assert.equal(summary.requiredTotal, 108);
  assert.equal(summary.optionalTotal, 2);
  assert.equal(summary.optionalPassedCount, 1);
  assert.equal(summary.passedCount, 2, 'only first-model-request + model-failure-evidence count toward 108');
  assert.equal(summary.dialogCompletedCount, 1, 'streaming-output is dialog-completed');
  assert.equal(summary.unstartedCount, 105);

  // Persist lastLessonId and verify reload.
  await v2Store.setLastLesson(diagnosticLesson.id);
  const reopened = new ProjectProgressV2Store(() => storage, projectLessons);
  await reopened.load();
  assert.equal(reopened.getSnapshot().record.lastLessonId, diagnosticLesson.id);
  assert.equal(deriveLessonProgressStatus(diagnosticLesson, reopened.getSnapshot().record), 'passed');
  assert.equal(storage.records.get(projectProgressKey), v1Raw);
});
