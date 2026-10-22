import assert from 'node:assert/strict';
import test from 'node:test';
import { getProjectLesson } from '../src/lib/project-course/lessons';
import { runProjectChecks } from '../src/lib/project-course/guide-checks';
import { ProjectProgressStore } from '../src/lib/project-course/progress';
test('repair course checks accept a real correction and retain actual bound before/after evidence after reload',async()=>{
 const lesson=getProjectLesson('analysis-repair-challenge');assert.ok(lesson);
 const report=await runProjectChecks(lesson,{project:lesson.reference,revision:1});
 assert.equal(report.status,'passed',JSON.stringify(report.rows.filter(row=>!row.passed)));assert.ok(report.rows.length>=12);
 const storage=new Map<string,string>();const access=()=>({getItem:(key:string)=>storage.get(key)??null,setItem:(key:string,value:string)=>{storage.set(key,value);}});
 const store=new ProjectProgressStore(access);await store.load();assert.equal(await store.recordCheck(report),true,store.getSnapshot().error??'save');
 const restored=new ProjectProgressStore(access);await restored.load();assert.equal(restored.getSnapshot().record.checks[lesson.id].status,'passed');
 assert.deepEqual(JSON.parse(JSON.stringify(restored.getSnapshot().record.checks[lesson.id].rows)),JSON.parse(JSON.stringify(report.rows)));
 assert.equal((await runProjectChecks(lesson,{project:lesson.starter,revision:2})).status,'failed');
 const equivalent={...lesson.reference,files:{...lesson.reference.files,'src/analysis-patch.ts':lesson.reference.files['src/analysis-patch.ts'].replaceAll('offset','position')}};
 assert.equal((await runProjectChecks(lesson,{project:equivalent,revision:3})).status,'passed');
 const forged={...lesson.reference,files:{...lesson.reference.files,'src/main.ts':'export function run(){console.log("repair passed");return{answer:"已修好",facts:[],errors:[]};}'}};
 assert.equal((await runProjectChecks(lesson,{project:forged,revision:4})).status,'failed');
 for(const failure of ['stopped','infrastructure'] as const){const failed=await runProjectChecks(lesson,{project:lesson.reference,revision:5},{execute:async()=>({status:failure==='stopped'?'stopped':'failed',logs:[],elapsedMs:0,errorKind:failure==='infrastructure'?'infrastructure':undefined})});assert.equal(failed.rows.length,report.rows.length);assert.equal(failed.rows.some(row=>row.passed),false);}
});
