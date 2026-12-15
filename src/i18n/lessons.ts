import type { Course } from '@/lib/courses';
import { courses as sourceCourses } from '@/lib/courses';
import { courseData } from '@/lib/lessons/catalog';
import { chapterProblemFor, type ChapterProblem } from '@/lib/lessons/course-data';
import type { ChapterOutline, CourseId, Lesson } from '@/lib/lessons/types';
import { findLineCommentIndex, translateCodeComments } from './code-comments';
import { pickCodeStrings, translateCodeStrings, type CodeStringMaps } from './code-strings';
import type { Locale } from './config';
import { getRuntimeLocalePack, pickCourseRuntime } from './runtime';
import type { CourseRuntimeLocale } from './runtime/types';
import type { LessonLocaleOverlay, LessonNavItem, LessonTranslation, ProvidedOverlay } from './types';

const overlayLoaders: Record<Exclude<Locale, 'zh-CN'>, () => Promise<LessonLocaleOverlay>> = {
  'zh-TW': () => import('./lessons/zh-TW.json').then((m) => m.default as unknown as LessonLocaleOverlay),
  en: () => import('./lessons/en.json').then((m) => m.default as unknown as LessonLocaleOverlay),
  ja: () => import('./lessons/ja.json').then((m) => m.default as unknown as LessonLocaleOverlay),
  ko: () => import('./lessons/ko.json').then((m) => m.default as unknown as LessonLocaleOverlay),
  es: () => import('./lessons/es.json').then((m) => m.default as unknown as LessonLocaleOverlay),
};

export async function getLessonOverlay(locale: Locale): Promise<LessonLocaleOverlay | null> {
  if (locale === 'zh-CN') return null;
  return overlayLoaders[locale]();
}

export function applyLessonTranslation(
  lesson: Lesson,
  tr?: LessonTranslation,
  codeComments?: Record<string, string> | null,
  codeStrings?: CodeStringMaps | null,
): Lesson {
  if (!tr && !codeComments && !codeStrings) return lesson;
  const localizeCode = (src: string) => translateCodeStrings(translateCodeComments(src, codeComments), codeStrings);
  return {
    ...lesson,
    chapter: tr?.chapter ?? lesson.chapter,
    title: tr?.title ?? lesson.title,
    goal: tr?.goal ?? lesson.goal,
    body: tr?.body ?? lesson.body,
    task: tr?.task ?? lesson.task,
    hints: tr?.hints ?? lesson.hints,
    predict: lesson.predict && tr?.predict ? { ...lesson.predict, ...tr.predict } : lesson.predict,
    api: lesson.api.map(([sig, desc], i): [string, string] => [sig, tr?.api?.[i] ?? desc]),
    after: tr?.after ?? lesson.after,
    tryNext: tr?.tryNext ?? lesson.tryNext,
    modelTip: lesson.modelTip ? { ...lesson.modelTip, why: tr?.modelTipWhy ?? lesson.modelTip.why } : undefined,
    starter: localizeCode(lesson.starter),
    practice: localizeCode(lesson.practice),
    checks: lesson.checks.map((c, i) => ({
      ...c,
      label: tr?.checks?.[i] ?? c.label,
      src: codeStrings ? translateCodeStrings(c.test.toString(), codeStrings) : undefined,
    })),
  };
}

/** Pick only the code-comment entries referenced by a lesson (and coding-agent / agent-harness provided previews). */
function pickLessonComments(
  allComments: Record<string, string> | undefined,
  courseId: CourseId,
  lessonId: string,
): Record<string, string> | null {
  if (!allComments) return null;
  const lesson = courseData[courseId]?.lessons[lessonId];
  if (!lesson) return null;
  // For coding-agent and agent-harness lessons with provided previews, pass full map so extracted declarations from earlier lessons also translate cleanly.
  if ((courseId === 'coding-agent' || courseId === 'agent-harness') && lesson.provides.length > 0) return allComments;
  const picked: Record<string, string> = {};
  for (const src of [lesson.starter, lesson.practice]) {
    for (const raw of src.split('\n')) {
      const line = raw.startsWith('@@') || raw.startsWith('@?') ? raw.slice(2) : raw;
      const idx = findLineCommentIndex(line);
      if (idx < 0) continue;
      const key = line.slice(idx + 2).trim();
      if (key in allComments) picked[key] = allComments[key];
    }
  }
  return Object.keys(picked).length > 0 ? picked : null;
}

function localizeChapters(courseId: CourseId, chapters: ChapterOutline[], overlay: LessonLocaleOverlay | null): ChapterOutline[] {
  if (!overlay) return chapters;
  const chMap = overlay.chapters?.[courseId];
  const lessonMap = overlay.lessons?.[courseId];
  return chapters.map((ch) => {
    const chTr = chMap?.[String(ch.n)];
    return {
      ...ch,
      title: chTr?.title ?? ch.title,
      goal: chTr?.goal ?? ch.goal,
      lessons: ch.lessons.map(([num, title, id]): [string, string, string?] => [
        num,
        (id && lessonMap?.[id]?.title) || title,
        id,
      ]),
    };
  });
}

export async function getLocalizedCourses(locale: Locale): Promise<Course[]> {
  const overlay = await getLessonOverlay(locale);
  return sourceCourses.map((course) => {
    const tr = overlay?.courses?.[course.id];
    return {
      ...course,
      title: tr?.title ?? course.title,
      summary: tr?.summary ?? course.summary,
      catalogIntro: tr?.catalogIntro ?? course.catalogIntro,
      href: `/${locale}${course.href}`,
      catalogHref: `/${locale}${course.catalogHref}`,
      chapters: localizeChapters(course.id, course.chapters, overlay),
    };
  });
}

export async function getLocalizedCourse(locale: Locale, courseId: CourseId): Promise<Course> {
  const all = await getLocalizedCourses(locale);
  return all.find((c) => c.id === courseId)!;
}

export async function getLocalizedLessonTranslation(
  locale: Locale,
  courseId: CourseId,
  lessonId: string,
): Promise<{
  translation: LessonTranslation | null;
  navItems: Record<string, LessonNavItem>;
  providedOverlay: ProvidedOverlay | null;
  codeComments: Record<string, string> | null;
  codeStrings: CodeStringMaps | null;
  runtime: CourseRuntimeLocale | null;
  chapterProblem: ChapterProblem | null;
}> {
  const [overlay, runtimePack] = await Promise.all([
    getLessonOverlay(locale),
    getRuntimeLocalePack(locale),
  ]);
  const data = courseData[courseId];
  const navItems: Record<string, LessonNavItem> = {};
  for (const id of data.order) {
    const base = data.lessons[id];
    const tr = overlay?.lessons?.[courseId]?.[id];
    navItems[id] = {
      id,
      num: base.num,
      chapter: tr?.chapter ?? base.chapter,
      title: tr?.title ?? base.title,
    };
  }
  const fullMaps: CodeStringMaps | null = runtimePack
    ? { strings: runtimePack.codeStrings, templates: runtimePack.checkTemplates, regexes: runtimePack.codeRegexes }
    : null;
  const lesson = data.lessons[lessonId];
  const codeStrings = !fullMaps || !lesson
    ? null
    : (courseId === 'coding-agent' || courseId === 'agent-harness') && lesson.provides.length > 0
      ? fullMaps
      : pickCodeStrings([lesson.starter, lesson.practice, ...lesson.checks.map((c) => c.test.toString())], fullMaps);
  return {
    translation: overlay?.lessons?.[courseId]?.[lessonId] ?? null,
    navItems,
    providedOverlay: overlay?.provided?.[courseId] ?? null,
    codeComments: pickLessonComments(overlay?.codeComments, courseId, lessonId),
    codeStrings,
    runtime: pickCourseRuntime(runtimePack, courseId),
    chapterProblem: chapterProblemFor(localizeChapters(courseId, data.chapters, overlay), lessonId),
  };
}

export async function getLocalizedLesson(locale: Locale, courseId: CourseId, lessonId: string): Promise<Lesson | undefined> {
  const base = courseData[courseId]?.lessons[lessonId];
  if (!base) return undefined;
  const [overlay, runtimePack] = await Promise.all([
    getLessonOverlay(locale),
    getRuntimeLocalePack(locale),
  ]);
  const fullMaps: CodeStringMaps | null = runtimePack
    ? { strings: runtimePack.codeStrings, templates: runtimePack.checkTemplates, regexes: runtimePack.codeRegexes }
    : null;
  return applyLessonTranslation(base, overlay?.lessons?.[courseId]?.[lessonId], overlay?.codeComments, fullMaps);
}
