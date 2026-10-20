import type { Chapter } from './catalog';

export function searchChapters(chapters: Chapter[], query: string): Chapter[] {
  const needle = query.toLocaleLowerCase().replace(/\s+/g, '');
  return chapters.map(chapter => ({ ...chapter, lessons: chapter.lessons.filter(lesson => /^\d+\.\d+$/.test(needle) ? lesson.id === needle : `${chapter.title}第${chapter.id}章${lesson.id}${lesson.title}`.toLocaleLowerCase().replace(/\s+/g, '').includes(needle)) })).filter(chapter => chapter.lessons.length);
}
