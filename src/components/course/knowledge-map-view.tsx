'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { CourseLink as Link } from '@/components/course/course-link';
import { useProjectProgressV2 } from '@/components/course/project-progress-v2-provider';
import { SiteFooter } from '@/components/course/site-footer';
import {
  filterKnowledgeMapRows,
  type KnowledgeMapCatalog,
  type KnowledgeMapCategoryFilter,
} from '@/lib/project-course/site-types';

const INITIAL_VISIBLE_ROWS = 28;

export interface KnowledgeMapViewProps {
  catalog: KnowledgeMapCatalog;
  initialQuery?: string;
  initialChapter?: string;
  initialCategory?: KnowledgeMapCategoryFilter;
}

export function KnowledgeMapView({
  catalog,
  initialQuery = '',
  initialChapter = 'all',
  initialCategory = 'all',
}: KnowledgeMapViewProps) {
  const { summary, loaded } = useProjectProgressV2();
  const [category, setCategory] = useState<KnowledgeMapCategoryFilter>(initialCategory);
  const [chapterId, setChapterId] = useState<string>(initialChapter);
  const [query, setQuery] = useState<string>(initialQuery);
  const [showAll, setShowAll] = useState<boolean>(false);
  const [expandedId, setExpandedId] = useState<string>(() => {
    const trimmed = initialQuery.trim();
    if (/^\d+\.\d+$/.test(trimmed)) return trimmed;
    return '';
  });

  const filteredRows = useMemo(
    () => filterKnowledgeMapRows(catalog.rows, { category, chapterId, query }),
    [catalog.rows, category, chapterId, query],
  );

  const shouldShowAll = showAll || Boolean(query.trim()) || chapterId !== 'all';
  const visibleRows = shouldShowAll
    ? filteredRows
    : filteredRows.slice(0, INITIAL_VISIBLE_ROWS);
  const remainingRowsCount = filteredRows.length - visibleRows.length;

  function syncUrlQuery(nextQuery: string) {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const trimmed = nextQuery.trim();
    if (trimmed) url.searchParams.set('q', trimmed);
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url.pathname + url.search);
  }

  function handleQueryChange(next: string) {
    setQuery(next);
    const trimmed = next.trim();
    if (/^\d+\.\d+$/.test(trimmed)) {
      setExpandedId(trimmed);
    }
    syncUrlQuery(next);
  }

  function handleSelectCategory(nextCat: KnowledgeMapCategoryFilter) {
    setCategory(nextCat);
    setShowAll(false);
  }

  function handleSelectChapter(nextCh: string) {
    setChapterId(nextCh);
    setShowAll(false);
  }

  return (
    <div className="bp-wrap bp-catalog-page">
      <header className="bp-catalog-header">
        <div className="bp-catalog-head-top">
          <div>
            <h1 className="bp-page-h1">原知识点与新版工程位置映射</h1>
            <p className="text-sm text-muted-foreground">
              保留原 17 章全部 {catalog.total} 个课号的能力目标，关联新版对话式课时、起止快照版本、源码行号锚点与检查规则版本；原 {catalog.counts.published} 节已发布旧课同时提供只读归档入口。
            </p>
          </div>
          <div>
            <Link href="/archive" className="bp-btn-surface bp-compact">
              打开旧版 64 课只读归档 (/archive)
            </Link>
          </div>
        </div>

        <div className="bp-filter-toolbar">
          <div className="bp-pill-group" role="tablist" aria-label="知识点归属筛选">
            <button
              type="button"
              role="tab"
              aria-selected={category === 'all'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('all')}
            >
              全部 ({catalog.counts.all})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === '主线'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('主线')}
            >
              主线 ({catalog.counts.main})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === '主线＋选修'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('主线＋选修')}
            >
              主线+选修 ({catalog.counts.mainAndElective})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === '选做'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('选做')}
            >
              E0 选做 ({catalog.counts.optional})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === '选修'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('选修')}
            >
              后续选修 ({catalog.counts.elective})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === 'published'}
              className="bp-filter-pill"
              onClick={() => handleSelectCategory('published')}
            >
              含旧版已发布正文 ({catalog.counts.published})
            </button>
          </div>

          <form
            action="/knowledge-map"
            onSubmit={event => {
              event.preventDefault();
              syncUrlQuery(query);
            }}
            className="bp-search-box"
          >
            <Search
              className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              value={query}
              onChange={event => handleQueryChange(event.target.value)}
              placeholder="输入原课号 0.8、4.1 或关键词检索"
              aria-label="搜索课号或知识点"
              className="bp-search-input"
            />
            {query ? (
              <button
                type="button"
                aria-label="清空知识点检索"
                onClick={() => handleQueryChange('')}
                className="absolute right-1.5 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </form>
        </div>
      </header>

      <div className="bp-blueprint-columns">
        <aside className="bp-spine" aria-label="原 17 章快速定位">
          <button
            type="button"
            className="bp-spine-btn"
            data-active={chapterId === 'all' ? 'true' : undefined}
            onClick={() => handleSelectChapter('all')}
          >
            <span>全部 17 章</span>
            <span className="font-mono text-xs text-muted-foreground bp-tabular">
              {catalog.total}
            </span>
          </button>
          {catalog.chapters.map(chapter => (
            <button
              key={chapter.id}
              type="button"
              className="bp-spine-btn"
              data-active={chapterId === chapter.id ? 'true' : undefined}
              onClick={() => handleSelectChapter(chapter.id)}
            >
              <span className="truncate">
                {chapter.id}. {chapter.title}
              </span>
              <span className="font-mono text-xs shrink-0 text-muted-foreground bp-tabular">
                {chapter.total}
              </span>
            </button>
          ))}
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 text-xs text-muted-foreground">
            <span role="status" className="bp-tabular">
              共匹配 {filteredRows.length} 个对应项
            </span>
            <span className="bp-hide-mobile">
              点击条目展开原验收要求、新版源码锚点、验收规则与旧课归档链接
            </span>
          </div>

          <div>
            {visibleRows.map(row => {
              const isExpanded = expandedId === row.id;
              const electives = row.positions.filter(position => position.startsWith('E'));

              return (
                <div
                  key={row.id}
                  id={`topic-${row.id}`}
                  className="bp-km-row-wrap"
                  data-expanded={isExpanded ? 'true' : undefined}
                >
                  <button
                    type="button"
                    className="bp-km-row-btn"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? '' : row.id)}
                  >
                    <span className="font-mono text-sm font-semibold text-primary bp-tabular">
                      {row.id}
                    </span>
                    <span className="text-sm font-medium text-foreground">{row.title}</span>
                    <span className="bp-hide-mobile flex items-center gap-1.5 whitespace-nowrap">
                      {row.category === '选做' ? (
                        <span className="bp-role-tag" data-tone="amber">
                          E0 选做
                        </span>
                      ) : row.category === '主线＋选修' ? (
                        <span className="bp-role-tag" data-tone="neutral">
                          主线+选修
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {row.category.replace('＋', '+')}
                        </span>
                      )}
                      {row.published ? (
                        <span className="text-xs text-muted-foreground">· 含旧课</span>
                      ) : null}
                    </span>
                    <span className="bp-km-col-pos font-mono text-xs text-muted-foreground">
                      新版位置：{row.positions.join(', ')}
                      {row.lessons.length ? `（${row.lessons.length} 课）` : ''}
                    </span>
                    <span className="bp-km-col-act text-right text-xs text-muted-foreground whitespace-nowrap">
                      {isExpanded ? '收起详情 ▴' : '映射详情 ▾'}
                    </span>
                  </button>

                  {isExpanded ? (
                    <div className="bp-km-detail">
                      <p className="bp-prose-limit text-xs leading-relaxed text-muted-foreground">
                        <strong className="font-semibold text-foreground">原能力验收要求：</strong>
                        {row.requirement}
                      </p>

                      {row.lessons.length > 0 ? (
                        <div className="border-t border-border">
                          {row.lessons.map(lesson => {
                            const status = loaded
                              ? summary.statusByLessonId[lesson.id] ?? 'unstarted'
                              : 'unstarted';
                            return (
                              <div key={lesson.id} className="bp-km-mapped-item">
                                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono font-semibold text-primary">
                                      {lesson.stage}
                                    </span>
                                    <strong className="font-medium text-foreground">
                                      {lesson.title}
                                    </strong>
                                    {status === 'passed' ? (
                                      <span className="bp-role-tag" data-tone="agent">
                                        已通过验收
                                      </span>
                                    ) : status === 'dialog-completed' ? (
                                      <span className="bp-role-tag" data-tone="builder">
                                        已完成对话
                                      </span>
                                    ) : (
                                      <span className="bp-role-tag" data-tone="neutral">
                                        未开始
                                      </span>
                                    )}
                                    <span className="font-mono text-xs text-muted-foreground bp-tabular">
                                      {lesson.starterVersion} → {lesson.referenceVersion} ·{' '}
                                      <Link
                                        href={`/project/${lesson.id}#project-checks`}
                                        className="text-muted-foreground underline hover:text-primary"
                                      >
                                        检查规则 v{lesson.checksVersion}
                                      </Link>
                                    </span>
                                  </div>
                                  {lesson.code.length > 0 ? (
                                    <div className="flex flex-wrap gap-2 font-mono text-xs">
                                      {lesson.code.map((loc, idx) => (
                                        <Link
                                          key={`${loc.version}-${loc.file}-${loc.startLine}-${idx}`}
                                          href={`/project/${lesson.id}#${loc.anchor}`}
                                          className="rounded border border-border bg-background px-2 py-0.5 text-muted-foreground no-underline hover:border-primary hover:text-primary"
                                        >
                                          {loc.version === 'starter'
                                            ? '起点'
                                            : loc.version === 'intermediate'
                                              ? '初版'
                                              : '参考'}{' '}
                                          · {loc.file}:{loc.startLine}-{loc.endLine}
                                        </Link>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="font-mono text-xs text-muted-foreground">
                                      工程入口：{lesson.entry}
                                    </div>
                                  )}
                                </div>
                                <Link
                                  href={`/project/${lesson.id}`}
                                  className="bp-btn-surface bp-compact shrink-0"
                                >
                                  进入新版课时 →
                                </Link>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-xs text-muted-foreground">
                          归属后续选修规划（{row.positions.join('、')}），尚未上线，不阻塞当前 108 课主线毕业验收。
                        </div>
                      )}

                      {electives.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>对应选修范围：</span>
                          {electives.map(position => (
                            <Link
                              key={position}
                              href={`/curriculum#${position}`}
                              className="text-primary underline"
                            >
                              {position} 选修范围与上线状态
                            </Link>
                          ))}
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        {row.published ? (
                          <Link href={`/lessons/${row.id}`} className="bp-text-link text-xs">
                            查看旧版 {row.id} 只读归档原文与单课旧草稿 (/lessons/{row.id}) ↗
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">
                            原大纲规划条目（旧版未发布单文件正文，
                            <Link href={`/lessons/${row.id}`} className="underline hover:text-primary">
                              查看旧链接归档页
                            </Link>
                            ）
                          </span>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}

            {remainingRowsCount > 0 ? (
              <div className="py-4">
                <button
                  type="button"
                  className="bp-btn-surface bp-compact"
                  onClick={() => setShowAll(true)}
                >
                  在当前筛选下展开其余 {remainingRowsCount} 条原课号（共 {filteredRows.length} 条）
                </button>
              </div>
            ) : null}

            {!filteredRows.length ? (
              <div className="py-10 text-sm text-muted-foreground">
                当前筛选与关键词下没有匹配的原课号，请清空检索词或切换分类。
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <SiteFooter note="旧版单课手动完成标记不自动折算为新版验收通过，新版进度以沙箱实际行为验收为准。" />
    </div>
  );
}
