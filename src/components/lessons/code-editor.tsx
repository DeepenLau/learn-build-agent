'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronDownIcon, ChevronRightIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { applyEdit, diffEdit, foldView, lineAt, revealLine, shiftFolds, toFullEdit, type TextEdit } from '@/lib/lessons/fold';
import { isLineDone, realign, type PendingLine } from '@/lib/lessons/practice';
import { escapeHtml, highlightLines } from './highlight';

const LINE = 20;
const NO_FOLDS: ReadonlySet<number> = new Set();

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

/** 一行待写的代码：灰色占位里敲对的部分正常着色，敲错的部分标红，还没敲到的部分灰色显示；自己写的行只显示底色。 */
function pendingLineHtml(typed: string, mark: PendingLine, showGhost: boolean) {
  if (mark.free) return { html: highlightLines(typed)[0] ?? '', wrong: false };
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

const firstTodo = (lines: string[], pending: (PendingLine | null)[]) => pending.findIndex((m, i) => m && !isLineDone(lines[i] ?? '', m));

export function CodeEditor({ value, pending, showGhost, errorLine, flash, readOnly, onChange, onShortcut }: CodeEditorProps) {
  const textarea = useRef<HTMLTextAreaElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** 下次渲染后要放回的选区，用完整代码里的位置表示。 */
  const caret = useRef<{ from: number; to: number } | null>(null);
  const lines = value.split('\n');
  const highlighted = highlightLines(value);

  // 折起来的区域按起始行记录；代码从外面整个换掉（重置、格式化、看起点代码）时全部展开
  const [folds, setFolds] = useState({ source: value, closed: NO_FOLDS });
  const closed = folds.source === value ? folds.closed : NO_FOLDS;
  const view = foldView(value, closed);

  // 报错的行、要开始写的行被折起来时，先展开
  const [seen, setSeen] = useState({ errorLine, flash });
  if (seen.errorLine !== errorLine || seen.flash !== flash) {
    setSeen({ errorLine, flash });
    let next = closed;
    if (errorLine != null && errorLine !== seen.errorLine) next = revealLine(value, next, errorLine - 1);
    const first = flash && !seen.flash && pending ? firstTodo(lines, pending) : -1;
    if (first >= 0) next = revealLine(value, next, first);
    if (next !== closed) setFolds({ source: value, closed: next });
  }

  // 受控输入框里改了值之后，恢复光标位置
  useLayoutEffect(() => {
    const ta = textarea.current, sel = caret.current;
    if (sel == null || !ta) return;
    caret.current = null;
    const from = view.toVisible(sel.from), to = view.toVisible(sel.to);
    if (from != null && to != null) { ta.selectionStart = from; ta.selectionEnd = to; }
  });

  // 进入动手阶段时，滚到第一行待写处并把光标放在行尾
  useLayoutEffect(() => {
    const ta = textarea.current, sc = scroller.current;
    if (!ta || !sc) return;
    const first = pending ? firstTodo(lines, pending) : lines.findIndex((l) => /TODO/.test(l));
    if (first >= 0) sc.scrollTop = Math.max(0, view.rowOf(first) * LINE - 100);
    const at = view.toVisible(lineEndOffset(value, first));
    if (flash && pending && first >= 0 && !readOnly && at != null) {
      ta.focus();
      ta.selectionStart = ta.selectionEnd = at;
    }
    // 只在课时阶段切换时执行
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending === null, flash]);

  /** 提交完整代码的一次修改；nextCaret 是修改后光标在完整代码里的位置，被折起来时会先展开。 */
  const commit = (next: string, edit: TextEdit, nextCaret?: number) => {
    const marks = pending ? realign(lines, next.split('\n'), pending) : null;
    let nextClosed: ReadonlySet<number> = shiftFolds(value, closed, edit);
    if (nextCaret != null) {
      nextClosed = revealLine(next, nextClosed, lineAt(next, nextCaret));
      caret.current = { from: nextCaret, to: nextCaret };
    }
    setFolds({ source: next, closed: nextClosed });
    onChange(next, marks);
  };

  /** 把看得到的代码里的 [from, to) 换成 insert。typed 表示浏览器已经改好了输入框（普通输入）。 */
  const replace = (visible: TextEdit, typed?: { value: string; forward: boolean }) => {
    const edit = toFullEdit(view, visible, typed?.forward);
    const next = applyEdit(value, edit);
    const at = edit.from + edit.insert.length;
    // 普通输入时浏览器已经放好了光标；只有折叠跟着变了、输入框内容会被换掉时才要重新放
    const keep = typed && foldView(next, shiftFolds(value, closed, edit)).text === typed.value;
    commit(next, edit, keep ? undefined : at);
  };

  /** 把光标放到完整代码的某个位置，被折起来就先展开。 */
  const placeCaret = (ta: HTMLTextAreaElement, offset: number) => {
    const at = view.toVisible(offset);
    if (at != null) { ta.selectionStart = ta.selectionEnd = at; return; }
    caret.current = { from: offset, to: offset };
    setFolds({ source: value, closed: revealLine(value, closed, lineAt(value, offset)) });
  };

  const toggleFold = (line: number) => {
    const next = new Set(closed);
    if (!next.delete(line)) next.add(line);
    // 折叠会换掉输入框的内容，先记下选区；选区被折进去时，光标停在起始行末尾
    const ta = textarea.current;
    if (ta) {
      const after = foldView(value, next);
      const from = view.toFull(ta.selectionStart), to = view.toFull(ta.selectionEnd);
      const end = lineEndOffset(value, line);
      caret.current = after.toVisible(from) != null && after.toVisible(to) != null ? { from, to } : { from: end, to: end };
    }
    setFolds({ source: value, closed: next });
  };

  // 选区跨过折叠区时，复制和剪切带上藏起来的代码
  const onClipboard = (e: React.ClipboardEvent<HTMLTextAreaElement>, cut: boolean) => {
    const ta = e.currentTarget;
    if (!view.folded.size || ta.selectionStart === ta.selectionEnd) return;
    const edit = { from: view.toFull(ta.selectionStart), to: view.toFull(ta.selectionEnd), insert: '' };
    e.preventDefault();
    e.clipboardData.setData('text/plain', value.slice(edit.from, edit.to));
    if (cut && !readOnly) commit(applyEdit(value, edit), edit, edit.from);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); onShortcut(e.shiftKey ? 'submit' : 'run'); return; }
    const { selectionStart: a, selectionEnd: b } = ta;
    const row = ta.value.slice(0, a).split('\n').length - 1;
    const line = view.rows[row];
    const col = a - (ta.value.lastIndexOf('\n', a - 1) + 1);
    const mark = pending?.[line];
    // 行尾还显示灰色提示时按回车：跳到下面最近的待写行（跨过中间的注释等已有代码），不插入新行，灰色代码保持原位；
    // 灰色提示已经敲满（写对了、写法不同或提示被隐藏）时照常换行，下一行是空着的待写行时除外（见下）
    const nextPending = pending ? pending.findIndex((m, i) => i > line && m) : -1;
    const ghostTail = showGhost && !!mark && !mark.free && (lines[line] ?? '').length < mark.text.length;
    if (e.key === 'Enter' && !e.shiftKey && ghostTail && nextPending > line) {
      e.preventDefault();
      placeCaret(ta, lineEndOffset(value, nextPending));
      return;
    }
    // 在行尾按回车，紧挨着的下一行就是还空着的待写行：直接移过去。再插一行会让后面的灰色代码整体下移，留下多余的空行
    const rowEnd = ta.value.indexOf('\n', a);
    const atLineEnd = a === b && a === (rowEnd < 0 ? ta.value.length : rowEnd);
    const below = pending?.[line + 1];
    if (e.key === 'Enter' && !e.shiftKey && atLineEnd && below && (lines[line + 1] ?? '').trim() === '') {
      e.preventDefault();
      placeCaret(ta, lineEndOffset(value, line + 1));
      return;
    }
    // 待写行的开头按退格：回到上一行末尾，不把两行拼在一起
    if (e.key === 'Backspace' && mark && a === b && row > 0) {
      const indent = mark.text.match(/^\s*/)![0].length;
      if (col <= indent && lines[line].slice(0, col).trim() === '') {
        e.preventDefault();
        placeCaret(ta, lineEndOffset(value, view.rows[row - 1]));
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
        const joined = next.join('\n');
        commit(joined, diffEdit(value, joined), lineEndOffset(joined, target));
      }
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      replace({ from: a, to: b, insert: '  ' });
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const lineStart = ta.value.lastIndexOf('\n', a - 1) + 1;
      const before = ta.value.slice(lineStart, a);
      const indent = before.match(/^\s*/)![0] + (/[{[(]\s*$/.test(before) ? '  ' : '');
      replace({ from: a, to: b, insert: '\n' + indent });
    }
  };

  /** 折起来的区域里还有没写完的行。 */
  const hidesTodo = (head: number, last: number) => !!pending?.some((m, i) => i > head && i <= last && m && !isLineDone(lines[i] ?? '', m));

  return (
    <div ref={scroller} className="flex min-h-0 flex-1 overflow-auto bg-code-surface/60 font-mono text-[13px] leading-5">
      <div className="group/gutter sticky left-0 z-10 h-max min-h-full select-none bg-code-surface py-3 pr-1 pl-2.5">
        {view.rows.map((i) => {
          const line = lines[i];
          const mark = pending?.[i];
          const done = mark ? isLineDone(line, mark) : false;
          const wrong = mark && !mark.free && !done ? pendingLineHtml(line, mark, showGhost).wrong : false;
          const folded = view.folded.has(i);
          return (
            <div key={i} className="flex h-5 items-center">
              <span className={cn('min-w-6 text-right text-muted-foreground/60', mark && 'text-primary', done && 'text-role-agent', (wrong || errorLine === i + 1) && 'font-semibold text-destructive')}>{i + 1}</span>
              <span className="flex w-4 justify-end">
                {view.ranges.has(i) && (
                  <button
                    type="button"
                    aria-label={folded ? `展开第 ${i + 1} 行` : `折叠第 ${i + 1} 行`}
                    aria-expanded={!folded}
                    // 不抢输入框的焦点
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => toggleFold(i)}
                    className={cn(
                      'flex size-3.5 items-center justify-center rounded-sm text-muted-foreground transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring pointer-coarse:opacity-100',
                      folded ? 'text-foreground' : 'opacity-0 group-hover/gutter:opacity-100',
                    )}
                  >
                    {folded ? <ChevronRightIcon className="size-3" /> : <ChevronDownIcon className="size-3" />}
                  </button>
                )}
              </span>
            </div>
          );
        })}
      </div>
      {/* 这一层要撑到和代码一样大：输入框比代码小时会在内部自己滚动，光标就和底下的高亮文字错开 */}
      <div className={cn('relative h-max min-h-full w-max shrink-0 grow', flash && 'motion-safe:[&_.pending]:animate-pulse')}>
        <pre aria-hidden className="pointer-events-none m-0 min-h-full py-3 pr-4 pl-1 font-mono whitespace-pre text-foreground">
          {view.rows.map((i) => {
            const line = lines[i];
            const mark = pending?.[i];
            const done = mark ? isLineDone(line, mark) : false;
            const html = mark && !(done && !mark.free) ? pendingLineHtml(line, mark, showGhost).html : highlighted[i];
            const last = view.folded.get(i);
            return (
              <span
                key={i}
                className={cn(
                  '-mr-4 -ml-1 block h-5 pr-4 pl-1 transition-colors',
                  !pending && /TODO/.test(line) && 'bg-status-amber-soft',
                  mark && !done && 'pending bg-primary-soft',
                  errorLine === i + 1 && 'bg-destructive/10',
                )}
              >
                <span dangerouslySetInnerHTML={{ __html: html || ' ' }} />
                {last != null && (
                  <span className={cn('ml-1.5 rounded-sm px-1 text-muted-foreground', hidesTodo(i, last) ? 'bg-primary-soft text-primary' : 'bg-muted')}>⋯</span>
                )}
              </span>
            );
          })}
        </pre>
        <textarea
          ref={textarea}
          value={view.text}
          readOnly={readOnly}
          onChange={(e) => {
            const ta = e.currentTarget;
            const forward = (e.nativeEvent as InputEvent).inputType === 'deleteContentForward';
            replace(diffEdit(view.text, ta.value, ta.selectionEnd), { value: ta.value, forward });
          }}
          onKeyDown={onKeyDown}
          onCopy={(e) => onClipboard(e, false)}
          onCut={(e) => onClipboard(e, true)}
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
