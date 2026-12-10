'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import { lessonOrder } from '@/lib/lessons/curriculum';
import { loadLesson, subscribeProgress } from '@/lib/lessons/progress';

// 第一节还没通过的课。服务端和第一次渲染都指向第一课，学过的人在水合后换成他学到的那一课。
const useNextLesson = () => useSyncExternalStore(subscribeProgress, () => lessonOrder.find((id) => !loadLesson(id)?.passed) ?? lessonOrder[0], () => lessonOrder[0]);

/** 主操作「开始学习」：链到第一节没通过的课。文字不变，只换链接。 */
export function StartLink({ className, children }: { className?: string; children: ReactNode }) {
  const next = useNextLesson();
  return <a className={className} href={`/learn/${next}`}>{children}</a>;
}
