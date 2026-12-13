import type { Locale } from '@/i18n/config';
import type { CourseData } from './course-data';
import { buildAgent } from './curriculum';
import { codingAgent } from './coding/curriculum';
import { agentHarness } from './harness/curriculum';
import type { CourseId, Lesson } from './types';

/** 全部课程的课时数据，按课程 id 取。 */
export const courseData: Record<CourseId, CourseData> = {
  'build-agent': buildAgent,
  'coding-agent': codingAgent,
  'agent-harness': agentHarness,
};

export const isCourseId = (id: string): id is CourseId => Object.hasOwn(courseData, id);

export const getLesson = (courseId: string, lessonId: string): Lesson | undefined =>
  isCourseId(courseId) && Object.hasOwn(courseData[courseId].lessons, lessonId) ? courseData[courseId].lessons[lessonId] : undefined;

/** 课程目录页。 */
export const catalogHref = (courseId: CourseId, locale?: Locale) => (locale ? `/${locale}/learn/${courseId}` : `/learn/${courseId}`);
/** 课时页。 */
export const lessonHref = (courseId: CourseId, lessonId: string, locale?: Locale) =>
  locale ? `/${locale}/learn/${courseId}/${lessonId}` : `/learn/${courseId}/${lessonId}`;
