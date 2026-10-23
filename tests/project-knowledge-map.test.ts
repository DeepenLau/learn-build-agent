import assert from 'node:assert/strict';
import test from 'node:test';
import { knowledgeMap, getKnowledgeMapping } from '../src/lib/project-course/knowledge-map';
import { lessons } from '../src/lib/course/catalog';
import { projectLessons } from '../src/lib/project-course/lessons';
import { referenceCode } from '../src/lib/project-course/guide';
import { readFile } from 'node:fs/promises';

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
  for (const block of location.code) assert.ok(referenceCode(lesson, block));
  assert.equal(location.referenceVersion, lesson.reference.version);
});
