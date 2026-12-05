import assert from 'node:assert/strict';
import test from 'node:test';
import { computeProjectDiffSummary } from '../src/lib/code-view/diff';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { downloadProjectExportArchive } from '../src/lib/project-course/download-export';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';
import { evaluationCompleteProject } from '../src/lib/project-course/evaluation-projects';
import { graduationDataProject } from '../src/lib/project-course/graduation-projects';
import { graduationFact } from '../src/lib/project-course/graduation-source';
import { getKnowledgeMapping } from '../src/lib/project-course/knowledge-map';
import { deriveLessonCodeLocations, parseLessonDeepLinkHash } from '../src/lib/project-course/lesson-hash';
import { getProjectLesson, projectLessons } from '../src/lib/project-course/lessons';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import {
  buildDisabledMirrorData,
  buildEvaluationBaselines,
  categorizeProjectFiles,
  clearBrowserEvaluationRecords,
  evaluationHistoryKey,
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
  assert.equal(first.badgeText, 'S1 · 核心 01/53');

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

test('parseLessonDeepLinkHash resolves #project-checks and #project-block-N identically to knowledge-map.ts', () => {
  const first = getProjectLesson('first-model-request')!;
  assert.deepEqual(parseLessonDeepLinkHash('#project-checks', first), { kind: 'checks' });
  assert.deepEqual(parseLessonDeepLinkHash('project-checks', first), { kind: 'checks' });
  assert.equal(parseLessonDeepLinkHash('', first), null);
  assert.equal(parseLessonDeepLinkHash('#', first), null);
  assert.equal(parseLessonDeepLinkHash('#unknown', first), null);
  assert.equal(parseLessonDeepLinkHash('#project-block--1', first), null);
  assert.equal(parseLessonDeepLinkHash('#project-block-abc', first), null);
  assert.equal(parseLessonDeepLinkHash('#project-block-999', first), null);

  // Check single-round, two-round (with intermediate), and diagnostic lessons against knowledge-map mapping
  const twoRound = getProjectLesson('validate-model-fields')!;
  const twoRoundLocations = deriveLessonCodeLocations(twoRound);
  assert.ok(twoRoundLocations.length >= 2);
  assert.ok(twoRoundLocations.some(loc => loc.version === 'intermediate'));
  for (const [index, loc] of twoRoundLocations.entries()) {
    const parsed = parseLessonDeepLinkHash(`#${loc.anchor}`, twoRound);
    assert.deepEqual(parsed, { kind: 'code', index, location: loc });
  }

  // Verify exact parity with getKnowledgeMapping output
  const topicId = first.legacyTopics[0]!;
  assert.ok(topicId, 'first-model-request should map to a legacy topic');
  const topic = getKnowledgeMapping(topicId)!;
  const mappedFirst = topic.lessons.find(item => item.id === 'first-model-request')!;
  assert.ok(mappedFirst && mappedFirst.code.length > 0);
  for (const [index, loc] of mappedFirst.code.entries()) {
    assert.deepEqual(parseLessonDeepLinkHash(`#${loc.anchor}`, first), {
      kind: 'code',
      index,
      location: loc,
    });
  }

  const diagnostic = getProjectLesson('model-failure-evidence')!;
  const diagLocations = deriveLessonCodeLocations(diagnostic);
  assert.ok(diagLocations.length > 0);
  assert.deepEqual(parseLessonDeepLinkHash('#project-block-0', diagnostic), {
    kind: 'code',
    index: 0,
    location: diagLocations[0],
  });
});

test('clearBrowserEvaluationRecords clears only business-assistant:project-evaluations:v1 without touching progress or legacy backups', async () => {
  const backing = new Map<string, string>([
    [evaluationHistoryKey, JSON.stringify({ version: 1, reports: [{ id: 'eval-1' }] })],
    ['agent-lab:project-progress:v2', '{"schema":2,"passed":true}'],
    ['agent-lab:project-progress:v1', '{"schema":1}'],
    ['agent-lab:project-draft:v1:business-assistant', '{"draft":"legacy"}'],
    ['agent-lab:lesson-conversations:v1', '{"first-model-request":{"phase":"completed"}}'],
  ]);

  // Storage supporting removeItem (mirrors createBrowserRecordStorage)
  const storageWithRemove = {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => { backing.set(key, value); },
    removeItem: (key: string) => { backing.delete(key); },
  };
  assert.equal(await clearBrowserEvaluationRecords(storageWithRemove), true);
  assert.equal(backing.has(evaluationHistoryKey), false);
  assert.equal(backing.get('agent-lab:project-progress:v2'), '{"schema":2,"passed":true}');
  assert.equal(backing.get('agent-lab:project-progress:v1'), '{"schema":1}');
  assert.equal(backing.get('agent-lab:project-draft:v1:business-assistant'), '{"draft":"legacy"}');
  assert.equal(backing.get('agent-lab:lesson-conversations:v1'), '{"first-model-request":{"phase":"completed"}}');

  // Fallback storage without removeItem writes empty v1 reports list only to evaluationHistoryKey
  backing.set(evaluationHistoryKey, JSON.stringify({ version: 1, reports: [{ id: 'eval-2' }] }));
  const storageWithoutRemove = {
    getItem: (key: string) => backing.get(key) ?? null,
    setItem: (key: string, value: string) => { backing.set(key, value); },
  };
  assert.equal(await clearBrowserEvaluationRecords(storageWithoutRemove), true);
  assert.deepEqual(JSON.parse(backing.get(evaluationHistoryKey)!), { version: 1, reports: [] });
  assert.equal(backing.get('agent-lab:project-draft:v1:business-assistant'), '{"draft":"legacy"}');
});

test('downloadProjectExportArchive posts expected payload, triggers blob download, and surfaces HTTP errors', async () => {
  const first = getProjectLesson('first-model-request')!;
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  let downloadedFile = '';
  let downloadedSize = 0;

  const okFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    capturedUrl = String(input);
    capturedInit = init;
    return new Response(new Uint8Array([1, 2, 3, 4]), {
      status: 200,
      headers: { 'content-type': 'application/x-tar' },
    });
  }) as typeof fetch;

  const name = await downloadProjectExportArchive(first.reference, {
    baseline: first.starter,
    filename: 'custom-export.tar',
    fetchImpl: okFetch,
    onBlob: (blob, filename) => {
      downloadedFile = filename;
      downloadedSize = blob.size;
    },
  });

  assert.equal(name, 'custom-export.tar');
  assert.equal(capturedUrl, '/api/project-export');
  assert.equal(capturedInit?.method, 'POST');
  const sentBody = JSON.parse(String(capturedInit?.body));
  assert.equal(sentBody.version, first.reference.version);
  assert.equal(sentBody.baseline.version, first.starter.version);
  assert.equal(downloadedFile, 'custom-export.tar');
  assert.equal(downloadedSize, 4);

  const failFetch = (async () => new Response('bad', { status: 500 })) as typeof fetch;
  await assert.rejects(
    () =>
      downloadProjectExportArchive(first.reference, {
        errorMessage: '自定义导出错误',
        fetchImpl: failFetch,
        onBlob: () => {},
      }),
    /自定义导出错误/,
  );
});

test('browser-conversational-e2e verifyServerRoutes validates all core routes and rejects missing markers or retired tokens', async () => {
  const mod = await import('./browser-conversational-e2e.mjs');
  const htmlByPath: Record<string, string> = {
    '/': '<header class="bp-top-rail"></header><span class="bp-code-token"></span>',
    '/curriculum': '<header class="bp-top-rail"></header>108 课',
    '/knowledge-map': '<header class="bp-top-rail"></header>原知识点与新版工程位置映射',
    '/project': '<header class="bp-top-rail"></header>',
    '/project/first-model-request': '<header class="bp-top-rail"></header>发出一次模型请求 验收套件',
    '/project/evaluation-replay': '<header class="bp-top-rail"></header>工程评测 验收套件',
    '/experience': '<header class="bp-top-rail"></header><div data-host="web">:experience</div>',
    '/archive': '<div>旧版归档</div>',
  };

  const results = await mod.verifyServerRoutes(
    'http://127.0.0.1:4000/',
    (async (url: string | URL | Request) => {
      const path = new URL(String(url)).pathname;
      return new Response(htmlByPath[path] ?? '', { status: 200 });
    }) as typeof fetch,
  );
  assert.equal(results.length, mod.ROUTE_CHECKS.length);

  await assert.rejects(
    () =>
      mod.verifyServerRoutes(
        'http://127.0.0.1:4000',
        (async (url: string | URL | Request) => {
          const path = new URL(String(url)).pathname;
          const body = path === '/experience'
            ? '<header class="bp-top-rail"></header><div data-host="web">:experience IndexedDB (:experience)</div>'
            : (htmlByPath[path] ?? '');
          return new Response(body, { status: 200 });
        }) as typeof fetch,
      ),
    /IndexedDB \(:experience\)/,
  );
});
