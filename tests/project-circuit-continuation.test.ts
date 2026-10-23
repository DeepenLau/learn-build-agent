import assert from 'node:assert/strict';
import test from 'node:test';
import {continuedCircuitProject,personalBeforeCircuit} from './fixtures/circuit-continuation';
import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import {circuitLessons} from '../src/lib/project-course/circuit-lessons';
import {circuitChallengeStarter} from '../src/lib/project-course/circuit-projects';
import {runProjectChecks} from '../src/lib/project-course/guide-checks';
test('a personal preceding project keeps its guard, prompt, query and report style through the documented circuit wiring',async()=>{
 const before=personalBeforeCircuit(),project=continuedCircuitProject();
 assert.equal(project.files['src/sales-query.ts'],before.files['src/sales-query.ts']);assert.equal(project.files['src/prompt.ts'],before.files['src/prompt.ts']);assert.match(project.files['src/report.ts'],/我的报告先写范围/);
 const normal=await executeSandbox({project,input:{action:'preview-report',question:'  2026-10华东线上销售额  '},budget:{timeMs:5000,outputChars:16000,maxSteps:24}},{simulatedModel:simulateProjectModel});assert.equal(normal.status,'completed',normal.error);assert.equal((normal.value as {report:{completeness:string;facts:{amountCents:number}[]}}).report.completeness,'complete');assert.equal((normal.value as {report:{facts:{amountCents:number}[]}}).report.facts[0].amountCents,125000);
 for(const input of [' 私密问题 ',{action:'task-start',id:'guarded',question:' 私密问题 '}]){const denied=await executeSandbox({project,input});assert.equal(denied.status,'failed');assert.match(denied.error!,/personal_input_guard/);assert.equal(denied.events!.filter(e=>e.kind==='model-request'||e.kind==='mcp-message').length,0);}
});
test('the public checks accept the continued personal implementation and expose the incomplete challenge',async()=>{
 const lesson=circuitLessons.at(-1)!;const result=await runProjectChecks(lesson,{project:continuedCircuitProject(),revision:1});assert.equal(result.status,'passed',JSON.stringify(result.rows.filter(r=>!r.passed)));
 const broken=await runProjectChecks(lesson,{project:circuitChallengeStarter,revision:1});assert.equal(broken.status,'failed');for(const id of ['wrong-version','wrong-ids','wrong-amount'])assert.equal(broken.rows.find(row=>row.id===id)?.passed,false);
});
test('ordinary circuit checks accept a valid extra model step instead of fixing the reference request count',async()=>{
 const project=continuedCircuitProject();project.files['src/main.ts']="import {buildRequest} from './budget';\n"+project.files['src/main.ts'].replace('  const question=personalQuestion(input);',"  const question=personalQuestion(input);\n  if(!question.startsWith('实验 '))await adapters.model(buildRequest('介绍当前能力',instructions));");
 const report=await runProjectChecks(circuitLessons[0],{project,revision:1});assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(r=>!r.passed).map(({id,error,evidence})=>({id,error,evidence}))));
});
