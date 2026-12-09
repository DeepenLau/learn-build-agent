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

/** children 排在主按钮后面，比如首页的“查看课程目录”。 */
export function ContinueLink({ className = 'mt-5', children }: { className?: string; children?: ReactNode }) {
  const next = useNextLesson() || lessonOrder[0];
  const started = useAnyPassed();
  const graduated = usePassed('graduation');
  return (
    <div className={cn('flex flex-wrap items-center gap-2.5', className)}>
      <Button render={<Link href={`/learn/${next}`} />} nativeButton={false}>
        {started ? `继续学习：${lessons[next].num} ${lessons[next].title}` : '从第一课开始'}
      </Button>
      {graduated && (
        <Button variant="outline" onClick={() => downloadMiniAgentZip()}>
          <DownloadIcon />下载我的最小 Agent
        </Button>
      )}
      {children}
    </div>
  );
}
