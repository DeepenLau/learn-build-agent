'use client';

import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { CourseLink as Link } from '@/components/course/course-link';
import { useProjectProgressV2 } from '@/components/course/project-progress-v2-provider';
import { SiteTopRail } from '@/components/course/site-top-rail';
import {
  FIRST_MAIN_LESSON_ID,
  resolveProjectEntryHref,
  type CurriculumLessonSummary,
} from '@/lib/project-course/site-types';

function ProjectEntryRedirector({ targetHref }: { targetHref: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(targetHref);
  }, [router, targetHref]);
  return null;
}

export interface ProjectEntryRedirectProps {
  lessons: readonly CurriculumLessonSummary[];
  requiredTotal: number;
}

export function ProjectEntryRedirect({
  lessons,
  requiredTotal,
}: ProjectEntryRedirectProps) {
  const { loaded, record } = useProjectProgressV2();

  const validIds = useMemo(
    () => new Set(lessons.map(lesson => lesson.id)),
    [lessons],
  );

  const targetHref = useMemo(
    () => resolveProjectEntryHref(record.lastLessonId, validIds),
    [record.lastLessonId, validIds],
  );

  return (
    <div className="bp-outer-shell">
      {loaded ? <ProjectEntryRedirector targetHref={targetHref} /> : null}
      <SiteTopRail
        activePage="curriculum"
        lessons={lessons}
        requiredTotal={requiredTotal}
      />
      <main className="bp-outer-main">
        <div className="bp-wrap py-16">
          <div className="max-w-lg rounded-md border border-border bg-card p-6">
            <h1 className="text-base font-semibold text-foreground">
              正在进入对应的课程工作区
            </h1>
            <p role="status" className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {loaded
                ? record.lastLessonId && validIds.has(record.lastLessonId)
                  ? '已读取本地学习进度，正在跳转到你上次停留的课时。'
                  : '当前没有本地学习进度，正在跳转到主线第 1 课。'
                : '正在读取本地学习记录…'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href={loaded ? targetHref : `/project/${FIRST_MAIN_LESSON_ID}`}
                className="bp-btn-primary bp-compact"
              >
                立即进入工作区 →
              </Link>
              <Link href="/curriculum" className="bp-btn-surface bp-compact">
                浏览完整课程目录
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
