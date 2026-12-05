'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import { AppTopRail } from '@/components/course/app-top-rail';
import { CourseLink as Link } from '@/components/course/course-link';
import { LearningRecordsModal } from '@/components/course/learning-records-modal';
import { useProjectProgressV2 } from '@/components/course/project-progress-v2-provider';
import {
  resolveResumeLessonMeta,
  type CurriculumLessonSummary,
} from '@/lib/project-course/site-types';

export type OuterNavPage = 'home' | 'curriculum' | 'knowledge';

export interface SiteTopRailProps {
  activePage: OuterNavPage;
  lessons: readonly CurriculumLessonSummary[];
  requiredTotal?: number;
}

export function SiteTopRail({
  activePage,
  lessons,
  requiredTotal = 108,
}: SiteTopRailProps) {
  const { summary, loaded } = useProjectProgressV2();
  const trackRef = useRef<HTMLElement>(null);
  const sliderRef = useRef<HTMLSpanElement>(null);
  const homeRef = useRef<HTMLAnchorElement>(null);
  const curriculumRef = useRef<HTMLAnchorElement>(null);
  const knowledgeRef = useRef<HTMLAnchorElement>(null);

  const hasProgress =
    loaded &&
    (summary.passedCount > 0 ||
      summary.dialogCompletedCount > 0 ||
      Boolean(summary.lastLessonId));

  const resume = useMemo(
    () => resolveResumeLessonMeta(summary.lastLessonId, lessons),
    [summary.lastLessonId, lessons],
  );

  const totalMain = summary.coreTotal || requiredTotal;
  const passedCount = loaded ? summary.corePassedCount : 0;

  const syncSlider = useCallback(
    (instant: boolean) => {
      const slider = sliderRef.current;
      const target =
        activePage === 'home'
          ? homeRef.current
          : activePage === 'curriculum'
            ? curriculumRef.current
            : knowledgeRef.current;
      if (!slider || !target) return;
      slider.dataset.instant = instant ? 'true' : 'false';
      slider.style.width = `${target.offsetWidth}px`;
      slider.style.transform = `translateX(${target.offsetLeft}px)`;
      slider.style.opacity = '1';
    },
    [activePage],
  );

  useLayoutEffect(() => {
    syncSlider(true);
  }, [syncSlider, passedCount, hasProgress]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onResize = () => syncSlider(true);
    window.addEventListener('resize', onResize);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => syncSlider(true));
      observer.observe(track);
    }
    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [syncSlider]);

  const ctaHref = hasProgress ? `/project/${resume.id}` : '/project/first-model-request';
  const desktopCtaLabel = hasProgress
    ? resume.mainNumber
      ? `继续 ${resume.stage} · 第 ${resume.mainNumber} 课`
      : `继续 ${resume.stage} · ${resume.title}`
    : activePage === 'home'
      ? '进入工作区'
      : '从第 1 课开始';
  const mobileCtaLabel = hasProgress
    ? resume.mainNumber
      ? `继续第 ${resume.mainNumber} 课`
      : '继续学习'
    : '开始首课';

  return (
    <AppTopRail
      brandHref="/"
      brandLabel="Agent Lab"
      brandMark="{}"
      className="bp-site-rail"
      left={
        <>
          <span className="bp-rail-sep bp-hide-mobile" aria-hidden="true" />
          <nav ref={trackRef} className="bp-nav-track" aria-label="全站主导航">
            <span
              ref={sliderRef}
              className="bp-nav-slider"
              data-instant="true"
              aria-hidden="true"
              style={{ opacity: 0 }}
            />
            <Link
              ref={homeRef}
              href="/"
              className="bp-nav-link"
              aria-current={activePage === 'home' ? 'page' : undefined}
            >
              首页
            </Link>
            <Link
              ref={curriculumRef}
              href="/curriculum"
              className="bp-nav-link"
              aria-current={activePage === 'curriculum' ? 'page' : undefined}
            >
              <span className="bp-hide-mobile">课程目录</span>
              <span className="bp-show-mobile">目录</span>
              <span className="bp-nav-count bp-hide-mobile">
                核心已通过 {passedCount}/{totalMain}
              </span>
            </Link>
            <Link
              ref={knowledgeRef}
              href="/knowledge-map"
              className="bp-nav-link"
              aria-current={activePage === 'knowledge' ? 'page' : undefined}
            >
              <span className="bp-hide-mobile">知识点映射</span>
              <span className="bp-show-mobile">映射</span>
              <span className="bp-nav-count bp-hide-mobile">208</span>
            </Link>
            <Link href="/experience" className="bp-nav-link bp-show-mobile">
              体验
            </Link>
          </nav>
          <Link href="/experience" className="bp-rail-ext bp-hide-mobile">
            <span className="bp-dot-agent" aria-hidden="true" />
            <span>成品体验</span>
          </Link>
        </>
      }
      right={
        <>
          <LearningRecordsModal compactTriggerLabel />
          <Link
            href={ctaHref}
            className={
              activePage === 'home'
                ? 'bp-btn-surface bp-compact'
                : 'bp-btn-primary bp-compact'
            }
          >
            <span className="bp-hide-mobile">{desktopCtaLabel}</span>
            <span className="bp-show-mobile">{mobileCtaLabel}</span>
            <ArrowRight className="size-3.5 bp-hide-mobile" aria-hidden="true" />
          </Link>
        </>
      }
    />
  );
}
