import assert from 'node:assert/strict';
import test from 'node:test';
import { runProjectEvaluation, type EvaluationSample } from '../src/lib/project-course/evaluation';
import { readEvaluationPlan } from '../src/lib/project-course/evaluation-engine';
import type { ProjectSource } from '../src/lib/execution/types';
import { analysisProject } from '../src/lib/project-course/analysis-projects';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';

const data = { dataset: 'evaluation-cumulative', rows: [
  { id: 'oct-online', month: '2026-10', region: '华东', channel: 'online', product: 'A', amountCents: 7300, quantity: 4 },
  { id: 'sept-online', month: '2026-09', region: '华东', channel: 'online', product: 'A', amountCents: 2100, quantity: 2 },
  { id: 'sept-offline', month: '2026-09', region: '华东', channel: 'offline', product: 'B', amountCents: 990000, quantity: 50 },
] };
const sample = (id: string): EvaluationSample => ({ id, label: id, input: '2026-10华东线上销售额', data, scenario: 'normal', expectedFacts: [] });
function rules(samples: EvaluationSample[]): ProjectSource {
  return { id: 'business-assistant', version: 'fixture-rules', entry: 'main.ts', files: { 'main.ts': `export function run(input,adapters) {
    if(adapters.report || adapters.task || adapters.preference || adapters.session || adapters.mcp) throw new Error('private_capability_in_rules');
    if(input.evaluation==='plan') return ${JSON.stringify({ version: '1', rulesVersion: 'fixture-only', samples })};
    return adapters.data.runs.map(run=>({candidate:run.candidate,sampleId:run.sampleId,passed:false,outcome:'failed',issues:['fixture-only-no-business-score']}));
  }` } };
}

test('a cumulative candidate previews through its current MCP source with isolated fixture capabilities', async () => {
  const changed = { ...analysisProject, version: 'changed-query-source', files: { ...analysisProject.files, 'src/sales-query.ts': analysisProject.files['src/sales-query.ts'].replace('amountCents: sum(selected.map(row => row.amountCents))', 'amountCents: sum(selected.map(row => row.amountCents)) + 1') } };
  assert.notEqual(changed.files['src/sales-query.ts'], analysisProject.files['src/sales-query.ts']);
  const report = await runProjectEvaluation({ rules: rules([sample('preview')]), candidates: [{ label: 'A', project: analysisProject }, { label: 'B', project: changed }] });
  assert.notEqual(report.sources[0].sourceDigest, report.sources[1].sourceDigest);
  for (const run of report.runs) {
    assert.equal(run.result?.status, 'completed', run.result?.error);
    const value = run.result?.value as { report?: { facts: { amountCents: number; rowIds: string[] }[] } };
    assert.deepEqual(value.report?.facts.map(fact => [fact.amountCents, fact.rowIds]), [[run.candidate === 'A' ? 7300 : 7301, ['oct-online']]]);
    assert.deepEqual(run.steps[0].input, { action: 'preview-report', question: sample('preview').input });
    assert.ok(run.result?.events?.some(event => event.kind === 'mcp-message' && JSON.stringify(event.output).includes('tools/call')));
    assert.deepEqual(run.effects.files, []);
    assert.deepEqual(run.effects.records, []);
  }
});

test('follow-up steps share one temporary conversation while samples and candidates start independently', async () => {
  const samples = ['one', 'two'].map(id => ({ ...sample(id), kind: 'chat-followup' as const, followup: '那上个月呢？' }));
  const report = await runProjectEvaluation({ rules: rules(samples), candidates: [{ label: 'A', project: analysisProject }, { label: 'B', project: analysisProject }] });
  const ids = new Set<string>();
  for (const run of report.runs) {
    assert.deepEqual(run.steps.map(step => step.id), ['chat', 'followup']);
    assert.ok(run.steps.every(step => step.result.status === 'completed'), run.result?.error);
    assert.deepEqual((run.result?.value as { facts: { amountCents: number; rowIds: string[] }[] }).facts.map(fact => [fact.amountCents, fact.rowIds]), [[2100, ['sept-online']]]);
    const sessions = run.effects.conversations!.sessions;
    assert.equal(sessions.length, 1); assert.equal(sessions[0].revision, 2);
    assert.equal((sessions[0].state as { next: number }).next, 2);
    ids.add(sessions[0].id);
  }
  assert.equal(ids.size, 4);
});

test('a corrected preference affects a new-session report without leaking to another sample or candidate', async () => {
  const samples: EvaluationSample[] = [{ ...sample('preference'), kind: 'corrected-preference' }, sample('plain')];
  const report = await runProjectEvaluation({ rules: rules(samples), candidates: [{ label: 'A', project: analysisProject }, { label: 'B', project: analysisProject }] });
  for (const run of report.runs.filter(run => run.sampleId === 'preference')) {
    assert.deepEqual(run.steps.map(step => step.id), ['remember-brief', 'preview-brief', 'correct-detailed', 'preview-detailed']);
    assert.ok(run.steps.every(step => step.result.status === 'completed'), run.result?.error);
    const body = (index: number) => (run.steps[index].result.value as { report: { body: string } }).report.body;
    assert.notEqual(body(1), body(3));
    const entries = (run.effects.preferences?.state as { entries: { id: string; value: string; supersededBy?: string; source: { sessionId: string } }[] }).entries;
    assert.deepEqual(entries.map(entry => [entry.id, entry.value, entry.supersededBy]), [['evaluation-brief', 'brief', 'evaluation-detailed'], ['evaluation-detailed', 'detailed', undefined]]);
    const sessions = run.effects.conversations!.sessions;
    assert.equal(sessions.length, 2);
    assert.notEqual(entries[1].source.sessionId, run.effects.conversations!.selected);
  }
  for (const run of report.runs.filter(run => run.sampleId === 'plain')) assert.equal(run.effects.preferences, null);
});

test('task delivery resumes stored state in new runs, requires a trusted approval and releases every lease', async () => {
  const report = await runProjectEvaluation({ rules: rules([{ ...sample('task'), kind: 'task-delivery' }]), candidates: [{ label: 'A', project: analysisProject }, { label: 'B', project: analysisProject }] });
  for (const run of report.runs) {
    assert.deepEqual(run.steps.map(step => step.id), ['task-start', 'task-query', 'task-report', 'task-await-approval', 'task-inspect', 'task-deliver', 'task-duplicate']);
    assert.ok(run.steps.every(step => step.result.status === 'completed'), run.steps.map(step => step.result.error).join('\n'));
    assert.equal((run.result?.value as { task: { position: string } }).task.position, 'complete');
    assert.equal(run.effects.files.length, 1); assert.equal(run.effects.deliverAttempts, 1);
    assert.deepEqual(run.effects.reviews.map(review => review.applied), [true]);
    assert.deepEqual(Object.keys(run.effects.tasks!), ['evaluation-task']);
    assert.equal(run.effects.activeTaskLocks, 0);
    assert.equal((run.steps[0].result.value as { revision: number }).revision, 1);
    const artifact = JSON.parse(run.effects.files[0].content);
    assert.equal(artifact.report.facts[0].amountCents, 7300);
    assert.deepEqual(artifact.report.facts[0].rowIds, ['oct-online']);
  }
});

test('the fixed kind whitelist rejects missing or misplaced follow-ups before dispatch', () => {
  const plan = (sample: unknown) => ({ version: '1', rulesVersion: '1', samples: [sample] });
  for (const invalid of [
    { ...sample('bad'), kind: 'chat-followup' },
    { ...sample('bad'), kind: 'chat-followup', followup: '' },
    { ...sample('bad'), kind: 'chat-followup', followup: 'x'.repeat(2001) },
    { ...sample('bad'), kind: 'task-delivery', followup: 'unplanned question' },
    { ...sample('bad'), kind: 'arbitrary-actions' },
  ]) assert.throws(() => readEvaluationPlan(plan(invalid)), /evaluation_/);
  assert.equal(readEvaluationPlan(plan({ ...sample('valid'), kind: 'chat-followup', followup: '那上个月呢' })).samples[0].followup, '那上个月呢');
});

test('cancelling a task query preserves its checkpoint and closes the active fixture lease before return', async () => {
  const controller = new AbortController(); let reachedQuery = false;
  const input = { rules: rules([{ ...sample('task'), kind: 'task-delivery' }]), candidates: [{ label: 'A', project: analysisProject }, { label: 'B', project: analysisProject }] };
  const stopped = await runProjectEvaluation(input, { signal: controller.signal, execute: (request, options) => executeSandbox(request, {
    ...options, simulatedModel: (model, context) => simulateProjectModel(model, context, request.scenario),
    onEvent: event => { if (event.kind === 'mcp-message' && JSON.stringify(event.output).includes('tools/call')) { reachedQuery = true; controller.abort(); } },
  }) });
  assert.equal(reachedQuery, true); assert.equal(stopped.status, 'stopped');
  assert.equal(stopped.runs[0].state, 'cancelled');
  assert.deepEqual(stopped.runs[0].steps.map(step => [step.id, step.result.status]), [['task-start', 'completed'], ['task-query', 'stopped']]);
  assert.equal(stopped.runs[0].effects.activeTaskLocks, 0);
  assert.equal(stopped.runs[0].effects.tasks['evaluation-task'].revision, 1);
  assert.deepEqual(stopped.runs[0].effects.files, []);
  assert.equal(stopped.runs[1].state, 'skipped');
  const next = await runProjectEvaluation(input);
  assert.ok(next.runs.every(run => run.result?.status === 'completed'));
  assert.ok(next.runs.every(run => run.effects.activeTaskLocks === 0 && run.effects.files.length === 1));
});
