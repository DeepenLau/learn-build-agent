import assert from 'node:assert/strict';
import test from 'node:test';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { evaluationProject } from '../src/lib/project-course/evaluation-projects';
import { circuitProject } from '../src/lib/project-course/circuit-projects';
import { runProjectEvaluation } from '../src/lib/project-course/evaluation';

test('evaluation commands remain reachable before cumulative private capability initialization', async () => {
  const planned = await executeSandbox({ project: evaluationProject, input: { evaluation: 'plan' } }, { mcp: null });
  assert.equal(planned.status, 'completed', planned.error);
  assert.equal((planned.value as { samples: unknown[] }).samples.length, 1);
  assert.equal(planned.events?.some(event => ['model-request', 'mcp-message', 'tool-call'].includes(event.kind)), false);
});

test('the editable rules accept actual cumulative MCP and cache dependencies while rejecting an unqueried answer', async () => {
  const fake = { ...circuitProject, version: 'evaluation-cumulative-fake', files: { ...circuitProject.files, 'src/main.ts': `export function run(){return {report:{title:'销售事实报告',body:'声称已查询',facts:[{status:'found',amountCents:1000,rowIds:['a','b'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分'}]}}}` } };
  const result = await runProjectEvaluation({ rules: evaluationProject, candidates: [{ label: '累计工程', project: circuitProject }, { label: '跳过查询', project: fake }] });
  assert.equal(result.runs[0].result?.status, 'completed', result.runs[0].result?.error);
  assert.deepEqual(result.rows.map(row => row.passed), [true, false], JSON.stringify(result.rows));
  assert.ok(result.runs[0].result?.events?.some(event => event.kind === 'mcp-message' && JSON.stringify(event.output).includes('tools/call')));
  assert.ok(result.runs[0].result?.events?.some(event => event.kind === 'tool-call' && event.label === 'query_sales_read'));
  assert.ok(result.rows[1].issues.includes('query_evidence'));
});

import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
const currentFact = { status: 'found', amountCents: 1000, rowIds: ['a','b'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'query-check-v2', unit: '分' };
const previousFact = { ...currentFact, amountCents: 800, rowIds: ['f'], filters: { ...currentFact.filters, month: '2026-09' } };
test('cumulative evaluation grades follow-up, corrected preference and durable approved delivery from real case evidence', async () => {
  const samples = [
    { id:'followup', label:'followup', kind:'chat-followup', followup:'那上个月呢？', expectedFacts:[previousFact], contextFacts:[currentFact] },
    { id:'preference', label:'preference', kind:'corrected-preference', expectedFacts:[currentFact] },
    { id:'task', label:'task', kind:'task-delivery', expectedFacts:[currentFact] },
  ].map(sample => ({ ...sample, input:'2026-10华东线上销售额', data:salesQueryCheckData, scenario:'normal' }));
  const rules = { ...evaluationProject, files: { ...evaluationProject.files, 'src/evaluation-samples.ts': 'export const evaluationPlan='+JSON.stringify({ version:'cumulative', rulesVersion:'4', samples })+';' } };
  const result = await runProjectEvaluation({ rules, candidates:[{ label:'A', project:circuitProject }, { label:'B', project:circuitProject }] });
  assert.ok(result.rows.every(row=>row.passed), JSON.stringify(result.rows));
  const tampered = structuredClone(result.runs[0]);
  tampered.steps[0].result.events = tampered.steps[0].result.events?.filter(event => !['tool-call','tool-result'].includes(event.kind));
  const assessed = await executeSandbox({ project:rules, input:{evaluation:'review'}, data:{runs:[tampered],samples:result.plan.samples} },{mcp:null});
  assert.equal(assessed.status,'completed',assessed.error);
  assert.equal((assessed.value as {passed:boolean}[])[0].passed,false,'the earlier context fact also needs actual paired evidence');
  for (const run of result.runs) {
    assert.equal(run.effects.activeTaskLocks, 0);
    if(run.sampleId==='followup') assert.equal(run.effects.conversations?.sessions[0].revision, 2);
    if(run.sampleId==='preference') assert.equal(run.effects.conversations?.sessions.length, 2);
    if(run.sampleId==='task') { assert.equal(run.effects.files.length,1); assert.equal(run.effects.deliverAttempts,1); }
  }
});
