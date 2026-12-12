'use client';

import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import { CheckIcon, DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import { courseData, lessonHref } from '@/lib/lessons/catalog';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { loadLesson, subscribeProgress as subscribe } from '@/lib/lessons/progress';
import type { CourseId } from '@/lib/lessons/types';

const usePassed = (course: CourseId, id: string) => useSyncExternalStore(subscribe, () => !!loadLesson(course, id)?.passed, () => false);
// 第一节没通过的课；返回字符串，快照才能稳定比较
const useNextLesson = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.find((id) => !loadLesson(course, id)?.passed) ?? '', () => '');

export function LessonDone({ course, id }: { course: CourseId; id: string }) {
  const { messages } = useI18n();
  return usePassed(course, id) ? <CheckIcon aria-label={messages.catalog.passedBadge} className="size-4 text-role-agent" /> : null;
}

const useAnyPassed = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.some((id) => loadLesson(course, id)?.passed), () => false);
const usePassedCount = (course: CourseId) => useSyncExternalStore(subscribe, () => courseData[course].order.filter((id) => loadLesson(course, id)?.passed).length, () => 0);

/** 目录页左栏的进度：通过了几节，加一条细进度条。 */
export function PassedCount({ course, className }: { course: CourseId; className?: string }) {
  const { messages } = useI18n();
  const done = usePassedCount(course);
  const total = courseData[course].order.length;
  return (
    <div className={cn('max-w-xs', className)}>
      <div className="flex items-baseline justify-between text-[13px] text-muted-foreground">
        <span>{messages.catalog.passed}</span>
        <span><b className="font-medium text-foreground tabular-nums">{done}</b> / {total} {messages.catalog.progressUnit}</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-label={messages.catalog.progressAria} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full bg-role-agent transition-[width]" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

/** children 排在主按钮后面。结业下载只属于《从零写一个 Agent》。 */
export function ContinueLink({
  course,
  lessonTitles,
  className = 'mt-5',
  children,
}: {
  course: CourseId;
  lessonTitles?: Record<string, string>;
  className?: string;
  children?: ReactNode;
}) {
  const { locale, messages, t } = useI18n();
  const { order, lessons } = courseData[course];
  const next = useNextLesson(course) || order[0];
  const started = useAnyPassed(course);
  const graduated = usePassed(course, 'graduation') && course === 'build-agent';
  if (!next) return null;
  const nextTitle = lessonTitles?.[next] ?? lessons[next].title;
  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <Button size="lg" className="h-10 px-4 text-sm" render={<Link href={lessonHref(course, next, locale)} />} nativeButton={false}>
        {started ? t(messages.catalog.continueLesson, { num: lessons[next].num, title: nextTitle }) : messages.common.startLearning}
      </Button>
      {graduated && (
        <Button variant="outline" size="lg" className="h-10 px-4 text-sm" onClick={() => downloadMiniAgentZip()}>
          <DownloadIcon />{messages.catalog.downloadMiniAgent}
        </Button>
      )}
      {children}
    </div>
  );
}
