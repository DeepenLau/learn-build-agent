import assert from 'node:assert/strict';
import test from 'node:test';
import { knowledgeMap, getKnowledgeMapping, type KnowledgeCodeLocation } from '../src/lib/project-course/knowledge-map';
import { lessons } from '../src/lib/course/catalog';
import { projectLessons } from '../src/lib/project-course/lessons';
import { getSnapshotProject, type ProjectLesson } from '../src/lib/project-course/guide';
import { readFile } from 'node:fs/promises';

function sliceSnapshotLines(lesson: ProjectLesson, location: KnowledgeCodeLocation): string {
  const snapshot = getSnapshotProject(lesson, location.version);
  assert.ok(snapshot, `missing snapshot ${location.version} for ${lesson.id}`);
  const code = snapshot.files[location.file];
  assert.ok(code, `missing file ${location.file} for ${lesson.id}`);
  const lines = code.split('\n');
  assert.ok(location.startLine >= 1 && location.endLine >= location.startLine && location.endLine <= lines.length);
  return lines.slice(location.startLine - 1, location.endLine).join('\n');
}

test('every original lesson keeps its declared scope without inventing a new course binding', () => {
  assert.equal(knowledgeMap.length, 208);
  assert.equal(new Set(knowledgeMap.map(row => row.id)).size, 208);
  assert.deepEqual(knowledgeMap.map(row => row.id).sort(), lessons.map(lesson => lesson.id).sort());
  const counts: Record<string, number> = {};
  for (const row of knowledgeMap) counts[row.category] = (counts[row.category] ?? 0) + 1;
  assert.deepEqual(counts, { '主线': 154, '选做': 2, '主线＋选修': 9, '选修': 43 });
  assert.equal(getKnowledgeMapping('unknown'), undefined);
  assert.deepEqual(getKnowledgeMapping('7.1')!.lessons, []);
  assert.deepEqual(getKnowledgeMapping('7.1')!.positions, ['E3']);
});

test('the published mapping data retains each specification row verbatim', async () => {
  const spec = await readFile(new URL('../.scratch/project-course-refactor/knowledge-map.md', import.meta.url), 'utf8');
  for (const row of knowledgeMap) {
    assert.ok(spec.includes(`| ${row.id} | ${row.title} | ${row.positions.join('、')} · ${row.category} | ${row.requirement} |`), row.id);
  }
});

test('new locations include the actual lesson, source references and current behavior rule versions', () => {
  const row = getKnowledgeMapping('0.10')!;
  assert.equal(row.category, '选做');
  assert.deepEqual(row.lessons.map(lesson => lesson.id), ['configure-openai']);
  const location = row.lessons[0], lesson = projectLessons.find(lesson => lesson.id === location.id)!;
  assert.equal(location.check, lesson.check);
  assert.equal(location.checksVersion, lesson.checksVersion);
  assert.ok(location.code.length > 0);
  for (const block of location.code) assert.ok(sliceSnapshotLines(lesson, block));
  assert.equal(location.referenceVersion, lesson.reference.version);
});

test('the first exercise and approval topics point to the lessons that actually teach and check them',()=>{
 assert.ok(getKnowledgeMapping('0.3')!.lessons.some(lesson=>lesson.id==='first-model-request'));
 assert.ok(getKnowledgeMapping('0.3')!.lessons.some(lesson=>lesson.id==='structured-answer-challenge'));
 assert.ok(getKnowledgeMapping('11.2')!.lessons.some(lesson=>lesson.id==='request-report-approval'));
 assert.ok(!getKnowledgeMapping('11.2')!.lessons.some(lesson=>lesson.id==='generate-sales-report'));
 assert.ok(getKnowledgeMapping('11.3')!.lessons.some(lesson=>lesson.id==='review-report-version'));
 assert.ok(!getKnowledgeMapping('11.3')!.lessons.some(lesson=>lesson.id==='verify-report-facts'));
});

test('all mainline bindings resolve real snippets and checks, with only the unregistered graduation topics pending',()=>{
 const pending:string[]=[];
 for(const topic of knowledgeMap){
  const mapping=getKnowledgeMapping(topic.id)!;
  if(topic.category.includes('主线')&&!mapping.lessons.length)pending.push(topic.id);
  for(const target of mapping.lessons){
   const lesson=projectLessons.find(item=>item.id===target.id)!;
   assert.ok(lesson.conversation,target.id);
   assert.ok(lesson.reference.files[target.entry],target.id);
   for(const block of target.code)assert.ok(sliceSnapshotLines(lesson,block),topic.id+' '+target.id);
  }
 }
 if(projectLessons.some(lesson=>lesson.stage==='S10'))assert.deepEqual(pending,[]);
 else assert.deepEqual(pending,['16.8','16.10','16.12']);
});
