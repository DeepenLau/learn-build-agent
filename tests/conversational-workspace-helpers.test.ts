import assert from 'node:assert/strict';
import test from 'node:test';
import { computeProjectDiffSummary } from '../src/lib/code-view/diff';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';
import { evaluationCompleteProject } from '../src/lib/project-course/evaluation-projects';
import { graduationDataProject } from '../src/lib/project-course/graduation-projects';
import { graduationFact } from '../src/lib/project-course/graduation-source';
import { getProjectLesson, projectLessons } from '../src/lib/project-course/lessons';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import {
  buildDisabledMirrorData,
  buildEvaluationBaselines,
  categorizeProjectFiles,
  getLessonNeighborNavigation,
  resolveWorkspaceCapabilities,
  twoMonthReplayEvaluationPlan,
} from '../src/lib/project-course/workspace-helpers';

test('resolveWorkspaceCapabilities progressively reveals scenarios, ledger, eval, mirrorControl, and evalPlanPreset by lesson', () => {
  const first = getProjectLesson('first-model-request')!;
  const firstCaps = resolveWorkspaceCapabilities(first);
  assert.equal(firstCaps.showScenarioSelector, false);
  assert.equal(firstCaps.showLedgerTab, false);
  assert.equal(firstCaps.showEvalTab, false);
  assert.equal(firstCaps.mirrorControl, false);
  assert.equal(firstCaps.evalPlanPreset, undefined);

  const validateFields = getProjectLesson('validate-model-fields')!;
  const validateCaps = resolveWorkspaceCapabilities(validateFields);
  assert.equal(validateCaps.showScenarioSelector, true);
  assert.ok(validateCaps.scenarioOptions.some(item => item.id === 'structured-negative'));
  assert.ok(validateCaps.scenarioOptions.some(item => item.id === 'structured-unsafe'));

  const modelFailure = getProjectLesson('model-failure-evidence')!;
  const modelCaps = resolveWorkspaceCapabilities(modelFailure);
  assert.equal(modelCaps.showScenarioSelector, true);
  assert.ok(modelCaps.scenarioOptions.some(item => item.id === 'model-authentication'));
  assert.ok(modelCaps.scenarioOptions.some(item => item.id === 'model-rate-limit-long'));

  const reportApproval = getProjectLesson('request-report-approval')!;
  const reportCaps = resolveWorkspaceCapabilities(reportApproval);
  assert.equal(reportCaps.showLedgerTab, true);
  assert.ok(reportCaps.ledgerTabs.includes('sessions'));
  assert.ok(reportCaps.ledgerTabs.includes('preferences'));
  assert.ok(reportCaps.ledgerTabs.includes('reports'));
  assert.equal(reportCaps.ledgerTabs.includes('tasks'), false);
  assert.equal(reportCaps.showEvalTab, false);

  const evalReplay = getProjectLesson('evaluation-replay')!;
  const evalCaps = resolveWorkspaceCapabilities(evalReplay);
  assert.equal(evalCaps.showLedgerTab, true);
  assert.deepEqual(evalCaps.ledgerTabs, ['reports', 'tasks', 'sessions', 'preferences']);
  assert.equal(evalCaps.showEvalTab, true);
  assert.equal(evalCaps.evalPlanPreset, 'two-month-replay');

  const gradFailure = getProjectLesson('graduate-under-failure')!;
  const gradCaps = resolveWorkspaceCapabilities(gradFailure);
  assert.equal(gradCaps.mirrorControl, true);
  assert.equal(gradCaps.showEvalTab, true);
  assert.equal(gradCaps.ownerScope, true);
  assert.ok(gradCaps.scenarioOptions.some(item => item.id === 'hostile-document'));
  assert.ok(gradCaps.scenarioOptions.some(item => item.id === 'mcp-circuit-region'));
});

test('every scenarioId referenced by any of the 110 conversational lessons is selectable in its workspace scenarioOptions', () => {
  for (const lesson of projectLessons) {
    if (!('conversation' in lesson) || !lesson.conversation) continue;
    const caps = resolveWorkspaceCapabilities(lesson);
    const ids = new Set<string>(caps.scenarioOptions.map(option => option.id));
    const referenced: string[] = [];
    if (lesson.conversation.intro.observe.presetScenarioId) {
      referenced.push(lesson.conversation.intro.observe.presetScenarioId);
    }
    const turns =
      lesson.conversation.mode === 'single-round'
        ? [lesson.conversation.assistant]
        : lesson.conversation.mode === 'two-round'
          ? [lesson.conversation.round1.intermediateAssistant, lesson.conversation.round2.finalAssistant]
          : lesson.conversation.rounds.map(round => round.assistant);
    for (const turn of turns) {
      if ('scenarioId' in turn.nextAction && turn.nextAction.scenarioId) {
        referenced.push(turn.nextAction.scenarioId);
      }
    }
    for (const scenarioId of referenced) {
      assert.equal(caps.showScenarioSelector, true, `${lesson.id} should show scenario selector for ${scenarioId}`);
      assert.ok(ids.has(scenarioId), `${lesson.id} is missing scenario option ${scenarioId}`);
    }
  }
});

test('categorizeProjectFiles flattens <= 4 files and groups > 4 files into changed, related, and other modules', () => {
  const first = getProjectLesson('first-model-request')!;
  const firstDiff = computeProjectDiffSummary(first.starter, first.reference);
  const small = categorizeProjectFiles(first.reference, firstDiff, first.conversation?.relatedFiles);
  assert.equal(small.useFileTree, false);
  assert.equal(small.allFiles.length, Object.keys(first.reference.files).length);
  assert.ok(small.changed.some(item => item.path === 'src/main.ts'));

  const evalLesson = getProjectLesson('evaluation-regression')!;
  const evalDiff = computeProjectDiffSummary(evalLesson.starter, evalLesson.reference);
  const large = categorizeProjectFiles(evalLesson.reference, evalDiff, evalLesson.conversation?.relatedFiles);
  assert.equal(large.useFileTree, true);
  assert.ok(large.allFiles.length > 4);
  assert.deepEqual(large.changed.map(item => item.path), ['src/report.ts']);
  assert.ok(large.related.some(item => item.path === 'src/evaluation-rules.ts'));
  assert.ok(large.other.length > 20);
  assert.ok(large.pinnedTabs.length <= 5);
});

test('getLessonNeighborNavigation returns required index, optional badge, and prev/next neighbors', () => {
  const first = getLessonNeighborNavigation(projectNavigation, 'first-model-request');
  assert.equal(first.prev, null);
  assert.ok(first.next);
  assert.equal(first.requiredIndex, 1);
  assert.equal(first.requiredTotal, 108);
  assert.equal(first.badgeText, 'S1 · 01/108');

  const optional = getLessonNeighborNavigation(projectNavigation, 'configure-openai');
  assert.equal(optional.isOptional, true);
  assert.equal(optional.badgeText, 'E0 · 选修');
});

test('buildEvaluationBaselines includes built-in evaluationBaseline, lesson starter, and stage references without legacy checkpoints', () => {
  const lesson = getProjectLesson('evaluation-comparison')!;
  const baselines = buildEvaluationBaselines(lesson);
  assert.ok(baselines.some(item => item.id === 'evaluation-baseline'));
  assert.ok(baselines.some(item => item.id === 'starter'));
  assert.ok(baselines.some(item => item.id.startsWith('stage-reference:')));
});

test('mirrorControl helper injects backup: null for graduation data and produces partial report under mcp-circuit-region', { timeout: 30000 }, async () => {
  const data = buildDisabledMirrorData(graduationDataProject);
  assert.equal(data.backup, null);
  const result = await executeSandbox(
    {
      project: graduationDataProject,
      scenario: 'mcp-circuit-region',
      budget: projectModelBudget,
      data,
      input: { action: 'preview-report', question: '2026-10华东和华南线上销售额' },
    },
    {
      simulatedModel: (request, context) => simulateProjectModel(request, context, 'mcp-circuit-region'),
    },
  );
  assert.equal(result.status, 'completed', result.error);
  const value = result.value as { report: { completeness: string; facts: unknown[]; missing: { filters: { region?: string } }[] } };
  assert.equal(value.report.completeness, 'partial');
  assert.deepEqual(value.report.facts, [graduationFact]);
  assert.ok(value.report.missing.some(item => item.filters.region === '华南'));
});

test('twoMonthReplayEvaluationPlan runs both loop-reversed and loop-sequential cleanly without modifying source digest', { timeout: 60000 }, async () => {
  const before = JSON.stringify(evaluationCompleteProject);
  const report = await runProjectEvaluation({
    rules: evaluationCompleteProject,
    frozenPlan: twoMonthReplayEvaluationPlan,
    candidates: [
      { label: '练习起点', project: evaluationCompleteProject },
      { label: '当前挂载版本', project: evaluationCompleteProject },
    ],
  });
  assert.equal(report.status, 'complete');
  assert.equal(report.rows.length, 4);
  assert.deepEqual(report.rows.map(row => row.passed), [true, true, true, true]);
  assert.equal(report.runs[0].sampleId, 'loop-reversed');
  assert.equal(report.runs[1].sampleId, 'loop-sequential');
  const reversedRequests = report.runs[0].steps[0].result.events?.filter(event => event.kind === 'model-request').length ?? 0;
  const sequentialRequests = report.runs[1].steps[0].result.events?.filter(event => event.kind === 'model-request').length ?? 0;
  assert.ok(sequentialRequests > reversedRequests, `expected sequential (${sequentialRequests}) > reversed (${reversedRequests})`);
  assert.equal(JSON.stringify(evaluationCompleteProject), before);
});
