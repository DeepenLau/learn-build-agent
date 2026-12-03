'use client';

import { useEffect, useMemo, useRef, type CSSProperties } from 'react';

interface CodeToken {
  kind: 'plain' | 'kw' | 'str' | 'cm' | 'ty' | 'num';
  text: string;
}

const KEYWORDS = new Set([
  'export', 'import', 'from', 'const', 'let', 'var', 'function', 'async', 'await',
  'return', 'if', 'else', 'for', 'while', 'try', 'catch', 'finally', 'throw', 'new',
  'type', 'interface', 'readonly', 'as', 'switch', 'case', 'default', 'break', 'continue',
  'true', 'false', 'null', 'undefined', 'typeof', 'instanceof', 'in', 'of',
]);

function tokenizeLine(line: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let i = 0;
  while (i < line.length) {
    if (line[i] === '/' && line[i + 1] === '/') {
      tokens.push({ kind: 'cm', text: line.slice(i) });
      break;
    }
    if (line[i] === "'" || line[i] === '"' || line[i] === '`') {
      const quote = line[i];
      let end = i + 1;
      while (end < line.length) {
        if (line[end] === '\\') { end += 2; continue; }
        if (line[end] === quote) { end += 1; break; }
        end += 1;
      }
      tokens.push({ kind: 'str', text: line.slice(i, end) });
      i = end;
      continue;
    }
    if (/[0-9]/.test(line[i]) && (i === 0 || !/[a-zA-Z0-9_$]/.test(line[i - 1]))) {
      let end = i + 1;
      while (end < line.length && /[0-9._]/.test(line[end])) end += 1;
      tokens.push({ kind: 'num', text: line.slice(i, end) });
      i = end;
      continue;
    }
    if (/[a-zA-Z_$]/.test(line[i])) {
      let end = i + 1;
      while (end < line.length && /[a-zA-Z0-9_$]/.test(line[end])) end += 1;
      const word = line.slice(i, end);
      if (KEYWORDS.has(word)) {
        tokens.push({ kind: 'kw', text: word });
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word)) {
        tokens.push({ kind: 'ty', text: word });
      } else {
        tokens.push({ kind: 'plain', text: word });
      }
      i = end;
      continue;
    }
    let end = i + 1;
    while (end < line.length && !/['"`/0-9a-zA-Z_$]/.test(line[end])) end += 1;
    tokens.push({ kind: 'plain', text: line.slice(i, end) });
    i = end;
  }
  return tokens;
}

function leadingSpaces(text: string): number {
  const match = text.match(/^([ \t]+)/);
  if (!match) return 0;
  let width = 0;
  for (const ch of match[1]) width += ch === '\t' ? 2 : 1;
  return Math.min(width, 20);
}

/**
 * Lightweight zero-worker TypeScript read-only code viewer with hanging indent
 * and 3px jade focus line probe (used in standalone; /experience injects Shiki ReadOnlyCodeView).
 */
export function LightweightCodePane({
  code,
  filePath,
  focusLine,
  onLineClick,
}: {
  code: string;
  filePath: string;
  focusLine?: number | null;
  onLineClick?: (line: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => code.split('\n').map((text, idx) => ({
    lineNumber: idx + 1,
    indent: leadingSpaces(text),
    tokens: tokenizeLine(text),
  })), [code]);

  useEffect(() => {
    if (!focusLine || !ref.current) return;
    const row = ref.current.querySelector<HTMLElement>(`[data-line="${focusLine}"]`);
    if (!row) return;
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }, [focusLine, filePath, code]);

  return (
    <div ref={ref} className="baw-code-lines" role="region" aria-label={`${filePath} 只读源码`}>
      {lines.map(row => {
        const focused = focusLine != null && row.lineNumber === focusLine;
        const style: CSSProperties | undefined = row.indent > 0
          ? { paddingLeft: `calc(8px + ${row.indent}ch)`, textIndent: `-${row.indent}ch` }
          : undefined;
        return (
          <div
            key={row.lineNumber}
            data-line={row.lineNumber}
            data-focused={focused ? 'true' : undefined}
            className={`baw-code-line${focused ? ' focused' : ''}${onLineClick ? ' clickable' : ''}`}
            onClick={onLineClick ? () => onLineClick(row.lineNumber) : undefined}
          >
            <span className="baw-ln" aria-hidden="true">{row.lineNumber}</span>
            <span className="baw-lc" style={style}>
              {row.tokens.length ? row.tokens.map((tok, idx) => (
                tok.kind === 'plain'
                  ? tok.text
                  : <span key={idx} className={`baw-syn-${tok.kind}`}>{tok.text}</span>
              )) : ' '}
            </span>
          </div>
        );
      })}
    </div>
  );
}
