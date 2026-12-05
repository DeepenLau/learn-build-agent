'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CourseLink as Link } from '@/components/course/course-link';
import { useProjectProgressV2 } from '@/components/course/project-progress-v2-provider';
import { SiteFooter } from '@/components/course/site-footer';
import { SiteTopRail } from '@/components/course/site-top-rail';
import {
  filterCurriculumLessons,
  type CurriculumCatalog,
  type CurriculumFilterMode,
} from '@/lib/project-course/site-types';

export interface FutureCourseItem {
  id: string;
  title: string;
  goal: string;
  prerequisite: string;
}

export interface CurriculumViewProps {
  catalog: CurriculumCatalog;
  futureCourses: readonly FutureCourseItem[];
}

export function CurriculumView({ catalog, futureCourses }: CurriculumViewProps) {
  const { summary, loaded } = useProjectProgressV2();
  const [filter, setFilter] = useState<CurriculumFilterMode>('all');
  const [query, setQuery] = useState('');
  const [activeStage, setActiveStage] = useState<string>('S1');
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({
    S1: true,
    S2: true,
    E0: true,
  });

  const statusByLessonId = summary.statusByLessonId;
  // 进度条与三态计数以核心路径为准，进阶课单独显示。
  const totalMain = summary.coreTotal || catalog.lessons.filter(lesson => lesson.core).length;
  const passedCount = loaded ? summary.corePassedCount : 0;
  const dialogCount = loaded ? summary.coreDialogCompletedCount : 0;
  const unstartedCount = loaded ? summary.coreUnstartedCount : totalMain;
  const advancedPassed = loaded ? summary.advancedPassedCount : 0;
  // 筛选按钮筛的是全部主线课，计数沿用主线口径。
  const mainPassedCount = loaded ? summary.passedCount : 0;
  const remainingCount = Math.max(0, (summary.requiredTotal || catalog.requiredTotal) - mainPassedCount);

  const passPct = totalMain > 0 ? ((passedCount / totalMain) * 100).toFixed(1) : '0';
  const dialogPctRaw = totalMain > 0 ? (dialogCount / totalMain) * 100 : 0;
  const dialogPct = dialogCount > 0 ? Math.max(dialogPctRaw, 4.5).toFixed(1) : '0';

  const coreTotal = useMemo(
    () => catalog.lessons.filter(lesson => lesson.core).length,
    [catalog.lessons],
  );
  const challengeTotal = useMemo(
    () => catalog.lessons.filter(lesson => lesson.challenge).length,
    [catalog.lessons],
  );

  const filteredLessons = useMemo(
    () => filterCurriculumLessons(catalog.lessons, statusByLessonId, { filter, query }),
    [catalog.lessons, statusByLessonId, filter, query],
  );

  const filteredByStage = useMemo(() => {
    const map = new Map<string, typeof filteredLessons>();
    for (const lesson of filteredLessons) {
      const list = map.get(lesson.stageKey);
      if (list) list.push(lesson);
      else map.set(lesson.stageKey, [lesson]);
    }
    return map;
  }, [filteredLessons]);

  const forceOpenAll = Boolean(query.trim()) || filter !== 'all';

  function handleJumpStage(stageId: string) {
    setActiveStage(stageId);
    if (stageId !== 'electives') {
      setExpandedStages(prev => ({ ...prev, [stageId]: true }));
    }
    const target = document.getElementById(stageId);
    if (target) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    }
  }

  function handleToggleStage(stageId: string) {
    setExpandedStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  }

  return (
    <div className="bp-outer-shell">
      <a className="skip-to-content" href="#main-stage">
        跳至课程目录
      </a>
      <SiteTopRail
        activePage="curriculum"
        lessons={catalog.lessons}
        requiredTotal={catalog.requiredTotal}
      />

      <main id="main-stage" className="bp-outer-main">
        <div className="bp-wrap bp-catalog-page">
          <header className="bp-catalog-header">
            <div className="bp-catalog-head-top">
              <div>
                <h1 className="bp-page-h1">课程目录与阶段演进蓝图</h1>
                <p className="text-sm text-muted-foreground">
                  主线 S1 至 S10 共 {catalog.requiredTotal} 节课，其中 {coreTotal} 节属于核心路径，每个阶段都有。时间有限可以只学核心课，标着“进阶”的课以后再补。另有 E0 共 {catalog.optionalTotal} 节真实模型配置课，可以跳过。
                </p>
                <div className="bp-progress-inline" aria-label="核心路径三态学习进度">
                  <span className="bp-prog-track" aria-hidden="true">
                    <span className="bp-prog-pass" style={{ width: `${passPct}%` }} />
                    <span className="bp-prog-chat" style={{ width: `${dialogPct}%` }} />
                  </span>
                  <span className="inline-flex items-center gap-1.5 bp-tabular whitespace-nowrap text-foreground">
                    <span className="bp-st-dot-pass" aria-hidden="true">
                      ✓
                    </span>
                    <strong>已通过验收 {passedCount}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 bp-tabular whitespace-nowrap">
                    <span className="bp-st-dot-chat" aria-hidden="true" />
                    <span>已完成对话 · 待跑验收 {dialogCount}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 bp-tabular whitespace-nowrap">
                    <span className="bp-st-dot-idle" aria-hidden="true" />
                    <span>未开始 {unstartedCount}</span>
                  </span>
                  <span className="bp-tabular whitespace-nowrap">
                    进阶课已通过 {advancedPassed}/{summary.advancedTotal || catalog.requiredTotal - totalMain}
                  </span>
                </div>
              </div>
            </div>

            <div className="bp-filter-toolbar">
              <div className="bp-pill-group" role="tablist" aria-label="课时状态与题型筛选">
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'all'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('all')}
                >
                  全部 ({catalog.lessons.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'remaining'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('remaining')}
                >
                  待完成 ({remainingCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'dialog-completed'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('dialog-completed')}
                >
                  已完成对话 ({dialogCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'passed'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('passed')}
                >
                  已通过验收 ({mainPassedCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'challenge'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('challenge')}
                >
                  阶段挑战 ({challengeTotal})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'core'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('core')}
                >
                  核心路径 ({coreTotal})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={filter === 'optional'}
                  className="bp-filter-pill"
                  onClick={() => setFilter('optional')}
                >
                  E0 选做 ({catalog.optionalTotal})
                </button>
              </div>

              <div className="bp-search-box">
                <Search
                  className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                  placeholder="搜索课名、源码文件或原课号 0.8"
                  aria-label="搜索课程目录"
                  className="bp-search-input"
                />
                {query ? (
                  <button
                    type="button"
                    aria-label="清空搜索"
                    onClick={() => setQuery('')}
                    className="absolute right-1.5 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </header>

          <div className="bp-blueprint-columns">
            <aside className="bp-spine" aria-label="阶段快速跳转">
              {catalog.stages.map(stage => {
                const bucket = summary.byStage[stage.id];
                const stagePassed = loaded && bucket ? bucket.passed : 0;
                const allDone = stagePassed === stage.count && stage.count > 0;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    className="bp-spine-btn"
                    data-active={activeStage === stage.id ? 'true' : undefined}
                    onClick={() => handleJumpStage(stage.id)}
                  >
                    <span className="truncate">
                      {stage.id} · {stage.title}
                    </span>
                    <span
                      className="font-mono text-xs shrink-0 bp-tabular"
                      style={{
                        color: allDone ? 'var(--role-agent)' : 'var(--muted-foreground)',
                        fontWeight: allDone ? 600 : 400,
                      }}
                    >
                      {stagePassed}/{stage.count}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                className="bp-spine-btn"
                data-active={activeStage === 'electives' ? 'true' : undefined}
                onClick={() => handleJumpStage('electives')}
              >
                <span className="truncate">E1 至 E10 · 后续规划</span>
                <span className="font-mono text-xs shrink-0 text-muted-foreground bp-tabular">
                  {futureCourses.length}
                </span>
              </button>
            </aside>

            <div>
              {catalog.stages.map(stage => {
                const stageLessons = filteredByStage.get(stage.id) ?? [];
                if (!stageLessons.length) return null;

                const isOpen = forceOpenAll || Boolean(expandedStages[stage.id]);
                const shown = isOpen ? stageLessons : stageLessons.slice(0, 3);
                const hiddenCount = stageLessons.length - shown.length;

                return (
                  <section key={stage.id} id={stage.id} className="bp-stage-block">
                    <div className="bp-stage-head">
                      <h2 className="flex flex-wrap items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground">
                        <span className="font-mono text-primary">{stage.id}</span>
                        <span>{stage.title}</span>
                        {stage.optional ? (
                          <span className="bp-role-tag" data-tone="amber">
                            选做 · 不阻塞主线验收
                          </span>
                        ) : (
                          <span className="font-mono text-xs font-normal text-muted-foreground bp-tabular">
                            {stage.count} 课
                          </span>
                        )}
                      </h2>
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/experience?stage=${stage.expStage}`}
                          className="bp-btn-quiet"
                        >
                          在成品体验预览 {stage.expStage}
                        </Link>
                        {!forceOpenAll && stageLessons.length > 3 ? (
                          <button
                            type="button"
                            className="bp-btn-surface bp-compact"
                            onClick={() => handleToggleStage(stage.id)}
                          >
                            {isOpen ? '收起列表' : `展开全部 ${stageLessons.length} 课`}
                          </button>
                        ) : null}
                      </div>
                    </div>

                    <p className="mt-1.5 mb-1 text-xs leading-relaxed text-muted-foreground">
                      阶段里程碑：{stage.milestone}（解锁{' '}
                      <code className="font-mono text-foreground">{stage.unlockFiles}</code>）
                    </p>

                    <div className="flex flex-col">
                      {shown.map(lesson => {
                        const status = loaded
                          ? statusByLessonId[lesson.id] ?? 'unstarted'
                          : 'unstarted';
                        const isResume =
                          loaded && summary.lastLessonId === lesson.id;
                        const actionLabel = isResume
                          ? '继续本课 →'
                          : status === 'passed'
                            ? '回看补丁 →'
                            : '开始课时 →';

                        return (
                          <Link
                            key={lesson.id}
                            href={`/project/${lesson.id}`}
                            className="bp-lesson-row"
                            data-resume={isResume ? 'true' : undefined}
                          >
                            <div>
                              {status === 'passed' ? (
                                <span
                                  className="bp-st-dot-pass"
                                  title="已通过验收"
                                  aria-label="已通过验收"
                                >
                                  ✓
                                </span>
                              ) : status === 'dialog-completed' ? (
                                <span
                                  className="bp-st-dot-chat"
                                  title="已完成对话 · 待跑验收"
                                  aria-label="已完成对话 · 待跑验收"
                                />
                              ) : (
                                <span
                                  className="bp-st-dot-idle"
                                  title="未开始"
                                  aria-label="未开始"
                                />
                              )}
                            </div>
                            <div className="font-mono text-xs text-muted-foreground bp-tabular">
                              {lesson.seq}
                            </div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-foreground">
                                {lesson.title}
                              </span>
                              {!lesson.core && !lesson.optional ? (
                                <span className="bp-role-tag" data-tone="neutral">
                                  进阶
                                </span>
                              ) : null}
                              {lesson.challenge ? (
                                <span className="bp-role-tag" data-tone="agent">
                                  阶段挑战
                                </span>
                              ) : null}
                              {lesson.diagnostic ? (
                                <span className="bp-role-tag" data-tone="neutral">
                                  场景诊断
                                </span>
                              ) : null}
                              {isResume ? (
                                <span className="bp-role-tag" data-tone="builder">
                                  上次停留
                                </span>
                              ) : null}
                            </div>
                            <div className="bp-ls-meta font-mono text-xs text-muted-foreground whitespace-nowrap">
                              {lesson.primaryFile}
                              {lesson.legacyTopics.length > 0
                                ? ` · 原 ${lesson.legacyTopics.slice(0, 2).join(', ')}`
                                : ''}
                            </div>
                            <div className="bp-ls-go text-right text-xs font-medium text-primary whitespace-nowrap">
                              {actionLabel}
                            </div>
                          </Link>
                        );
                      })}
                    </div>

                    {hiddenCount > 0 ? (
                      <div className="pt-2">
                        <button
                          type="button"
                          className="bp-btn-quiet"
                          onClick={() => handleToggleStage(stage.id)}
                        >
                          继续展开其余 {hiddenCount} 节课时 ↓
                        </button>
                      </div>
                    ) : null}
                  </section>
                );
              })}

              {!filteredLessons.length ? (
                <div className="py-10 text-sm text-muted-foreground">
                  未找到匹配的课时。可以清空搜索词，或前往{' '}
                  <Link href="/knowledge-map" className="text-primary underline">
                    知识点映射表
                  </Link>{' '}
                  按原课号查找。
                </div>
              ) : null}

              {filter === 'all' && !query.trim() ? (
                <section id="electives" className="bp-stage-block">
                  <div className="bp-stage-head">
                    <h2 className="flex flex-wrap items-center gap-2.5 text-lg font-semibold tracking-tight text-foreground">
                      <span className="font-mono text-muted-foreground">E1 至 E10</span>
                      <span>选修与后续课程规划</span>
                      <span className="bp-role-tag" data-tone="neutral">
                        待上线 · 不阻塞必修毕业
                      </span>
                    </h2>
                  </div>
                  <p className="mt-1.5 mb-2 text-xs leading-relaxed text-muted-foreground">
                    以下专题保留原大纲目标与前置能力说明，尚未上线也没有可运行入口。独立 Web 聊天界面与完整 coding agent 不替代主线范围，也不阻塞业务助理毕业交付。
                  </p>
                  <div className="border-t border-border">
                    {futureCourses.map(course => (
                      <div key={course.id} id={course.id} className="bp-elective-row">
                        <div className="font-mono font-semibold text-muted-foreground">
                          {course.id.startsWith('E') ? course.id : '独立扩展'}
                        </div>
                        <div className="font-medium text-foreground">
                          {course.title}{' '}
                          <span className="text-xs font-normal text-muted-foreground">· 待上线</span>
                        </div>
                        <div className="text-foreground">目标：{course.goal}</div>
                        <div className="text-muted-foreground">前置：{course.prerequisite}</div>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>
          </div>

          <SiteFooter note="全部主线课时均在浏览器本地沙箱按确定性规则验收，不依赖外部编码模型密钥。" />
        </div>
      </main>
    </div>
  );
}
