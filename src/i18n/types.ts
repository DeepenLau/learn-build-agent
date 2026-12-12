import type { CourseId } from '@/lib/lessons/types';

export interface CourseTranslation {
  title: string;
  summary: string;
  catalogIntro: string;
}

export interface ChapterTranslation {
  title: string;
  goal: string;
}

export interface PredictTranslation {
  q: string;
  options: string[];
  reveal: string;
}

export interface LessonTranslation {
  chapter: string;
  title: string;
  goal: string;
  body: string[];
  task: string[];
  hints: string[];
  predict?: PredictTranslation;
  /** Parallel array matching `lesson.api[i][1]` descriptions. */
  api: string[];
  after: string;
  tryNext: string;
  modelTipWhy?: string;
  /** Parallel array matching `lesson.checks[i].label`. */
  checks: string[];
}

export interface ProvidedOverlay {
  extras?: Record<string, string>;
  sim?: Record<string, string>;
  fieldsDesc?: string;
  sinceFormat?: string;
}

export interface LessonLocaleOverlay {
  courses: Record<CourseId, CourseTranslation>;
  chapters: Record<CourseId, Record<string, ChapterTranslation>>;
  lessons: Record<CourseId, Record<string, LessonTranslation>>;
  provided?: Partial<Record<CourseId, ProvidedOverlay>>;
  codeComments?: Record<string, string>;
}

/** Compact per-lesson title/chapter map passed to client workspace for progress dots and prev/next labels. */
export interface LessonNavItem {
  id: string;
  num: string;
  chapter: string;
  title: string;
}
