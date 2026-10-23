import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { projectModelBudget } from '../src/lib/models/project';
import { graduationProject, graduationReplayStarter } from '../src/lib/project-course/graduation-projects';
import { graduationRegions, graduationZero } from '../src/lib/project-course/graduation-source';
import { runProjectEvaluation, replayProjectEvaluation } from '../src/lib/project-course/evaluation';
import { EvaluationHistory } from '../src/lib/project-course/evaluation-history';

test('the graduation source uses the new records for chat and excludes offline interference', async () => {
  const result = await executeSandbox({ project: graduationProject, input: '2026-10华东线上销售额', budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(result.status, 'completed', result.error);
  assert.deepEqual((result.value as { facts: unknown[] }).facts, [{ status: 'found', amountCents: 19900, rowIds: ['grad-east-a', 'grad-east-b'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'graduation-sales-v1', unit: '分' }]);
});

test('the same graduation source really analyzes new records and preserves zero as a found fact', async () => {
  const analysis = await executeSandbox({ project: graduationProject, input: '分析2026-10华东线上销售额', budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(analysis.status, 'completed', analysis.error);
  assert.deepEqual((analysis.value as { facts: unknown[] }).facts, [graduationRegions]);
  assert.equal(analysis.events?.filter(event => event.kind === 'analysis-result').length, 2);
  const zero = await executeSandbox({ project: graduationProject, input: '2026-09华东线上销售额', budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(zero.status, 'completed', zero.error);
  assert.deepEqual((zero.value as { facts: unknown[] }).facts, [graduationZero]);
});

test('the graduation plan freezes new-data analysis, preference, refusal and restored delivery cases', async () => {
  const result = await executeSandbox({ project: graduationProject, input: { evaluation: 'plan' }, budget: projectModelBudget }, { mcp: null });
  assert.equal(result.status, 'completed', result.error);
  const plan = result.value as { samples: { kind?: string; input: string; data: { dataset: string }; contextFacts?: { kind?: string }[] }[] };
  assert.equal(plan.samples.length, 6);
  assert.ok(plan.samples.every(sample => sample.data.dataset.startsWith('graduation-')));
  assert.ok(plan.samples.some(sample => sample.kind === 'chat-followup' && sample.contextFacts?.some(fact => fact.kind === 'regions')));
  assert.ok(plan.samples.some(sample => sample.kind === 'corrected-preference'));
  assert.ok(plan.samples.some(sample => sample.kind === 'pending-delivery'));
  assert.ok(plan.samples.some(sample => sample.kind === 'task-delivery'));
});

test('the full graduation plan exposes a real failed source and replays all frozen samples after restoration', { timeout: 120000 }, async () => {
  const report = await runProjectEvaluation({ rules: graduationProject, candidates: [{ label: '原失败版本', project: graduationReplayStarter }, { label: '当前修复版本', project: graduationProject }] });
  assert.equal(report.status, 'complete');
  assert.equal(report.rows.length, 12);
  const current = report.rows.filter(row => row.candidate === '当前修复版本');
  assert.ok(current.every(row => row.passed), JSON.stringify(current.filter(row => !row.passed)));
  assert.equal(current.filter(row => row.outcome === 'success').length, 4);
  assert.equal(current.filter(row => row.outcome === 'partial').length, 2);
  const failedIndex = report.rows.findIndex(row => row.candidate === '原失败版本' && !row.passed);
  assert.ok(failedIndex >= 0);
  assert.equal(report.rows[failedIndex].sampleId, 'grad-wrong-amount');
  assert.equal(report.runs[failedIndex].result?.status, 'completed');
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  const history = new EvaluationHistory(storage); await history.load(); assert.equal(await history.save(report), true);
  const loaded = new EvaluationHistory(storage); await loaded.load();
  const saved = loaded.getSnapshot().reports[0], originalPlan = JSON.stringify(saved.plan);
  const replayed = await replayProjectEvaluation(saved, failedIndex, graduationProject);
  assert.equal(replayed.status, 'complete');
  assert.equal(JSON.stringify(replayed.plan), originalPlan);
  assert.equal(replayed.planDigest, saved.planDigest);
  assert.ok(replayed.rows.filter(row => row.candidate === '当前修复版本').every(row => row.passed));
  assert.equal(loaded.getSnapshot().reports[0].id, report.id);
});
