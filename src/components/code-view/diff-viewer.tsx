'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { computeFileDiff, type FileDiffModel, type SplitDiffCell } from '@/lib/code-view';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { hangingIndentStyle, TokenLine } from './token-line';

export type DiffViewMode = 'unified' | 'split';

export interface DiffFocusRange {
  start: number;
  end: number;
  side?: 'new' | 'old';
}

export interface ReadOnlyDiffViewProps {
  oldCode: string | undefined;
  newCode: string | undefined;
  filePath: string;
  diffModel?: FileDiffModel;
  viewMode?: DiffViewMode;
  context?: number;
  fullFile?: boolean;
  focusLines?: DiffFocusRange | null;
  onLineClick?: (lineNumber: number, side: 'new' | 'old') => void;
  /** Play 45ms/line reveal animation for freshly generated patches. */
  reveal?: boolean;
  /** Change this key to trigger a fresh reveal cycle when reveal is true. */
  revealKey?: string | number;
  revealIntervalMs?: number;
  onRevealComplete?: () => void;
  ariaLabel?: string;
  className?: string;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isLineInRange(lineNumber: number | null, range: DiffFocusRange | null | undefined): boolean {
  if (!range || lineNumber === null) return false;
  return lineNumber >= range.start && lineNumber <= range.end;
}

function SplitCell({
  cell,
  side,
  focused,
  onLineClick,
}: {
  cell: SplitDiffCell;
  side: 'old' | 'new';
  focused: boolean;
  onLineClick?: (lineNumber: number, side: 'new' | 'old') => void;
}) {
  const sig = cell.kind === 'add' ? '+' : cell.kind === 'del' ? '-' : '';
  return (
    <div
      data-line={cell.lineNumber ?? undefined}
      data-side={side}
      data-focused={focused ? 'true' : undefined}
      onClick={
        onLineClick && cell.lineNumber !== null
          ? () => onLineClick(cell.lineNumber!, side)
          : undefined
      }
      className={cn(
        'bp-diff-split-cell',
        cell.kind === 'add' && 'bp-code-row-add',
        cell.kind === 'del' && 'bp-code-row-del',
        cell.kind === 'empty' && 'bp-code-row-empty',
        focused && 'bp-code-row-focus',
        onLineClick && cell.lineNumber !== null && 'cursor-pointer',
      )}
    >
      <span className="bp-code-gutter" aria-hidden="true">
        {cell.lineNumber ?? ''}
      </span>
      <span className="bp-diff-sig" aria-hidden="true">
        {sig}
      </span>
      <span className="bp-code-cell" style={hangingIndentStyle(cell.text)}>
        {cell.kind === 'empty' ? (
          <>&nbsp;</>
        ) : (
          <TokenLine
            tokens={cell.tokens}
            emphasisKind={cell.kind === 'add' ? 'add' : cell.kind === 'del' ? 'del' : undefined}
          />
        )}
      </span>
    </div>
  );
}

export function ReadOnlyDiffView({
  oldCode,
  newCode,
  filePath,
  diffModel,
  viewMode = 'unified',
  context = 3,
  fullFile = false,
  focusLines,
  onLineClick,
  reveal = false,
  revealKey,
  revealIntervalMs = 45,
  onRevealComplete,
  ariaLabel,
  className,
}: ReadOnlyDiffViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const shouldFollowRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const onRevealCompleteRef = useRef(onRevealComplete);
  useEffect(() => {
    onRevealCompleteRef.current = onRevealComplete;
  }, [onRevealComplete]);

  const diff = useMemo(
    () => diffModel ?? computeFileDiff(oldCode, newCode, filePath, { context, fullFile }),
    [diffModel, oldCode, newCode, filePath, context, fullFile],
  );

  const totalRows = useMemo(() => {
    if (viewMode === 'split') {
      return diff.splitRows.reduce((count, row) => count + (row.kind === 'pair' ? 1 : 0), 0);
    }
    return diff.totalRevealableRows;
  }, [diff, viewMode]);

  const activeRevealSignature = reveal ? `${filePath}:${viewMode}:${revealKey ?? '0'}` : '';
  const [revealProgress, setRevealProgress] = useState<{ signature: string; count: number }>(() => ({
    signature: '',
    count: Number.MAX_SAFE_INTEGER,
  }));

  const isRevealing =
    reveal &&
    totalRows > 0 &&
    revealProgress.signature === activeRevealSignature &&
    revealProgress.count < totalRows;
  const visibleLimit =
    !reveal || revealProgress.signature !== activeRevealSignature
      ? totalRows
      : Math.min(revealProgress.count, totalRows);

  useEffect(() => {
    if (!reveal || totalRows === 0) return;
    if (prefersReducedMotion()) {
      onRevealCompleteRef.current?.();
      return;
    }

    shouldFollowRef.current = true;
    lastScrollTopRef.current = containerRef.current?.scrollTop ?? 0;

    let current = 1;
    let rafOrInit = false;
    const initTimer = window.setTimeout(() => {
      rafOrInit = true;
      setRevealProgress({ signature: activeRevealSignature, count: 1 });
    }, 0);

    const interval = window.setInterval(() => {
      if (!rafOrInit) return;
      current += 1;
      if (current >= totalRows) {
        window.clearInterval(interval);
        setRevealProgress({ signature: activeRevealSignature, count: totalRows });
        onRevealCompleteRef.current?.();
        return;
      }
      setRevealProgress({ signature: activeRevealSignature, count: current });
    }, Math.max(16, revealIntervalMs));

    return () => {
      window.clearTimeout(initTimer);
      window.clearInterval(interval);
    };
  }, [reveal, activeRevealSignature, totalRows, revealIntervalMs]);

  useEffect(() => {
    if (!isRevealing || !shouldFollowRef.current || !containerRef.current) return;
    const el = containerRef.current;
    el.scrollTop = el.scrollHeight;
    lastScrollTopRef.current = el.scrollTop;
  }, [isRevealing, visibleLimit]);

  useEffect(() => {
    if (!focusLines || !containerRef.current) return;
    const side = focusLines.side ?? 'new';
    const selector =
      viewMode === 'split'
        ? `[data-side="${side}"][data-line="${focusLines.start}"]`
        : `[data-line-${side}="${focusLines.start}"]`;
    const target =
      containerRef.current.querySelector<HTMLElement>(selector) ??
      containerRef.current.querySelector<HTMLElement>(`[data-line="${focusLines.start}"]`);
    if (!target) return;
    target.scrollIntoView({
      block: 'center',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [focusLines, viewMode, filePath]);

  function handleScroll() {
    const el = containerRef.current;
    if (!el) return;
    if (isRevealing && el.scrollTop < lastScrollTopRef.current - 4) {
      shouldFollowRef.current = false;
    }
    lastScrollTopRef.current = el.scrollTop;
  }

  function handleWheel(event: React.WheelEvent<HTMLDivElement>) {
    if (isRevealing && event.deltaY < 0) {
      shouldFollowRef.current = false;
    }
  }

  function handleSkipReveal() {
    shouldFollowRef.current = false;
    setRevealProgress({ signature: activeRevealSignature, count: totalRows });
    onRevealCompleteRef.current?.();
  }

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel ?? `${filePath} 代码变更`}
      onScroll={handleScroll}
      onWheel={handleWheel}
      className={cn('bp-code-stage', className)}
    >
      {isRevealing && (
        <Button
          type="button"
          size="xs"
          variant="outline"
          onClick={handleSkipReveal}
          className="bp-skip-reveal bg-background/95 shadow-xs"
        >
          跳过揭示
        </Button>
      )}

      {diff.status === 'unchanged' && !fullFile ? (
        <div className="px-4 py-6 text-xs text-muted-foreground">
          此文件与上一版本一致，无代码变更。
        </div>
      ) : viewMode === 'split' ? (
        <div className="bp-code-list">
          {diff.splitRows.map((row, index) => {
            if (row.kind === 'hunk') {
              return (
                <div key={`hunk-${index}`} className="bp-diff-hunk-header">
                  {row.header}
                </div>
              );
            }
            if (row.revealIndex >= visibleLimit) return null;
            const justRevealed = isRevealing && row.revealIndex === visibleLimit - 1;
            const leftFocused =
              (focusLines?.side === 'old' || focusLines?.side === undefined) &&
              row.left.kind === 'del' &&
              isLineInRange(row.left.lineNumber, focusLines);
            const rightFocused =
              (focusLines?.side ?? 'new') === 'new' &&
              isLineInRange(row.right.lineNumber, focusLines);

            return (
              <div
                key={`split-${index}`}
                className={cn('bp-diff-row-split', justRevealed && 'bp-code-row-revealing')}
              >
                <SplitCell
                  cell={row.left}
                  side="old"
                  focused={leftFocused}
                  onLineClick={onLineClick}
                />
                <SplitCell
                  cell={row.right}
                  side="new"
                  focused={rightFocused}
                  onLineClick={onLineClick}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bp-code-list">
          {diff.unifiedRows.map((row, index) => {
            if (row.kind === 'hunk') {
              return (
                <div key={`hunk-${index}`} className="bp-diff-hunk-header">
                  {row.header}
                </div>
              );
            }
            if (row.revealIndex >= visibleLimit) return null;
            const justRevealed = isRevealing && row.revealIndex === visibleLimit - 1;
            const targetSide = focusLines?.side ?? 'new';
            const lineForFocus = targetSide === 'old' ? row.oldLine : row.newLine;
            const isFocused = isLineInRange(lineForFocus, focusLines);
            const sig = row.kind === 'add' ? '+' : row.kind === 'del' ? '-' : ' ';
            const clickLine = row.newLine ?? row.oldLine;
            const clickSide: 'new' | 'old' = row.newLine !== null ? 'new' : 'old';

            return (
              <div
                key={`u-${index}`}
                data-line={clickLine ?? undefined}
                data-line-old={row.oldLine ?? undefined}
                data-line-new={row.newLine ?? undefined}
                data-diff-kind={row.kind}
                data-focused={isFocused ? 'true' : undefined}
                onClick={
                  onLineClick && clickLine !== null
                    ? () => onLineClick(clickLine, clickSide)
                    : undefined
                }
                className={cn(
                  'bp-diff-row-unified',
                  row.kind === 'add' && 'bp-code-row-add',
                  row.kind === 'del' && 'bp-code-row-del',
                  isFocused && 'bp-code-row-focus',
                  justRevealed && 'bp-code-row-revealing',
                  onLineClick && clickLine !== null && 'cursor-pointer',
                )}
              >
                <span className="bp-code-gutter" aria-hidden="true">
                  {row.oldLine ?? ''}
                </span>
                <span className="bp-code-gutter" aria-hidden="true">
                  {row.newLine ?? ''}
                </span>
                <span className="bp-diff-sig" aria-hidden="true">
                  {sig}
                </span>
                <span className="bp-code-cell" style={hangingIndentStyle(row.text)}>
                  <TokenLine
                    tokens={row.tokens}
                    emphasisKind={
                      row.kind === 'add' ? 'add' : row.kind === 'del' ? 'del' : undefined
                    }
                  />
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
