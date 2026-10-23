import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {replayProjectEvaluation} from '../src/lib/project-course/evaluation';
import {readEvaluationReport} from '../src/lib/project-course/evaluation-history';

test('replaying a saved text preview preserves its actual input and distinguishes original failure from repair',async()=>{
 const original=readEvaluationReport(JSON.parse(await readFile(new URL('../.scratch/project-course-refactor/evidence/26-browser-replay.json',import.meta.url),'utf8')));
 const before=JSON.stringify(original);
 const replay=await replayProjectEvaluation(original,3,original.sources[1].project);
 assert.equal(replay.planDigest,original.planDigest);
 assert.deepEqual(replay.plan,original.plan);
 assert.deepEqual(replay.sources.map(source=>source.sourceDigest),original.sources.map(source=>source.sourceDigest));
 assert.deepEqual(replay.sources.map(source=>source.project),original.sources.map(source=>source.project));
 assert.deepEqual(replay.rows.map(row=>row.passed),[true,true,true,false,true,true,true,true,true,true,true,true]);
 assert.deepEqual(replay.rows.map(row=>row.outcome),['success','success','success','failed','partial','success','success','success','success','partial','partial','success']);
 for(const index of [0,1,2,3,6,7,8,9])assert.equal(replay.runs[index].steps[0].input,original.runs[index].steps[0].input);
 assert.equal(JSON.stringify(original),before);
});
