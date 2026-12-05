import assert from 'node:assert/strict';
import test from 'node:test';
import { projectLessons } from '../src/lib/project-course/lessons';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import { CORE_LESSON_IDS, isCoreLesson } from '../src/lib/project-course/tracks';
import { readProjectProgressV2, summarizeProjectProgress, toLessonProgressMeta } from '../src/lib/project-course/progress-v2';
import { getLessonNeighborNavigation } from '../src/lib/project-course/workspace-helpers';

test('core path lists existing mainline lessons once, in every stage', () => {
  const mainline = new Map(projectLessons.filter(lesson => !lesson.optional).map(lesson => [lesson.id, lesson]));
  assert.equal(new Set(CORE_LESSON_IDS).size, CORE_LESSON_IDS.length);
  for (const id of CORE_LESSON_IDS) assert.ok(mainline.has(id), `核心清单里的 ${id} 不是主线课时`);
  const stages = new Set([...mainline.values()].map(lesson => lesson.stage));
  const coreStages = new Set(CORE_LESSON_IDS.map(id => mainline.get(id)!.stage));
  assert.deepEqual([...coreStages].sort(), [...stages].sort());
});

test('next and previous from a core lesson stay on the core path', () => {
  const core = projectNavigation.filter(item => item.core);
  for (let i = 0; i < core.length; i++) {
    const neighbors = getLessonNeighborNavigation(projectNavigation, core[i].id);
    assert.equal(neighbors.next?.id ?? null, core[i + 1]?.id ?? neighbors.next?.id ?? null);
    if (i > 0) assert.equal(neighbors.prev?.id, core[i - 1].id);
  }
});

test('next from an advanced lesson is the following lesson in order', () => {
  const index = projectNavigation.findIndex(item => !item.core && !item.optional);
  const neighbors = getLessonNeighborNavigation(projectNavigation, projectNavigation[index].id);
  assert.equal(neighbors.next?.id, projectNavigation[index + 1].id);
  assert.equal(neighbors.skippedAdvanced, 0);
  assert.equal(isCoreLesson(projectNavigation[index].id), false);
});

test('core and advanced lessons are counted separately and add up to the mainline', () => {
  const summary = summarizeProjectProgress(projectLessons.map(toLessonProgressMeta), readProjectProgressV2({ schema: 2, lastLessonId: null, completedDialogs: {}, checks: {} }));
  assert.equal(summary.coreTotal, CORE_LESSON_IDS.length);
  assert.equal(summary.coreTotal + summary.advancedTotal, summary.requiredTotal);
  assert.equal(summary.coreUnstartedCount, summary.coreTotal);
});
