'use client';

import { useEffect, useMemo, useRef } from 'react';
import {
  detectCodeLanguage,
  tokenizeSourceLines,
  type SupportedCodeLang,
} from '@/lib/code-view';
import { cn } from '@/lib/utils';
import { hangingIndentStyle, TokenLine } from './token-line';

export interface LineRange {
  start: number;
  end: number;
}

export interface ReadOnlyCodeViewProps {
  code: string;
  filePath?: string;
  lang?: SupportedCodeLang;
  focusLines?: LineRange | null;
  onLineClick?: (lineNumber: number) => void;
  ariaLabel?: string;
  className?: string;
}

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ReadOnlyCodeView({
  code,
  filePath,
  lang,
  focusLines,
  onLineClick,
  ariaLabel,
  className,
}: ReadOnlyCodeViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const resolvedLang = lang ?? (filePath ? detectCodeLanguage(filePath) : 'typescript');
  const lines = useMemo(() => tokenizeSourceLines(code, resolvedLang), [code, resolvedLang]);

  useEffect(() => {
    if (!focusLines || !containerRef.current) return;
    const row = containerRef.current.querySelector<HTMLElement>(`[data-line="${focusLines.start}"]`);
    if (!row) return;
    row.scrollIntoView({
      block: 'center',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [focusLines, filePath, code]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={ariaLabel ?? (filePath ? `${filePath} 只读源码` : '只读源码')}
      className={cn('bp-code-stage', className)}
    >
      <div className="bp-code-list">
        {lines.map(line => {
          const isFocused =
            focusLines != null &&
            line.lineNumber >= focusLines.start &&
            line.lineNumber <= focusLines.end;
          return (
            <div
              key={line.lineNumber}
              data-line={line.lineNumber}
              data-focused={isFocused ? 'true' : undefined}
              onClick={onLineClick ? () => onLineClick(line.lineNumber) : undefined}
              className={cn(
                'bp-code-row',
                isFocused && 'bp-code-row-focus',
                onLineClick && 'cursor-pointer hover:bg-muted/40',
              )}
            >
              <span className="bp-code-gutter" aria-hidden="true">
                {line.lineNumber}
              </span>
              <span className="bp-code-cell" style={hangingIndentStyle(line.text)}>
                <TokenLine tokens={line.tokens} />
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
