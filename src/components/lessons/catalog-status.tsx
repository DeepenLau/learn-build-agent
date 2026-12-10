'use client';

import Link from 'next/link';
import { useSyncExternalStore, type ReactNode } from 'react';
import { CheckIcon, DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { lessonOrder, lessons } from '@/lib/lessons/curriculum';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { loadLesson, subscribeProgress as subscribe } from '@/lib/lessons/progress';

const usePassed = (id: string) => useSyncExternalStore(subscribe, () => !!loadLesson(id)?.passed, () => false);
// 第一节没通过的课；返回字符串，快照才能稳定比较
const useNextLesson = () => useSyncExternalStore(subscribe, () => lessonOrder.find((id) => !loadLesson(id)?.passed) ?? '', () => '');

export function LessonDone({ id }: { id: string }) {
  return usePassed(id) ? <CheckIcon aria-label="已通过" className="size-4 text-role-agent" /> : null;
}

const useAnyPassed = () => useSyncExternalStore(subscribe, () => lessonOrder.some((id) => loadLesson(id)?.passed), () => false);
const usePassedCount = () => useSyncExternalStore(subscribe, () => lessonOrder.filter((id) => loadLesson(id)?.passed).length, () => 0);

/** 目录页左栏的进度：通过了几节，加一条细进度条。 */
export function PassedCount({ className }: { className?: string }) {
  const done = usePassedCount();
  const total = lessonOrder.length;
  return (
    <div className={cn('max-w-xs', className)}>
      <div className="flex items-baseline justify-between text-[13px] text-muted-foreground">
        <span>已通过</span>
        <span><b className="font-medium text-foreground tabular-nums">{done}</b> / {total} 节</span>
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-border" role="progressbar" aria-label="课程进度" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
        <div className="h-full bg-role-agent transition-[width]" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </div>
  );
}

/** children 排在主按钮后面。 */
export function ContinueLink({ className = 'mt-5', children }: { className?: string; children?: ReactNode }) {
  const next = useNextLesson() || lessonOrder[0];
  const started = useAnyPassed();
  const graduated = usePassed('graduation');
  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <Button size="lg" className="h-10 px-4 text-sm" render={<Link href={`/learn/${next}`} />} nativeButton={false}>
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
