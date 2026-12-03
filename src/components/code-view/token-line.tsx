'use client';

import type { CSSProperties } from 'react';
import type { DiffToken } from '@/lib/code-view';

function countLeadingSpaces(text: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') count += 1;
    else if (ch === '\t') count += 2;
    else break;
  }
  return count;
}

export function hangingIndentStyle(text: string): CSSProperties | undefined {
  const indentCh = Math.min(countLeadingSpaces(text), 10);
  if (indentCh <= 0) return undefined;
  return {
    paddingLeft: `calc(8px + ${indentCh}ch)`,
    textIndent: `-${indentCh}ch`,
  };
}

export function TokenLine({
  tokens,
  emphasisKind,
}: {
  tokens: readonly DiffToken[];
  emphasisKind?: 'add' | 'del';
}) {
  if (tokens.length === 0) return <>&nbsp;</>;
  return (
    <>
      {tokens.map((token, index) => {
        const emphasisClass =
          token.emphasized && emphasisKind === 'add'
            ? ' bp-diff-word-add'
            : token.emphasized && emphasisKind === 'del'
              ? ' bp-diff-word-del'
              : '';
        const style = {
          '--shiki-light': token.lightColor,
          '--shiki-dark': token.darkColor,
        } as CSSProperties;
        return (
          <span key={index} className={`bp-code-token${emphasisClass}`} style={style}>
            {token.text}
          </span>
        );
      })}
    </>
  );
}
