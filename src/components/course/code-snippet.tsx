'use client';

import { useEffect, useState } from 'react';
import type { Token } from 'monaco-editor';
import { loadEditor } from './code-editor';

export function CodeSnippet({ code }: { code: string }) {
  const [highlighted, setHighlighted] = useState<{ code: string; tokens: Token[][] } | null>(null);
  useEffect(() => {
    let active = true;
    void loadEditor().then(async monaco => {
      // Colorize waits for the lazy TypeScript tokenizer before synchronous tokenization.
      await monaco.editor.colorize(code, 'typescript', {});
      if (active) setHighlighted({ code, tokens: monaco.editor.tokenize(code, 'typescript') });
    }).catch(() => { /* Keep the readable source if the editor resources are unavailable. */ });
    return () => { active = false; };
  }, [code]);

  const lines = code.split('\n');
  return <code className="code-snippet">{highlighted?.code === code ? lines.map((line, index) => {
    const tokens = highlighted.tokens[index] ?? [];
    return <span key={index}>{tokens.length ? tokens.map((token, i) => <span key={token.offset} data-token={token.type.split('.')[0]}>{line.slice(token.offset, tokens[i + 1]?.offset)}</span>) : line}{index < lines.length - 1 ? '\n' : ''}</span>;
  }) : code}</code>;
}
