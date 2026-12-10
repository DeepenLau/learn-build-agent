import type { CourseData } from './course-data';
import { buildAgent } from './curriculum';
import { codingAgent } from './coding/curriculum';
import type { CourseId, Lesson } from './types';

/** 全部课程的课时数据，按课程 id 取。 */
export const courseData: Record<CourseId, CourseData> = {
  'build-agent': buildAgent,
  'coding-agent': codingAgent,
};

export const isCourseId = (id: string): id is CourseId => Object.hasOwn(courseData, id);

export const getLesson = (courseId: string, lessonId: string): Lesson | undefined =>
  isCourseId(courseId) && Object.hasOwn(courseData[courseId].lessons, lessonId) ? courseData[courseId].lessons[lessonId] : undefined;

/** 课程目录页。 */
export const catalogHref = (courseId: CourseId) => `/learn/${courseId}`;
/** 课时页。 */
export const lessonHref = (courseId: CourseId, lessonId: string) => `/learn/${courseId}/${lessonId}`;
