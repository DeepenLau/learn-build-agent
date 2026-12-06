'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { CheckIcon, DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { lessonOrder, lessons } from '@/lib/lessons/curriculum';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { loadLesson } from '@/lib/lessons/progress';

const subscribe = (onChange: () => void) => { window.addEventListener('storage', onChange); return () => window.removeEventListener('storage', onChange); };
const usePassed = (id: string) => useSyncExternalStore(subscribe, () => !!loadLesson(id)?.passed, () => false);
// 第一节没通过的课；返回字符串，快照才能稳定比较
const useNextLesson = () => useSyncExternalStore(subscribe, () => lessonOrder.find((id) => !loadLesson(id)?.passed) ?? '', () => '');

export function LessonDone({ id }: { id: string }) {
  return usePassed(id) ? <CheckIcon aria-label="已通过" className="size-4 text-role-agent" /> : null;
}

const useAnyPassed = () => useSyncExternalStore(subscribe, () => lessonOrder.some((id) => loadLesson(id)?.passed), () => false);

export function ContinueLink() {
  const next = useNextLesson() || lessonOrder[0];
  const started = useAnyPassed();
  const graduated = usePassed('graduation');
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2.5">
      <Button render={<Link href={`/learn/${next}`} />} nativeButton={false}>
        {started ? `继续学习：${lessons[next].num} ${lessons[next].title}` : '从第一课开始'}
      </Button>
      {graduated && (
        <Button variant="outline" onClick={() => downloadMiniAgentZip()}>
          <DownloadIcon />下载我的最小 Agent
        </Button>
      )}
    </div>
  );
}
