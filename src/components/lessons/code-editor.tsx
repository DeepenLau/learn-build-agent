'use client';

import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { isLineDone, realign, type PendingLine } from '@/lib/lessons/practice';
import { escapeHtml, highlightLines } from './highlight';

const LINE = 20;

interface CodeEditorProps {
  value: string;
  /** 动手阶段的待写标记，与代码逐行对齐；观察阶段为 null。 */
  pending: (PendingLine | null)[] | null;
  showGhost: boolean;
  errorLine: number | null;
  /** 刚进入动手阶段：闪一下待写区域，并把光标放到第一行待写处。 */
  flash: boolean;
  readOnly?: boolean;
  onChange: (value: string, pending: (PendingLine | null)[] | null) => void;
  onShortcut: (mode: 'run' | 'submit') => void;
}

/** 一行灰色占位：敲对的部分正常着色，敲错的部分标红，还没敲到的部分灰色显示。 */
function pendingLineHtml(typed: string, mark: PendingLine, showGhost: boolean) {
  if (mark.free) return { html: typed.trim() === '' ? escapeHtml(typed) + '<span class="text-muted-foreground/60">✎</span>' : highlightLines(typed)[0] ?? '', wrong: false };
  let k = 0;
  while (k < typed.length && k < mark.text.length && typed[k] === mark.text[k]) k++;
  const good = highlightLines(typed.slice(0, k))[0] ?? '';
  const bad = typed.length > k ? `<span class="text-destructive underline decoration-wavy decoration-destructive underline-offset-4">${escapeHtml(typed.slice(k))}</span>` : '';
  const tail = showGhost && typed.length < mark.text.length ? `<span class="text-muted-foreground/55">${escapeHtml(mark.text.slice(typed.length))}</span>` : '';
  return { html: good + bad + tail, wrong: typed.length > k };
}

function lineEndOffset(value: string, line: number) {
  const lines = value.split('\n');
  let pos = 0;
  for (let i = 0; i < line; i++) pos += lines[i].length + 1;
  return pos + (lines[line]?.length ?? 0);
}

export function CodeEditor({ value, pending, showGhost, errorLine, flash, readOnly, onChange, onShortcut }: CodeEditorProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const caret = useRef<number | null>(null);
  const lines = value.split('\n');
  const highlighted = highlightLines(value);

  // 受控输入框里改了值之后，恢复光标位置
  useLayoutEffect(() => {
    if (caret.current != null && textarea.current) {
      textarea.current.selectionStart = textarea.current.selectionEnd = caret.current;
      caret.current = null;
    }
  });

  // 进入动手阶段时，滚到第一行待写处并把光标放在行尾
  useLayoutEffect(() => {
    const ta = textarea.current, sc = scroller.current;
    if (!ta || !sc) return;
    const current = ta.value.split('\n');
    const first = pending ? pending.findIndex((m, i) => m && !isLineDone(current[i] ?? '', m)) : current.findIndex((l) => /TODO/.test(l));
    if (first >= 0) sc.scrollTop = Math.max(0, first * LINE - 100);
    if (flash && pending && first >= 0 && !readOnly) {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = lineEndOffset(ta.value, first);
    }
    // 只在课时阶段切换时执行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending === null, flash]);

  const commit = (next: string, nextCaret?: number) => {
    const marks = pending ? realign(value.split('\n'), next.split('\n'), pending) : null;
    if (nextCaret != null) caret.current = nextCaret;
    onChange(next, marks);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); onShortcut(e.shiftKey ? 'submit' : 'run'); return; }
    const { selectionStart: a, selectionEnd: b } = ta;
    const line = ta.value.slice(0, a).split('\n').length - 1;
    const col = a - (ta.value.lastIndexOf('\n', a - 1) + 1);
    const mark = pending?.[line];
    // 灰色占位行里按回车：跳到下面最近的待写行（跨过中间的注释等已有代码），不插入新行，灰色代码保持原位
    const nextPending = pending ? pending.findIndex((m, i) => i > line && m) : -1;
    if (e.key === 'Enter' && !e.shiftKey && mark && !mark.free && nextPending > line) {
      e.preventDefault();
      ta.selectionStart = ta.selectionEnd = lineEndOffset(ta.value, nextPending);
      return;
    }
    // 待写行的开头按退格：回到上一行末尾，不把两行拼在一起
    if (e.key === 'Backspace' && mark && a === b && line > 0) {
      const indent = mark.text.match(/^\s*/)![0].length;
      if (col <= indent && lines[line].slice(0, col).trim() === '') {
        e.preventDefault();
        ta.selectionStart = ta.selectionEnd = lineEndOffset(ta.value, line - 1);
        return;
      }
    }
    // 灰色占位行里按 Tab：补全光标所在的整段连续灰色行（敲错的部分一并改正），光标跳到下一处还没写的行尾
    if (e.key === 'Tab' && !e.shiftKey && showGhost && pending && mark && !mark.free && !ta.value.slice(a, b).includes('\n')) {
      const isGhost = (i: number) => !!pending[i] && !pending[i]!.free;
      let start = line, end = line;
      while (start > 0 && isGhost(start - 1)) start--;
      while (end < lines.length - 1 && isGhost(end + 1)) end++;
      const next = lines.slice();
      for (let i = start; i <= end; i++) next[i] = pending[i]!.text;
      // 这一段已经写完时什么也不做，免得在敲对的行里插入空格
      e.preventDefault();
      if (next.some((l, i) => l !== lines[i])) {
        const undone = (i: number) => !!pending[i] && !isLineDone(next[i] ?? '', pending[i]!);
        let target = next.findIndex((_, i) => i > end && undone(i));
        if (target < 0) target = next.findIndex((_, i) => undone(i));
        if (target < 0) target = end;
        const value = next.join('\n');
        commit(value, lineEndOffset(value, target));
      }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      commit(ta.value.slice(0, a) + '  ' + ta.value.slice(b), a + 2);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = ta.value.lastIndexOf('\n', a - 1) + 1;
      const before = ta.value.slice(lineStart, a);
      const indent = before.match(/^\s*/)![0] + (/[{[(]\s*$/.test(before) ? '  ' : '');
      commit(ta.value.slice(0, a) + '\n' + indent + ta.value.slice(b), a + 1 + indent.length);
    }
  };

  return (
    <div ref={scroller} className="flex min-h-0 flex-1 overflow-auto bg-code-surface/60 font-mono text-[13px] leading-5">
      <div className="sticky left-0 z-10 h-max min-h-full min-w-11 select-none bg-code-surface py-3 pr-2.5 pl-3 text-right">
        {lines.map((line, i) => {
          const mark = pending?.[i];
          const done = mark ? isLineDone(line, mark) : false;
          const wrong = mark && !mark.free && !done ? pendingLineHtml(line, mark, showGhost).wrong : false;
          return (
            <div key={i} className={cn('h-5 text-muted-foreground/60', mark && 'text-primary', done && 'text-role-agent', (wrong || errorLine === i + 1) && 'font-semibold text-destructive')}>{i + 1}</div>
          );
        })}
      </div>
      {/* 这一层要撑到和代码一样大：输入框比代码小时会在内部自己滚动，光标就和底下的高亮文字错开 */}
      <div className={cn('relative h-max min-h-full w-max shrink-0 grow', flash && 'motion-safe:[&_.pending]:animate-pulse')}>
        <pre aria-hidden className="pointer-events-none m-0 min-h-full py-3 pr-4 pl-1 font-mono whitespace-pre text-foreground">
          {lines.map((line, i) => {
            const mark = pending?.[i];
            const done = mark ? isLineDone(line, mark) : false;
            const html = mark && !(done && !mark.free) ? pendingLineHtml(line, mark, showGhost).html : highlighted[i];
            return (
              <span
                key={i}
                className={cn(
                  '-mr-4 -ml-1 block h-5 pr-4 pl-1 transition-colors',
                  !pending && /TODO/.test(line) && 'bg-status-amber-soft',
                  mark && !done && 'pending bg-primary-soft',
                  errorLine === i + 1 && 'bg-destructive/10',
                )}
                dangerouslySetInnerHTML={{ __html: html || ' ' }}
              />
            );
          })}
        </pre>
        <textarea
          ref={textarea}
          value={value}
          readOnly={readOnly}
          onChange={(e) => commit(e.target.value)}
          onKeyDown={onKeyDown}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          wrap="off"
          aria-label="代码编辑器"
          className="absolute inset-0 size-full resize-none overflow-hidden border-0 bg-transparent py-3 pr-4 pl-1 font-mono text-[13px] leading-5 whitespace-pre text-transparent caret-foreground outline-none selection:bg-primary/25"
        />
      </div>
    </div>
  );
}
