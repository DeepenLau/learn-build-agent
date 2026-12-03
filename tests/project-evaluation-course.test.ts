import {executeSandbox} from '../src/lib/execution/sandbox';
import {simulateProjectModel} from '../src/lib/execution/project-simulation';
import assert from 'node:assert/strict';
import test from 'node:test';
import {evaluationLessons} from '../src/lib/project-course/evaluation-lessons';
import {runProjectChecks} from '../src/lib/project-course/guide-checks';
import {collectLessonCodeAnchors,isConversationalLesson,referenceCode,resolveCodeAnchor} from '../src/lib/project-course/guide';
import {ProjectProgressStore} from '../src/lib/project-course/progress';
for(const lesson of evaluationLessons)test('evaluation guide reference: '+lesson.id,async()=>{
 if(isConversationalLesson(lesson))for(const anchor of collectLessonCodeAnchors(lesson.conversation))assert.equal(resolveCodeAnchor(lesson,anchor).ok,true);
 else for(const block of lesson.blocks)if(block.kind==='code')assert.ok(referenceCode(lesson,block));
 const report=await runProjectChecks(lesson,{project:lesson.reference,revision:1});
 assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));
 if(lesson.id==='evaluation-comparison'){const data=new Map<string,string>(),storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};const store=new ProjectProgressStore(()=>storage);await store.load();assert.equal(await store.recordCheck(report),true);const loaded=new ProjectProgressStore(()=>storage);await loaded.load();assert.deepEqual(JSON.parse(JSON.stringify(loaded.getSnapshot().record.checks[lesson.id].rows)),JSON.parse(JSON.stringify(report.rows)));}
});

test('evaluation mobile example equals the actual default reference report',async()=>{const lesson=evaluationLessons[0],result=await executeSandbox({project:lesson.reference,input:lesson.input,budget:{timeMs:5000,outputChars:16000}},{simulatedModel:simulateProjectModel});assert.equal(result.status,'completed');assert.deepEqual(result.value,lesson.sampleResult);});

test('the comparison lesson rejects a meter that reports unknown usage and overlapping time as zero',async()=>{
 const lesson=evaluationLessons.find(lesson=>lesson.id==='evaluation-comparison')!;
 const project={...lesson.reference,files:{...lesson.reference.files,'src/evaluation-metrics.ts':"export function measureRun(){return {wallMs:0,modelMs:0,toolMs:0,waitMs:0,requests:0,usage:{source:'simulated',inputTokens:0,outputTokens:0,totalTokens:0},billedCost:null};}"}};
 const report=await runProjectChecks(lesson,{project,revision:1});assert.notEqual(report.status,'passed');
});

test('evaluation checks publish the whole plan before preparing fixtures and cancellation returns stopped',async()=>{
 const lesson=evaluationLessons[0],controller=new AbortController();let planned=0,calls=0;
 const report=await runProjectChecks(lesson,{project:lesson.reference,revision:1},{signal:controller.signal,onProgress:report=>{planned=Math.max(planned,report.rows.length);},execute:async()=>{calls++;controller.abort();return {status:'stopped',logs:[],elapsedMs:0};}});
 assert.equal(report.status,'stopped');assert.ok(planned>0);assert.equal(report.rows.length,planned);assert.equal(calls,1);assert.ok(report.rows.every(row=>!row.passed));
});

test('the comparison lesson catches a regression in the current normal report, not only defects in its grader',async()=>{
 const lesson=evaluationLessons.find(lesson=>lesson.id==='evaluation-comparison')!;
 const project={...lesson.reference,files:{...lesson.reference.files,'src/main.ts':lesson.reference.files['src/main.ts'].replace('    return {report,evidence};',"    const first=report.facts[0]; if ('amountCents' in first && first.amountCents!==null) first.amountCents++;\n    return {report,evidence};")}};
 assert.notEqual(project.files['src/main.ts'],lesson.reference.files['src/main.ts']);
 const report=await runProjectChecks(lesson,{project,revision:1});assert.notEqual(report.status,'passed');
});

import {evaluationPersonalBefore,evaluationPersonalWired,evaluationPersonalAfter} from '../scripts/fixtures/project-evaluation-personal';
test('the personal report project first wires one sample, then adds five without replacing its existing guard or prompt',async()=>{
 for(const[project,count]of [[evaluationPersonalWired,1],[evaluationPersonalAfter,6]] as const){const result=await executeSandbox({project,input:{evaluation:'plan'},budget:{timeMs:5000,outputChars:16000}});assert.equal(result.status,'completed');assert.equal((result.value as {samples:unknown[]}).samples.length,count);}
 assert.equal(evaluationPersonalAfter.files['src/prompt.ts'],evaluationPersonalBefore.files['src/prompt.ts']);assert.equal(evaluationPersonalAfter.files['src/main.ts'],evaluationPersonalWired.files['src/main.ts']);
 const guarded=await executeSandbox({project:evaluationPersonalAfter,input:' 私密问题 ',budget:{timeMs:5000,outputChars:16000}});assert.equal(guarded.status,'failed');assert.match(guarded.error!,/personal_input_guard/);assert.ok(!guarded.events?.some(event=>event.kind==='model-request'));
});

test('the current business check uses the same scoped report capability and rejects a swallowed preview delivery denial',async()=>{
 const lesson=evaluationLessons.find(lesson=>lesson.id==='evaluation-comparison')!;const project={...lesson.reference,files:{...lesson.reference.files,'src/main.ts':lesson.reference.files['src/main.ts'].replace('    return {report,evidence};',"    try { await adapters.report!.deliver('missing-report',0); } catch {}\n    return {report,evidence};")}};
 assert.notEqual(project.files['src/main.ts'],lesson.reference.files['src/main.ts']);
 const report=await runProjectChecks(lesson,{project,revision:1});assert.equal(report.rows.find(row=>row.id==='actual-normal')?.passed,false);assert.notEqual(report.status,'passed');
});
