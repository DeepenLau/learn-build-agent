'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import type { Locale } from '@/i18n/config';
import { courseData, lessonHref } from '@/lib/lessons/catalog';
import { loadLesson, subscribeProgress } from '@/lib/lessons/progress';
import type { CourseId } from '@/lib/lessons/types';

// 第一节还没通过的课。服务端和第一次渲染都指向第一课，学过的人在水合后换成他学到的那一课。
const useNextLesson = (course: CourseId) => {
  const order = courseData[course].order;
  return useSyncExternalStore(subscribeProgress, () => order.find((id) => !loadLesson(course, id)?.passed) ?? order[0], () => order[0]);
};

/** 主操作「开始学习」：链到这门课第一节没通过的课。文字不变，只换链接。 */
export function StartLink({
  locale,
  course = 'build-agent',
  className,
  children,
}: {
  locale: Locale;
  course?: CourseId;
  className?: string;
  children: ReactNode;
}) {
  const next = useNextLesson(course);
  return <a className={className} href={lessonHref(course, next, locale)}>{children}</a>;
}
