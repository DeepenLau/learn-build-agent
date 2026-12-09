import type { ChapterOutline } from './lessons/types';
import { curriculum } from './lessons/curriculum';

/**
 * 站点上的课程列表。首页按这里的顺序展示课程卡片，列表后面固定留一个"筹备中"的空位。
 * 新增课程：在这里加一项，并在 src/app/courses/<id>/ 下写它的介绍页。
 */
export interface Course {
  id: string;
  title: string;
  /** 一两句话：学什么、学完得到什么。 */
  summary: string;
  /** 课程介绍页。 */
  href: string;
  /** 课程目录（课时列表）页。 */
  catalogHref: string;
  chapters: ChapterOutline[];
}

export const courses: Course[] = [
  {
    id: 'build-agent',
    title: '从零写一个 Agent',
    summary: '从调用一次模型开始，依次写工具调用、Agent 循环、上下文管理、结构化输出、重试、安全边界和评测。学完手里是一个大约 150 行、能接真实模型的最小 Agent。',
    href: '/courses/build-agent',
    catalogHref: '/learn',
    chapters: curriculum,
  },
];

export const getCourse = (id: string) => courses.find((c) => c.id === id)!;

/** 必修章、选修章与课时数。选修章的编号是 'E'。 */
export function courseStats(course: Course) {
  const required = course.chapters.filter((c) => c.n !== 'E');
  const electives = course.chapters.find((c) => c.n === 'E');
  return {
    required,
    electives,
    requiredCount: required.reduce((sum, c) => sum + c.lessons.length, 0),
    electiveCount: electives?.lessons.length ?? 0,
  };
}
