'use client';

import { useMemo, useState } from 'react';
import { FolderTree, Search, X } from 'lucide-react';
import {
  ReadOnlyCodeView,
  ReadOnlyDiffView,
  type DiffFocusRange,
  type LineRange,
} from '@/components/code-view';
import { Button } from '@/components/ui/button';
import type { ProjectDiffSummary } from '@/lib/code-view';
import type { ProjectSource } from '@/lib/execution/types';
import type { SnapshotTarget } from '@/lib/project-course/conversation';
import { categorizeProjectFiles } from '@/lib/project-course/workspace-helpers';
import { cn } from '@/lib/utils';

export type CodeStageViewMode = 'diff' | 'full' | 'starter';

export interface CodeReviewStageProps {
  isDiagnostic: boolean;
  mountedProject: ProjectSource;
  mountedSnapshot: SnapshotTarget;
  conversationSnapshot: SnapshotTarget;
  inspectedSnapshot?: SnapshotTarget | null;
  diffBaseProject: ProjectSource;
  diffTargetProject: ProjectSource;
  diffSummary: ProjectDiffSummary | null;
  relatedFiles: readonly string[];
  activeFile: string;
  viewMode: CodeStageViewMode;
  focusLines: LineRange | null;
  revealDiff: boolean;
  revealKey: number;
  onSelectFile: (filePath: string) => void;
  onChangeViewMode: (mode: CodeStageViewMode) => void;
  onRevealComplete: () => void;
  onLineClick?: (lineNumber: number) => void;
}

const SNAPSHOT_LABEL: Record<SnapshotTarget, string> = {
  starter: '练习起点',
  intermediate: '初版快照',
  reference: '参考实现',
};

export function CodeReviewStage({
  isDiagnostic,
  mountedProject,
  mountedSnapshot,
  conversationSnapshot,
  inspectedSnapshot = null,
  diffBaseProject,
  diffTargetProject,
  diffSummary,
  relatedFiles,
  activeFile,
  viewMode,
  focusLines,
  revealDiff,
  revealKey,
  onSelectFile,
  onChangeViewMode,
  onRevealComplete,
  onLineClick,
}: CodeReviewStageProps) {
  const [treeOpen, setTreeOpen] = useState(false);
  const [treeQuery, setTreeQuery] = useState('');

  const categorized = useMemo(
    () => categorizeProjectFiles(mountedProject, diffSummary, relatedFiles, activeFile),
    [mountedProject, diffSummary, relatedFiles, activeFile],
  );

  const normalizedQuery = treeQuery.trim().toLocaleLowerCase();
  const filterItems = (items: typeof categorized.allFiles) =>
    normalizedQuery
      ? items.filter(item => item.path.toLocaleLowerCase().includes(normalizedQuery))
      : items;

  const filteredChanged = filterItems(categorized.changed);
  const filteredRelated = filterItems(categorized.related);
  const filteredOther = filterItems(categorized.other);

  const hasGeneratedCode = !isDiagnostic && conversationSnapshot !== 'starter';
  const isInspectingDeepLink = !isDiagnostic && inspectedSnapshot !== null && inspectedSnapshot !== conversationSnapshot;
  const effectiveViewMode: CodeStageViewMode = isDiagnostic
    ? 'full'
    : isInspectingDeepLink
      ? (inspectedSnapshot === 'starter' ? 'starter' : 'full')
      : hasGeneratedCode
        ? viewMode
        : 'starter';

  const isComparingStarter = hasGeneratedCode && effectiveViewMode === 'starter';
  const safeFile = Object.hasOwn(mountedProject.files, activeFile)
    ? activeFile
    : mountedProject.entry;

  const diffFocus: DiffFocusRange | null = focusLines
    ? { start: focusLines.start, end: focusLines.end, side: 'new' }
    : null;

  return (
    <section
      aria-label="多文件只读源码与代码变更审阅台"
      className="flex h-full min-h-0 flex-col bg-[var(--code-surface)]"
    >
      {/* 40px single-tier code toolbar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3">
        <div className="flex h-full min-w-0 flex-1 items-center gap-1.5">
          {categorized.useFileTree ? (
            <Button
              type="button"
              variant={treeOpen ? 'secondary' : 'ghost'}
              size="xs"
              aria-expanded={treeOpen}
              aria-label="展开或收起分组文件树"
              onClick={() => setTreeOpen(prev => !prev)}
              className="shrink-0 gap-1 font-mono text-xs tabular-nums"
            >
              <FolderTree className="size-3.5" aria-hidden="true" />
              <span>{categorized.allFiles.length}</span>
            </Button>
          ) : null}

          <div
            role="tablist"
            aria-label="工程文件标签"
            className="flex h-full min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]"
          >
            {categorized.pinnedTabs.map(tab => {
              const selected = tab.path === safeFile;
              return (
                <button
                  key={tab.path}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  title={tab.path}
                  onClick={() => onSelectFile(tab.path)}
                  className={cn(
                    'inline-flex h-full shrink-0 items-center gap-1.5 border-b-2 px-2.5 font-mono text-xs transition-colors',
                    selected
                      ? 'border-primary font-semibold text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{categorized.useFileTree ? tab.shortName : tab.path}</span>
                  {!isDiagnostic && tab.status !== 'unchanged' ? (
                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                      <span className="text-[var(--diff-add-num)]">+{tab.added}</span>
                      {tab.removed > 0 ? (
                        <span className="text-[var(--diff-del-num)]">-{tab.removed}</span>
                      ) : null}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            data-mounted-snapshot={mountedSnapshot}
            className={cn(
              'hidden items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-medium lg:inline-flex',
              isComparingStarter || isInspectingDeepLink
                ? 'bg-[var(--status-amber-soft)] text-[var(--status-amber)]'
                : 'bg-muted text-muted-foreground',
            )}
          >
            <span>
              {isInspectingDeepLink
                ? `锚点定位：${SNAPSHOT_LABEL[mountedSnapshot]}`
                : `沙箱挂载：${SNAPSHOT_LABEL[mountedSnapshot]}${isComparingStarter ? '（对照中）' : ''}`}
            </span>
          </span>

          {isDiagnostic ? (
            <span className="rounded-[5px] border border-border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
              只读完整源码
            </span>
          ) : hasGeneratedCode ? (
            <div
              role="group"
              aria-label="代码视图切换"
              className="inline-flex h-7 items-center rounded-[5px] border border-border bg-muted/70 p-0.5 text-xs"
            >
              {(
                [
                  ['diff', '本次 Diff'],
                  ['full', '完整源码'],
                  ['starter', '练习起点'],
                ] as const
              ).map(([mode, label]) => {
                const active = effectiveViewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChangeViewMode(mode)}
                    className={cn(
                      'h-6 rounded-[4px] px-2 text-xs transition-colors',
                      active
                        ? 'bg-background font-semibold text-foreground shadow-2xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="rounded-[5px] border border-border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
              练习起点
            </span>
          )}
        </div>
      </div>

      {/* Main split: optional 204px grouped file tree + Light DOM code/diff stage */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {categorized.useFileTree && treeOpen ? (
          <aside
            aria-label="分组工程文件树"
            className="flex w-[204px] shrink-0 flex-col border-r border-border bg-[var(--bg-canvas)]"
          >
            <div className="border-b border-border p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="过滤工程文件名"
                  placeholder="过滤文件名…"
                  value={treeQuery}
                  onChange={event => setTreeQuery(event.target.value)}
                  className="h-7 w-full rounded-[4px] border border-border bg-background pr-6 pl-7 font-mono text-xs text-foreground outline-none focus:border-primary"
                />
                {treeQuery ? (
                  <button
                    type="button"
                    aria-label="清除文件过滤"
                    onClick={() => setTreeQuery('')}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-1.5 py-2 text-xs">
              {(
                [
                  ['本课变更', filteredChanged],
                  ['本课关联', filteredRelated],
                  ['累计工程模块', filteredOther],
                ] as const
              ).map(([groupTitle, items]) => {
                if (items.length === 0) return null;
                return (
                  <div key={groupTitle} className="mb-3">
                    <div className="px-2 pb-1 text-[11px] font-semibold text-muted-foreground">
                      {groupTitle}（{items.length}）
                    </div>
                    <ul className="flex flex-col gap-0.5">
                      {items.map(item => {
                        const current = item.path === safeFile;
                        return (
                          <li key={item.path}>
                            <button
                              type="button"
                              aria-current={current ? 'true' : undefined}
                              title={item.path}
                              onClick={() => onSelectFile(item.path)}
                              className={cn(
                                'flex w-full items-center justify-between gap-1.5 rounded-[4px] px-2 py-1 text-left font-mono text-xs transition-colors',
                                current
                                  ? 'bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-foreground)]'
                                  : 'text-foreground/80 hover:bg-muted hover:text-foreground',
                              )}
                            >
                              <span className="truncate">{item.shortName}</span>
                              {!isDiagnostic && item.status !== 'unchanged' ? (
                                <span className="shrink-0 text-[11px] tabular-nums text-[var(--diff-add-num)]">
                                  +{item.added}
                                </span>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}

              {filteredChanged.length === 0 &&
              filteredRelated.length === 0 &&
              filteredOther.length === 0 ? (
                <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                  没有匹配的文件
                </p>
              ) : null}
            </div>
          </aside>
        ) : null}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {effectiveViewMode === 'diff' ? (
            <ReadOnlyDiffView
              oldCode={diffBaseProject.files[safeFile]}
              newCode={diffTargetProject.files[safeFile]}
              filePath={safeFile}
              focusLines={diffFocus}
              reveal={revealDiff}
              revealKey={revealKey}
              onRevealComplete={onRevealComplete}
              onLineClick={onLineClick ? line => onLineClick(line) : undefined}
              className="flex-1"
            />
          ) : (
            <ReadOnlyCodeView
              code={mountedProject.files[safeFile] ?? ''}
              filePath={safeFile}
              focusLines={focusLines}
              onLineClick={onLineClick}
              className="flex-1"
            />
          )}
        </div>
      </div>
    </section>
  );
}
