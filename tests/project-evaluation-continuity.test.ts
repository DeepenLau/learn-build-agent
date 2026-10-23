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
  const missingComposition=structuredClone(result.runs[0]);
  missingComposition.steps[0].result.events=missingComposition.steps[0].result.events?.filter(event=>!(event.kind==='model-request'&&JSON.stringify(event.input).includes('compose-report')));
  const graded=await executeSandbox({project:evaluationProject,input:{evaluation:'review'},data:{runs:[missingComposition],samples:result.plan.samples}},{mcp:null});
  assert.equal((graded.value as {passed:boolean}[])[0].passed,false,'a matching paragraph still needs its actual composition request');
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

test('equivalent regional facts from real isolated analysis and a bound repair are accepted with immutable artifacts', async () => {
  const data={dataset:'evaluation-analysis-v1',rows:[{id:'known-source',month:'2026-10',region:'华东',channel:'online',product:'A',amountCents:7300,quantity:4}]};
  const fact={kind:'regions',status:'found',amountCents:7300,rowCount:1,quantity:4,groups:[{region:'华东',amountCents:7300,rowCount:1,quantity:4,rowIds:['known-source']}],rowIds:['known-source'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'evaluation-analysis-v1',unit:'分'};
  const expectedRegressions=[
    {kind:'regions',status:'empty',amountCents:null,rowCount:0,quantity:0,groups:[],rowIds:[],filters:{month:'2026-09',region:'华南',channel:'offline'},dataset:'analysis-regression-empty-v1',unit:'分'},
    {kind:'regions',status:'found',amountCents:0,rowCount:1,quantity:1,groups:[{region:'华南',amountCents:0,rowCount:1,quantity:1,rowIds:['known-zero']}],rowIds:['known-zero'],filters:{month:'2026-09',region:'华南',channel:'online'},dataset:'analysis-regression-zero-v1',unit:'分'},
  ];
  const plan={version:'analysis-path',rulesVersion:'4',samples:[{id:'analysis',label:'analysis',input:'分析2026-10华东线上销售额',data,scenario:'normal',expectedFacts:[fact],expectedRegressions}]};
  const rules={...evaluationProject,files:{...evaluationProject.files,'src/evaluation-samples.ts':'export const evaluationPlan='+JSON.stringify(plan)+';'}};
  const result=await runProjectEvaluation({rules,candidates:[{label:'原表达',project:circuitProject},{label:'等价表达',project:{...circuitProject,files:{...circuitProject.files,'src/analysis-review.ts':circuitProject.files['src/analysis-review.ts'].replace("fields:['current.fact']","fields:['current.fact'].slice()")}}}]});
  assert.ok(result.runs.every(run=>run.result?.status==='completed'),JSON.stringify(result.runs.map(run=>[run.result?.status,run.result?.error])));
  assert.ok(result.rows.every(row=>row.passed),JSON.stringify(result.rows));
  for(const run of result.runs)assert.equal(run.steps[0].result.events?.filter(event=>event.kind==='analysis-result').length,2);
  for(const field of ['snapshot','artifact','malformed-fact']){
    const changed=structuredClone(result.runs[0]);
    for(const event of changed.steps[0].result.events??[]){
      if(field==='malformed-fact'&&event.kind==='tool-result'&&(event.output as {ok?:boolean}).ok===true)((event.output as {fact:Record<string,unknown>}).fact).rowIds=[{toString:'trap'},{}];
      else if(event.kind==='analysis-result')delete (event.output as Record<string,unknown>)[field];
    }
    const reviewed=await executeSandbox({project:rules,input:{evaluation:'review'},data:{runs:[changed],samples:result.plan.samples}},{mcp:null});
    assert.equal(reviewed.status,'completed',field+': '+reviewed.error);
    assert.equal((reviewed.value as {passed:boolean}[])[0].passed,false,field);
  }
});


import {evaluationCompleteProject} from '../src/lib/project-course/evaluation-projects';
test('the final fixed task sample requires persisted owner scope and material audit in its approved file',async()=>{
  const planned=await executeSandbox({project:evaluationCompleteProject,input:{evaluation:'plan'}},{mcp:null});
  assert.equal(planned.status,'completed',planned.error);
  const plan=planned.value as {version:string;rulesVersion:string;samples:import('../src/lib/project-course/evaluation').EvaluationSample[]};
  const report=await runProjectEvaluation({rules:evaluationCompleteProject,frozenPlan:{...plan,samples:plan.samples.filter(sample=>sample.id==='task')},candidates:[{label:'最终累计',project:evaluationCompleteProject},{label:'缺少材料授权阶段',project:circuitProject}]});
  assert.deepEqual(report.rows.map(row=>row.passed),[true,false],JSON.stringify(report.rows));
  const run=structuredClone(report.runs[0]);
  const artifact=JSON.parse(run.effects.files[0].content);delete artifact.evidence;run.effects.files[0].content=JSON.stringify(artifact);
  const graded=await executeSandbox({project:evaluationCompleteProject,input:{evaluation:'review'},data:{runs:[run],samples:report.plan.samples}},{mcp:null});
  assert.equal(graded.status,'completed',graded.error);
  assert.equal((graded.value as {passed:boolean}[])[0].passed,false,'the approved file must carry the same saved owner/material evidence');
});
