import type { Locale } from './config';
import { getLocalizedCourses } from './lessons';
import {
  GLOSSARY_CATEGORIES,
  GLOSSARY_ENTRIES,
  type GlossaryCategoryId,
  type GlossaryEntrySpec,
} from '@/lib/glossary';
import { courseData, lessonHref } from '@/lib/lessons/catalog';
import type { CourseId } from '@/lib/lessons/types';
import type zhCNGlossary from './glossary/zh-CN.json';

export type GlossaryCopy = typeof zhCNGlossary;

const loaders: Record<Locale, () => Promise<GlossaryCopy>> = {
  'zh-CN': () => import('./glossary/zh-CN.json').then((m) => m.default),
  'zh-TW': () => import('./glossary/zh-TW.json').then((m) => m.default),
  en: () => import('./glossary/en.json').then((m) => m.default),
  ja: () => import('./glossary/ja.json').then((m) => m.default),
  ko: () => import('./glossary/ko.json').then((m) => m.default),
  es: () => import('./glossary/es.json').then((m) => m.default),
};

export async function getGlossaryCopy(locale: Locale): Promise<GlossaryCopy> {
  return loaders[locale]();
}

export interface LocalizedGlossaryLessonLink {
  courseId: CourseId;
  courseTitle: string;
  lessonId: string;
  num: string;
  title: string;
  href: string;
}

export interface LocalizedGlossaryEntry {
  id: string;
  category: GlossaryCategoryId;
  canonicalTerm: string;
  alternateNames: string[];
  term: string;
  definition: string;
  engineeringNote: string;
  lessons: LocalizedGlossaryLessonLink[];
}

export interface LocalizedGlossaryCategory {
  id: GlossaryCategoryId;
  title: string;
  summary: string;
  entries: LocalizedGlossaryEntry[];
}

export interface LocalizedGlossary {
  title: string;
  lead: string;
  indexTitle: string;
  countLabel: string;
  whyLabel: string;
  lessonsLabel: string;
  markdownLabel: string;
  closingTitle: string;
  closingLine: string;
  categories: LocalizedGlossaryCategory[];
  entries: LocalizedGlossaryEntry[];
}

export async function getLocalizedGlossary(locale: Locale): Promise<LocalizedGlossary> {
  const [copy, localizedCourses] = await Promise.all([
    getGlossaryCopy(locale),
    getLocalizedCourses(locale),
  ]);

  const courseTitleMap = new Map<CourseId, string>();
  const lessonTitleMap = new Map<string, { num: string; title: string }>();
  for (const course of localizedCourses) {
    courseTitleMap.set(course.id, course.title);
    for (const ch of course.chapters) {
      for (const [num, title, id] of ch.lessons) {
        if (id) lessonTitleMap.set(`${course.id}/${id}`, { num, title });
      }
    }
  }

  const copyEntries = copy.entries as Record<string, { term: string; definition: string; engineeringNote: string }>;

  const resolveEntry = (spec: GlossaryEntrySpec): LocalizedGlossaryEntry => {
    const tr = copyEntries[spec.id];
    const altSet = new Set<string>(spec.alternateNames ?? []);
    if (spec.canonicalTerm !== tr.term) {
      altSet.add(spec.canonicalTerm);
    }

    const lessons: LocalizedGlossaryLessonLink[] = spec.lessons.map(({ courseId, lessonId }) => {
      const base = courseData[courseId].lessons[lessonId];
      const localized = lessonTitleMap.get(`${courseId}/${lessonId}`);
      return {
        courseId,
        courseTitle: courseTitleMap.get(courseId) ?? courseId,
        lessonId,
        num: localized?.num ?? base.num,
        title: localized?.title ?? base.title,
        href: lessonHref(courseId, lessonId, locale),
      };
    });

    return {
      id: spec.id,
      category: spec.category,
      canonicalTerm: spec.canonicalTerm,
      alternateNames: [...altSet],
      term: tr.term,
      definition: tr.definition,
      engineeringNote: tr.engineeringNote,
      lessons,
    };
  };

  const entries = GLOSSARY_ENTRIES.map(resolveEntry);
  const categories: LocalizedGlossaryCategory[] = GLOSSARY_CATEGORIES.map((id) => ({
    id,
    title: copy.categories[id].title,
    summary: copy.categories[id].summary,
    entries: entries.filter((entry) => entry.category === id),
  }));

  return {
    title: copy.title,
    lead: copy.lead,
    indexTitle: copy.indexTitle,
    countLabel: copy.countLabel,
    whyLabel: copy.whyLabel,
    lessonsLabel: copy.lessonsLabel,
    markdownLabel: copy.markdownLabel,
    closingTitle: copy.closingTitle,
    closingLine: copy.closingLine,
    categories,
    entries,
  };
}
