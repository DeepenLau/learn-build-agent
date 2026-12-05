import type { UnifiedDiffRow } from '../code-view/diff';
import type { KnowledgeCodeLocation } from './knowledge-map';
import type { LessonProgressStatus } from './progress-v2';

export const FIRST_MAIN_LESSON_ID = 'first-model-request';

export interface CurriculumLessonSummary {
  id: string;
  title: string;
  stage: string;
  stageKey: string;
  order: number;
  /** 1..108 for mainline lessons; null for optional E0 lessons. */
  mainNumber: number | null;
  /** Display sequence string such as '01', '11', 'E0·1'. */
  seq: string;
  optional: boolean;
  /** True for lessons on the core path; mainline lessons that are not core are 进阶课. */
  core: boolean;
  challenge: boolean;
  diagnostic: boolean;
  primaryFile: string;
  changedFiles: string[];
  legacyTopics: string[];
}

export interface CurriculumStageSummary {
  id: string;
  title: string;
  optional: boolean;
  count: number;
  firstLessonId: string;
  /** Experience stage query parameter (S1..S10). E0 previews S1. */
  expStage: string;
  milestone: string;
  unlockFiles: string;
  totalFilesAtEnd: number;
}

export interface CurriculumCatalog {
  requiredTotal: number;
  optionalTotal: number;
  stages: CurriculumStageSummary[];
  lessons: CurriculumLessonSummary[];
}

export type CurriculumFilterMode =
  | 'all'
  | 'remaining'
  | 'dialog-completed'
  | 'passed'
  | 'challenge'
  | 'core'
  | 'optional';

export interface CurriculumFilterOptions {
  filter: CurriculumFilterMode;
  query: string;
}

export interface KnowledgeMappedLessonSummary {
  id: string;
  title: string;
  stage: string;
  optional: boolean;
  starterVersion: string;
  referenceVersion: string;
  checksVersion: string;
  entry: string;
  code: KnowledgeCodeLocation[];
}

export interface KnowledgeMapRowSummary {
  id: string;
  chapterId: string;
  title: string;
  category: string;
  positions: string[];
  requirement: string;
  published: boolean;
  lessons: KnowledgeMappedLessonSummary[];
}

export interface KnowledgeMapChapterSummary {
  id: string;
  title: string;
  total: number;
  published: number;
}

export interface KnowledgeMapCatalog {
  total: number;
  counts: {
    all: number;
    main: number;
    mainAndElective: number;
    optional: number;
    elective: number;
    published: number;
  };
  chapters: KnowledgeMapChapterSummary[];
  rows: KnowledgeMapRowSummary[];
}

export type KnowledgeMapCategoryFilter =
  | 'all'
  | '主线'
  | '主线＋选修'
  | '选做'
  | '选修'
  | 'published';

export interface KnowledgeMapFilterOptions {
  category: KnowledgeMapCategoryFilter;
  chapterId: string;
  query: string;
}

export interface HeroTraceStep {
  seq: number;
  name: string;
  ms: string;
  line: number;
}

export interface HeroWorkbenchSlice {
  key: 's1' | 's2' | 's4';
  lessonId: string;
  badge: string;
  tabLabelDesktop: string;
  tabLabelMobile: string;
  prompt: string;
  intents: string[];
  replyTitle: string;
  replyNote: string;
  file: string;
  additions: number;
  deletions: number;
  defaultFocusLine: number;
  faultFocusLine: number;
  totalMs: string;
  checksText: string;
  mobPatchLabel: string;
  mobCheckLabel: string;
  normalLabel: string;
  faultLabel: string;
  normalAnswer: string;
  faultAnswer: string;
  normalTraces: HeroTraceStep[];
  faultTraces: HeroTraceStep[];
  diffRows: UnifiedDiffRow[];
}

export interface ArchiveChapterSummary {
  id: string;
  title: string;
  totalCount: number;
  publishedCount: number;
  firstLessonId: string;
  lastLessonId: string;
  mappedPositions: string[];
  lessons: {
    id: string;
    title: string;
    published: boolean;
  }[];
}

export interface ResumeLessonInfo {
  id: string;
  title: string;
  stage: string;
  seq: string;
  mainNumber: number | null;
  optional: boolean;
}

export function resolveProjectEntryHref(
  lastLessonId: string | null | undefined,
  validIds?: ReadonlySet<string>,
): string {
  const candidate = typeof lastLessonId === 'string' ? lastLessonId.trim() : '';
  if (!candidate) return `/project/${FIRST_MAIN_LESSON_ID}`;
  if (validIds && !validIds.has(candidate)) {
    return `/project/${FIRST_MAIN_LESSON_ID}`;
  }
  return `/project/${candidate}`;
}

export function resolveResumeLessonMeta(
  lastLessonId: string | null | undefined,
  lessons: readonly CurriculumLessonSummary[],
): ResumeLessonInfo {
  const candidate = typeof lastLessonId === 'string' ? lastLessonId.trim() : '';
  const found =
    (candidate ? lessons.find(lesson => lesson.id === candidate) : undefined) ??
    lessons.find(lesson => lesson.id === FIRST_MAIN_LESSON_ID) ??
    lessons[0];

  if (!found) {
    return {
      id: FIRST_MAIN_LESSON_ID,
      title: '发出一次模型请求',
      stage: 'S1',
      seq: '01',
      mainNumber: 1,
      optional: false,
    };
  }

  return {
    id: found.id,
    title: found.title,
    stage: found.stageKey,
    seq: found.seq,
    mainNumber: found.mainNumber,
    optional: found.optional,
  };
}

export function filterCurriculumLessons(
  lessons: readonly CurriculumLessonSummary[],
  statusByLessonId: Readonly<Record<string, LessonProgressStatus>>,
  options: CurriculumFilterOptions,
): CurriculumLessonSummary[] {
  const rawQuery = options.query.trim();
  const needle = rawQuery.toLocaleLowerCase();
  const exactLegacyId = /^\d+\.\d+$/.test(rawQuery);

  return lessons.filter(lesson => {
    const status = statusByLessonId[lesson.id] ?? 'unstarted';
    if (options.filter === 'remaining' && (status === 'passed' || lesson.optional)) return false;
    if (options.filter === 'dialog-completed' && status !== 'dialog-completed') return false;
    if (options.filter === 'passed' && status !== 'passed') return false;
    if (options.filter === 'challenge' && !lesson.challenge) return false;
    if (options.filter === 'core' && !lesson.core) return false;
    if (options.filter === 'optional' && !lesson.optional) return false;

    if (!needle) return true;
    if (exactLegacyId) {
      return lesson.legacyTopics.includes(rawQuery);
    }

    const haystack = [
      lesson.seq,
      lesson.stageKey,
      lesson.id,
      lesson.title,
      lesson.primaryFile,
      ...lesson.changedFiles,
      ...lesson.legacyTopics,
    ]
      .join(' ')
      .toLocaleLowerCase();
    return haystack.includes(needle);
  });
}

export function filterKnowledgeMapRows(
  rows: readonly KnowledgeMapRowSummary[],
  options: KnowledgeMapFilterOptions,
): KnowledgeMapRowSummary[] {
  const rawQuery = options.query.trim();
  const needle = rawQuery.toLocaleLowerCase();
  const exactNumeric = /^\d+\.\d+$/.test(rawQuery);

  return rows.filter(row => {
    if (options.chapterId !== 'all' && row.chapterId !== options.chapterId) return false;
    if (options.category === 'published') {
      if (!row.published) return false;
    } else if (options.category !== 'all' && row.category !== options.category) {
      return false;
    }

    if (!needle) return true;
    if (exactNumeric) return row.id === rawQuery;

    return [
      row.id,
      row.title,
      row.requirement,
      ...row.positions,
      ...row.lessons.map(lesson => `${lesson.stage} ${lesson.title} ${lesson.id}`),
    ].some(value => value.toLocaleLowerCase().includes(needle));
  });
}
