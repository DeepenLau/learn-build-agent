import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FIRST_MAIN_LESSON_ID,
  buildArchiveChaptersSummary,
  buildCurriculumCatalog,
  buildHeroWorkbenchSlices,
  buildKnowledgeMapCatalog,
  filterCurriculumLessons,
  filterKnowledgeMapRows,
  resolveProjectEntryHref,
  resolveResumeLessonMeta,
} from '../src/lib/project-course/site-data';
import type { LessonProgressStatus } from '../src/lib/project-course/progress-v2';

test('resolveProjectEntryHref routes deterministically to last valid lesson or first mainline lesson', () => {
  const catalog = buildCurriculumCatalog();
  const validIds = new Set(catalog.lessons.map(lesson => lesson.id));

  assert.equal(resolveProjectEntryHref(null, validIds), `/project/${FIRST_MAIN_LESSON_ID}`);
  assert.equal(resolveProjectEntryHref(undefined, validIds), `/project/${FIRST_MAIN_LESSON_ID}`);
  assert.equal(resolveProjectEntryHref('nonexistent-lesson', validIds), `/project/${FIRST_MAIN_LESSON_ID}`);
  assert.equal(resolveProjectEntryHref('validate-sales-call', validIds), '/project/validate-sales-call');
  assert.equal(resolveProjectEntryHref('configure-openai', validIds), '/project/configure-openai');

  const resume = resolveResumeLessonMeta('validate-sales-call', catalog.lessons);
  assert.equal(resume.id, 'validate-sales-call');
  assert.equal(resume.stage, 'S2');
  assert.equal(resume.mainNumber, 11);

  const fallback = resolveResumeLessonMeta('removed-id', catalog.lessons);
  assert.equal(fallback.id, FIRST_MAIN_LESSON_ID);
  assert.equal(fallback.stage, 'S1');
  assert.equal(fallback.mainNumber, 1);
});

test('buildCurriculumCatalog preserves 108 required lessons, 2 optional E0 lessons, and supports multi-criteria filtering', () => {
  const catalog = buildCurriculumCatalog();
  assert.equal(catalog.requiredTotal, 108);
  assert.equal(catalog.optionalTotal, 2);
  assert.equal(catalog.lessons.length, 110);
  assert.equal(catalog.stages.length, 11);
  assert.deepEqual(
    catalog.stages.map(stage => stage.id),
    ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10', 'E0'],
  );

  const statuses: Record<string, LessonProgressStatus> = {
    'first-model-request': 'passed',
    'validate-sales-call': 'dialog-completed',
    'configure-openai': 'passed',
  };

  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'all', query: '' }).length, 110);
  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'passed', query: '' }).length, 2);
  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'dialog-completed', query: '' }).length, 1);
  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'remaining', query: '' }).length, 107);
  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'optional', query: '' }).length, 2);
  assert.equal(filterCurriculumLessons(catalog.lessons, statuses, { filter: 'challenge', query: '' }).length, 22);

  // Exact legacy topic ID lookup works in curriculum search too
  const byLegacyId = filterCurriculumLessons(catalog.lessons, statuses, { filter: 'all', query: '0.8' });
  assert.deepEqual(byLegacyId.map(lesson => lesson.id), ['stream-text', 'stream-interruption']);
});

test('buildKnowledgeMapCatalog keeps all 208 original topics, 17 chapters, and category filters without mutating state', () => {
  const km = buildKnowledgeMapCatalog();
  assert.equal(km.total, 208);
  assert.equal(km.chapters.length, 17);
  assert.deepEqual(km.counts, {
    all: 208,
    main: 154,
    mainAndElective: 9,
    optional: 2,
    elective: 43,
    published: 64,
  });

  assert.equal(filterKnowledgeMapRows(km.rows, { category: 'all', chapterId: 'all', query: '' }).length, 208);
  assert.equal(filterKnowledgeMapRows(km.rows, { category: '主线', chapterId: 'all', query: '' }).length, 154);
  assert.equal(filterKnowledgeMapRows(km.rows, { category: '主线＋选修', chapterId: 'all', query: '' }).length, 9);
  assert.equal(filterKnowledgeMapRows(km.rows, { category: '选做', chapterId: 'all', query: '' }).length, 2);
  assert.equal(filterKnowledgeMapRows(km.rows, { category: '选修', chapterId: 'all', query: '' }).length, 43);
  assert.equal(filterKnowledgeMapRows(km.rows, { category: 'published', chapterId: 'all', query: '' }).length, 64);

  const exact = filterKnowledgeMapRows(km.rows, { category: 'all', chapterId: 'all', query: '0.8' });
  assert.equal(exact.length, 1);
  assert.equal(exact[0].id, '0.8');
  assert.equal(exact[0].published, true);
  assert.deepEqual(exact[0].lessons.map(lesson => lesson.id), ['stream-text', 'stream-interruption']);
  assert.ok(exact[0].lessons[0].code.length > 0);
});

test('buildHeroWorkbenchSlices derives real Shiki-tokenized diffs and paired focus lines from live lessons', () => {
  const slices = buildHeroWorkbenchSlices();
  assert.deepEqual(slices.map(slice => slice.lessonId), [
    'first-model-request',
    'validate-sales-call',
    'deliver-approved-report',
  ]);

  for (const slice of slices) {
    assert.ok(slice.additions > 0, `${slice.lessonId} should have additions`);
    assert.ok(slice.diffRows.length > 0, `${slice.lessonId} should have diff rows`);
    assert.ok(
      slice.diffRows.some(row => row.kind !== 'hunk' && row.newLine === slice.defaultFocusLine),
      `${slice.lessonId} defaultFocusLine must exist in diffRows`,
    );
    assert.ok(
      slice.normalTraces.some(trace => trace.line === slice.defaultFocusLine),
      `${slice.lessonId} defaultFocusLine must pair with a normal trace step on frame 0`,
    );
    assert.ok(slice.faultTraces.length > 0);
  }
});

test('buildArchiveChaptersSummary separates published chapters 0-4 from planned chapters 5-16 with real stage mappings', () => {
  const summary = buildArchiveChaptersSummary();
  assert.equal(summary.length, 17);
  assert.equal(summary.filter(ch => ch.publishedCount > 0).length, 5);
  assert.equal(summary.reduce((sum, ch) => sum + ch.publishedCount, 0), 64);
  assert.equal(summary.reduce((sum, ch) => sum + ch.totalCount, 0), 208);

  const ch0 = summary[0];
  assert.equal(ch0.id, '0');
  assert.equal(ch0.publishedCount, 13);
  assert.equal(ch0.firstLessonId, '0.1');

  const ch5 = summary[5];
  assert.equal(ch5.id, '5');
  assert.equal(ch5.publishedCount, 0);
  assert.ok(ch5.mappedPositions.length > 0);
});
