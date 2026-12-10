'use client';

import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import { CheckIcon, DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { courseData, lessonHref } from '@/lib/lessons/catalog';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { loadLesson, subscribeProgress as subscribe } from '@/lib/lessons/progress';
import type { CourseId } from '@/lib/lessons/types';

const usePassed = (course: CourseId, id: string) => useSyncExternalStore(subscribe, () => !!loadLesson(course, id)?.passed, () => false);
// 第一节没通过的课；返回字符串，快照才能稳定比较
const useNextLesson = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.find((id) => !loadLesson(course, id)?.passed) ?? '', () => '');

export function LessonDone({ course, id }: { course: CourseId; id: string }) {
  return usePassed(course, id) ? <CheckIcon aria-label="已通过" className="size-4 text-role-agent" /> : null;
}

const useAnyPassed = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.some((id) => loadLesson(course, id)?.passed), () => false);
const usePassedCount = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.filter((id) => loadLesson(course, id)?.passed).length, () => 0);

/** 目录页左栏的进度：通过了几节，加一条细进度条。 */
export function PassedCount({ course, className }: { course: CourseId; className?: string }) {
  const done = usePassedCount(course);
  const total = courseData[course].order.length;
  return (
    <div className={cn('max-w-xs', className)}>
      <div className="flex items-baseline justify-between text-[13px] text-muted-foreground">
        <span>已通过</span>
        <span><b className="font-medium text-foreground tabular-nums">{done}</b> / {total} 节</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="课程进度" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full bg-role-agent transition-[width]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

/** children 排在主按钮后面。结业下载只属于《从零写一个 Agent》。 */
export function ContinueLink({ course, className = 'mt-5', children }: { course: CourseId; className?: string; children?: ReactNode }) {
  const { order, lessons } = courseData[course];
  const next = useNextLesson(course) || order[0];
  const started = useAnyPassed(course);
  const graduated = usePassed(course, 'graduation') && course === 'build-agent';
  if (!next) return null;
  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <Button size="lg" className="h-10 px-4 text-sm" render={<Link href={lessonHref(course, next)} />} nativeButton={false}>
        {started ? `继续学习：${lessons[next].num} ${lessons[next].title}` : '开始学习'}
      </Button>
      {graduated && (
        <Button variant="outline" size="lg" className="h-10 px-4 text-sm" onClick={() => downloadMiniAgentZip()}>
          <DownloadIcon />下载我的最小 Agent
        </Button>
      )}
      {children}
    </div>
  );
}
