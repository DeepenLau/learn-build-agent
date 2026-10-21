import { chapterFourLessons } from './chapter-four';
import data from './catalog-data.json';
import { chapterThreeLessons } from './chapter-three';
import { chapterZeroLessons } from './chapter-zero';
import { chapterTwoLessons } from './chapter-two';
import { openAILesson, deepSeekLesson } from './provider-lessons';
import { firstLesson } from './first-lesson';
import { chapterOneLessons } from './chapter-one';
import type { Lesson } from './types';

export interface CatalogEntry {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  objective: string;
  optional: boolean;
  optionalLabel?: string;
  minutes: number;
  prerequisites: string[];
  status: Lesson['status'];
}
export interface Chapter {
  id: string;
  title: string;
  progression: { adds: string; buildsOn: string; next: string };
  lessons: CatalogEntry[];
}

// Add delivered content here; the catalog never infers publication from chapter number.
export const publishedLessons: Record<string, Lesson> = {
  ...Object.fromEntries(chapterFourLessons.map(lesson => [lesson.id, lesson])),
  ...Object.fromEntries(chapterThreeLessons.map(lesson => [lesson.id, lesson])),
  [firstLesson.id]: firstLesson,
  [openAILesson.id]: openAILesson,
  [deepSeekLesson.id]: deepSeekLesson,
  ...Object.fromEntries([...chapterZeroLessons, ...chapterOneLessons, ...chapterTwoLessons].map(lesson => [lesson.id, lesson])),
};
export const chapters: Chapter[] = data.map(chapter => ({
  id: chapter.id,
  title: chapter.title,
  progression: chapter.progression,
  lessons: chapter.lessons.map((entry, index) => {
    const published = publishedLessons[entry.id];
    return {
      ...entry, optionalLabel: entry.optional ? (chapter.id === '0' ? '选做' : '选修') : undefined, chapterId: chapter.id, order: index + 1,
      objective: published?.objective ?? entry.objective,
      minutes: published?.minutes ?? 10,
      prerequisites: published?.prerequisites ?? ('prerequisites' in entry ? entry.prerequisites : ['能阅读并修改 TypeScript']),
      status: published?.status === 'published' && published.sections.length > 0 ? 'published' : 'coming-soon',
    };
  }),
}));
export const lessons = chapters.flatMap(chapter => chapter.lessons);
export function getLesson(id: string): Lesson | undefined {
  const entry = lessons.find(lesson => lesson.id === id);
  if (!entry) return undefined;
  if (entry.status === 'published') return publishedLessons[id];
  return { ...entry, version: '0', sections: [] };
}
