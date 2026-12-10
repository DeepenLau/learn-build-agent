import type { ChapterOutline, CourseId, Lesson, LessonData } from './types';

/** 一门课的课时数据：章节目录、全部课时和学习顺序。 */
export interface CourseData {
  id: CourseId;
  chapters: ChapterOutline[];
  lessons: Record<string, Lesson>;
  /** 已上线课时的学习顺序。 */
  order: string[];
}

/** 把章节目录和课时数据合成一门课。目录第三列是已上线课时的 id。 */
export function defineCourse(id: CourseId, chapters: ChapterOutline[], data: Record<string, LessonData>): CourseData {
  const lessons: Record<string, Lesson> = Object.fromEntries(Object.entries(data).map(([key, lesson]) => [key, { ...lesson, id: key, course: id }]));
  const order = chapters.flatMap((chapter) => chapter.lessons.flatMap(([, , key]) => (key && lessons[key] ? [key] : [])));
  return { id, chapters, lessons, order };
}
