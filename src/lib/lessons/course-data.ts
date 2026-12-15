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

export interface ChapterProblem {
  text: string;
  /** 本章第一节已上线课时：在标题下完整显示；其余课时只在面包屑旁留一个可悬停查看的图标。 */
  first: boolean;
}

/**
 * 课时所在章要解决的问题（章节 goal）。
 * 结业（最后一个编号章）只有需求和检查，选修（编号不是数字）各课互不相关，这两类不显示。
 */
export function chapterProblemFor(chapters: ChapterOutline[], lessonId: string): ChapterProblem | null {
  const numbered = chapters.filter((chapter) => typeof chapter.n === 'number');
  const capstone = numbered[numbered.length - 1];
  const chapter = numbered.find((ch) => ch.lessons.some(([, , id]) => id === lessonId));
  if (!chapter || chapter === capstone) return null;
  return { text: chapter.goal, first: chapter.lessons.find(([, , id]) => id)?.[2] === lessonId };
}
