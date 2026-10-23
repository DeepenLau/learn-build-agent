import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';

async function main(){
 const phase=process.argv[2];
 const root=process.env.COURSE_ROOT??'/Users/deepen/.codex/worktrees/project-course-integration/learn-build-agent';
 const {runProjectEvaluation,replayProjectEvaluation}=await import(root+'/src/lib/project-course/evaluation.ts');
 const {createEvaluationReplay}=await import(root+'/src/lib/project-course/evaluation-engine.ts');
 const {EvaluationHistory,readEvaluationReport,evaluationHistoryKey}=await import(root+'/src/lib/project-course/evaluation-history.ts');
 const prefix=process.env.COURSE_EVIDENCE_PREFIX??'/tmp/project-course-26-alternative-';
 const evidence=root+'/.scratch/project-course-refactor/evidence/';
 const personal=readEvaluationReport(JSON.parse(await readFile(evidence+'26-browser-personal.json','utf8')));
 const original=readEvaluationReport(JSON.parse(await readFile(evidence+'26-browser-replay.json','utf8')));
 const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
 const storage={getItem:async(key:string)=>{assert.equal(key,evaluationHistoryKey);try{return await readFile(prefix+'history.json','utf8');}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return null;throw error;}},setItem:async(key:string,value:string)=>{assert.equal(key,evaluationHistoryKey);await writeFile(prefix+'history.json',value);}};
 const history=new EvaluationHistory(storage);await history.load();assert.equal(history.getSnapshot().status,'saved');
 const identity=(report:any,expected:any)=>{
  assert.equal(report.planDigest,expected.planDigest);assert.equal(JSON.stringify(report.plan),JSON.stringify(expected.plan));
  assert.equal(report.rows.length,12);assert.equal(report.runs.length,12);
  assert.deepEqual(report.sources.map((s:any)=>s.sourceDigest),expected.sources.map((s:any)=>s.sourceDigest));
  assert.deepEqual(report.sources.map((s:any)=>s.project),expected.sources.map((s:any)=>s.project));
  assert.equal(report.rules.sourceDigest,expected.rules.sourceDigest);assert.deepEqual(report.rules.project,expected.rules.project);
 };
 const expectedPasses=[true,true,true,false,true,true,true,true,true,true,true,true];
 const expectedOutcomes=['success','success','success','failed','partial','success','success','success','success','partial','partial','success'];
 const result=(report:any)=>{
  if(process.env.EXPECT_COMPATIBLE!=='0'){assert.deepEqual(report.rows.map((row:any)=>row.passed),expectedPasses);assert.deepEqual(report.rows.map((row:any)=>row.outcome),expectedOutcomes);}
  return {matchesExpected:JSON.stringify(report.rows.map((row:any)=>row.passed))===JSON.stringify(expectedPasses)&&JSON.stringify(report.rows.map((row:any)=>row.outcome))===JSON.stringify(expectedOutcomes),id:report.id,status:report.status,planDigest:report.planDigest,sourceDigests:report.sources.map((s:any)=>s.sourceDigest),samples:report.plan.samples.map((s:any)=>s.id),rowCount:report.rows.length,passed:report.sources.map((s:any)=>report.rows.filter((r:any)=>r.candidate===s.label&&r.passed).length),taskSuccess:report.sources.map((s:any)=>report.rows.filter((r:any)=>r.candidate===s.label&&r.outcome==='success').length),rows:report.rows.map((r:any)=>({candidate:r.candidate,sampleId:r.sampleId,passed:r.passed,outcome:r.outcome}))};
 };
 const summary:any={phase,pid:process.pid,node:process.version};
 if(phase==='save'){
  assert.equal(history.getSnapshot().reports.length,0);
  assert.equal(await history.save(personal),true);assert.equal(await history.save(original),true);
  await writeFile(prefix+'saved-inputs.json',JSON.stringify({personal,original}));
  const fresh=await replayProjectEvaluation(personal,3,personal.sources[1].project);
  await writeFile(prefix+'fresh-personal.json',JSON.stringify(fresh,null,2));identity(fresh,personal);summary.personal=result(fresh);assert.equal(await history.save(fresh),true);
  summary.originalSavedIds=[personal.id,original.id];summary.historySha256=sha((await storage.getItem(evaluationHistoryKey))!);
  await writeFile(prefix+'fresh-personal.json',JSON.stringify(fresh,null,2));
 }else if(phase==='replay'){
  const saved=JSON.parse(await readFile(prefix+'saved-inputs.json','utf8'));
  const before=(await storage.getItem(evaluationHistoryKey))!;
  const savedOriginal=history.getSnapshot().reports.find(r=>r.id===saved.original.id)!;
  const savedPersonal=history.getSnapshot().reports.find(r=>r.id===saved.personal.id)!;
  assert.deepEqual(savedOriginal,saved.original);assert.deepEqual(savedPersonal,saved.personal);
  assert.equal((await storage.getItem(evaluationHistoryKey)),before,'load must not rewrite stored bytes');
  summary.loadedHistorySha256=sha(before);summary.exactOriginalReportsReloaded=true;
  const replay=await replayProjectEvaluation(savedOriginal,3,savedOriginal.sources[1].project);
  identity(replay,savedOriginal);summary.replay=result(replay);assert.equal(await history.save(replay),true);
  await writeFile(prefix+'replayed.json',JSON.stringify(replay,null,2));
  const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;let publishes=0;let abortedAt=0;
  const stopped=await runProjectEvaluation({rules:savedOriginal.rules.project,candidates:savedOriginal.sources.map(({label,project})=>({label,project})),frozenPlan:savedOriginal.plan,textPreviewSamples:createEvaluationReplay(savedOriginal,3).textPreviewSamples},{signal:controller.signal,onProgress:r=>{publishes++;assert.equal(r.rows.length,12);assert.equal(r.runs.length,12);assert.equal(r.planDigest,savedOriginal.planDigest);if(publishes===1)timer=setTimeout(()=>{abortedAt=Date.now();controller.abort();},5);}});
  if(timer)clearTimeout(timer);
  identity(stopped,savedOriginal);assert.equal(stopped.status,'stopped');assert.ok(abortedAt>0);
  assert.ok(stopped.rows.some(r=>r.outcome==='cancelled'));assert.ok(stopped.rows.some(r=>r.outcome==='skipped'));
  assert.ok(stopped.rows.every(r=>!r.passed));assert.ok(stopped.rows.every(r=>['failed','cancelled','skipped'].includes(r.outcome)));
  assert.equal(await history.save(stopped),true);await writeFile(prefix+'cancelled.json',JSON.stringify(stopped,null,2));
  summary.cancelled={id:stopped.id,rows:stopped.rows.length,passed:stopped.rows.filter(r=>r.passed).length,failed:stopped.rows.filter(r=>r.outcome==='failed').length,cancelled:stopped.rows.filter(r=>r.outcome==='cancelled').length,skipped:stopped.rows.filter(r=>r.outcome==='skipped').length,publishes,planDigest:stopped.planDigest};
  summary.savedHistorySha256=sha((await storage.getItem(evaluationHistoryKey))!);
 }else if(phase==='verify-reload'){
  const saved=JSON.parse(await readFile(prefix+'saved-inputs.json','utf8'));
  const replayed=JSON.parse(await readFile(prefix+'replayed.json','utf8'));
  const stopped=JSON.parse(await readFile(prefix+'cancelled.json','utf8'));
  for(const report of [saved.personal,saved.original,replayed,stopped])assert.deepEqual(history.getSnapshot().reports.find(r=>r.id===report.id),report);
  summary.reports=history.getSnapshot().reports.length;assert.equal(summary.reports,5);
  summary.exactOriginalAndNewReportsReloaded=true;summary.historySha256=sha((await storage.getItem(evaluationHistoryKey))!);
  const resumed=await replayProjectEvaluation(stopped,stopped.rows.findIndex((row:any)=>row.outcome==='cancelled'),saved.original.sources[1].project);identity(resumed,saved.original);summary.replayedAfterCancel=result(resumed);await writeFile(prefix+'replayed-after-cancel.json',JSON.stringify(resumed,null,2));
 }else throw new Error('unknown phase');
 await writeFile(prefix+phase+'-summary.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
