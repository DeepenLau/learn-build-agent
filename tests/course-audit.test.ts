import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { chapters, publishedLessons } from '../src/lib/course/catalog';
import { inspectCourse } from '../scripts/course-audit';

const outline = readFileSync('docs/course-outline.md', 'utf8');
test('maintainer audit accepts the exact published course and reports malformed lessons by ID', () => {
  assert.deepEqual(inspectCourse(chapters, publishedLessons, outline), []);
  const damaged = structuredClone(publishedLessons);
  damaged['1.7'].version = '';
  damaged['1.7'].exercise!.checks[1].id = damaged['1.7'].exercise!.checks[0].id;
  damaged['1.7'].sections[0].paragraphs.push('[失效引用](/lessons/99.9)');
  const issues = inspectCourse(chapters, damaged, outline);
  assert.ok(issues.some(issue => issue.id === '1.7' && issue.message.includes('版本')));
  assert.ok(issues.some(issue => issue.id === '1.7' && issue.message.includes('检查标识')));
  assert.ok(issues.some(issue => issue.id === '1.7' && issue.message.includes('99.9')));
});
