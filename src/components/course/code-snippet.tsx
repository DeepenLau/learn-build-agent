'use client';

import { useMemo, type CSSProperties } from 'react';
import { tokenizeSourceLines, type SupportedCodeLang } from '@/lib/code-view';

export function CodeSnippet({
  code,
  lang = 'typescript',
}: {
  code: string;
  lang?: SupportedCodeLang;
}) {
  const lines = useMemo(() => tokenizeSourceLines(code, lang), [code, lang]);

  return (
    <code className="code-snippet">
      {lines.map((line, index) => (
        <span key={line.lineNumber}>
          {line.tokens.length > 0
            ? line.tokens.map((token, tokenIndex) => (
                <span
                  key={tokenIndex}
                  className="bp-code-token"
                  style={
                    {
                      '--shiki-light': token.lightColor,
                      '--shiki-dark': token.darkColor,
                    } as CSSProperties
                  }
                >
                  {token.text}
                </span>
              ))
            : line.text}
          {index < lines.length - 1 ? '\n' : ''}
        </span>
      ))}
    </code>
  );
}
