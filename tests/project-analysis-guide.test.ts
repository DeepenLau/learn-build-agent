import assert from 'node:assert/strict';
import test from 'node:test';
import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { ProjectProgressStore } from '../src/lib/project-course/progress';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { collectLessonCodeAnchors, isConversationalLesson, referenceCode, resolveCodeAnchor } from '../src/lib/project-course/guide';

test('analysis challenge checks actual artifacts, keeps the whole plan, and persists source and failure evidence', async () => {
  const lesson = getProjectLesson('bounded-analysis-challenge'); assert.ok(lesson);
  const report = await runProjectChecks(lesson, { project: lesson.reference, revision: 2 });
  assert.equal(report.status, 'passed', JSON.stringify(report.rows.filter(row => !row.passed)));
  assert.ok(report.rows.length >= 15);
  const events = report.rows.flatMap(row => row.events ?? []);
  for (const kind of ['analysis-start','analysis-log','analysis-result']) assert.ok(events.some(event => event.kind === kind));
  const storage = new Map<string,string>();
  const access = () => ({getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>{storage.set(key,value);}});
  const progress = new ProjectProgressStore(access); await progress.load(); assert.equal(await progress.recordCheck(report), true, progress.getSnapshot().error ?? 'save');
  const reloaded = new ProjectProgressStore(access); await reloaded.load();
  const restored = reloaded.getSnapshot().record.checks[lesson.id];
  assert.equal(restored.status,'passed');
  assert.deepEqual(JSON.parse(JSON.stringify(restored.rows.flatMap(row=>row.events??[]))),JSON.parse(JSON.stringify(events)));
  assert.deepEqual(reloaded.getSnapshot().record.readings,[]);assert.deepEqual(reloaded.getSnapshot().record.references,[]);
  for (const failure of ['stopped','infrastructure'] as const) {
    const failed = await runProjectChecks(lesson,{project:lesson.reference,revision:2},{execute:async()=>({status:failure==='stopped'?'stopped':'failed',logs:[],elapsedMs:0,errorKind:failure==='infrastructure'?'infrastructure':undefined})});
    assert.equal(failed.rows.length, report.rows.length); assert.equal(failed.rows.some(row=>row.passed),false);
  }
});

test('analysis lessons expose accurate source ranges and accept equivalent dispatch while rejecting fixed answers', async () => {
  const lesson = getProjectLesson('bounded-analysis-contract'); assert.ok(lesson);
  if(isConversationalLesson(lesson)) for (const anchor of collectLessonCodeAnchors(lesson.conversation)) assert.equal(resolveCodeAnchor(lesson,anchor).ok,true);
  else for (const block of lesson.blocks) if(block.kind==='code') assert.ok(referenceCode(lesson,block));
  const equivalent={...lesson.reference,files:{...lesson.reference.files,'src/analysis-tool.ts':lesson.reference.files['src/analysis-tool.ts'].replaceAll('expected','calculated')}};
  assert.equal((await runProjectChecks(lesson,{project:equivalent,revision:1})).status,'passed');
  const fake={...lesson.reference,files:{...lesson.reference.files,'src/main.ts':'export function run() { console.log("analysis-result passed"); return {facts:[],errors:[]}; }'}};
  assert.equal((await runProjectChecks(lesson,{project:fake,revision:2})).status,'failed');
  const result=await executeSandbox({project:lesson.reference,input:lesson.input,budget:{timeMs:5000}},{simulatedModel:simulateProjectModel});
  assert.equal(result.status,'completed',result.error);assert.deepEqual(result.value,lesson.sampleResult);
});
