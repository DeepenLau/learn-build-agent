import type { ChapterOutline, CourseId } from './lessons/types';
import { courseData } from './lessons/catalog';

/**
 * 站点上的课程列表。首页按这里的顺序展示课程卡片。
 * 新增课程：在 src/lib/lessons/catalog.ts 登记课时数据，在这里加一项，并在 src/app/(site)/courses/<id>/ 下写它的介绍页。
 */
export interface Course {
  id: CourseId;
  title: string;
  /** 一两句话：学什么、学完得到什么。 */
  summary: string;
  /** 课程目录页左栏的说明。 */
  catalogIntro: string;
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
    catalogIntro: '每课是一段能直接运行的小代码。先运行，看看它哪里不对；再照着灰色提示敲几行，提交后马上知道对不对。模型是课程提供的模拟模型，不需要 API Key。',
    href: '/courses/build-agent',
    catalogHref: '/learn/build-agent',
    chapters: courseData['build-agent'].chapters,
  },
  {
    id: 'coding-agent',
    title: '从零写一个 coding agent',
    summary: '照着开源的 pi 写一个能改代码的 Agent：读文件、精确替换、跑命令和测试、读 AGENTS.md、压缩上下文、把会话存成 JSONL。最后组装成一个 mini pi，它能自己把练习项目里没过的测试修好。',
    catalogIntro: '每课是一段能直接运行的小代码。Agent 操作的是放在内存里的小项目 shop，npm test 会真的执行。模型是课程提供的模拟模型，不需要 API Key。',
    href: '/courses/coding-agent',
    catalogHref: '/learn/coding-agent',
    chapters: courseData['coding-agent'].chapters,
  },
  {
    id: 'agent-harness',
    title: '从零写一个 Agent Harness',
    summary: '给基础 coding agent 加上外层控制：停机前跑测试、先出方案再动手、按需加载 Skills、保持提示词前缀稳定、派子 Agent 在隔离工作区里并行修改并合并审查，最后组装成一个 mini-harness。',
    catalogIntro: '每课是一段能直接运行的小代码，基础工具和循环由平台提供。Agent 操作的是放在内存里的多模块项目 billing，npm test 会真的执行。模型默认是课程提供的模拟模型，不需要 API Key。',
    href: '/courses/agent-harness',
    catalogHref: '/learn/agent-harness',
    chapters: courseData['agent-harness'].chapters,
  },
];

export const getCourse = (id: CourseId) => courses.find((c) => c.id === id)!;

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
