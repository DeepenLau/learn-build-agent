import { PlayIcon, SendIcon } from 'lucide-react';
import { highlightLines, pendingLineHtml } from '@/components/lessons/highlight';
import { lessons } from '@/lib/lessons/curriculum';
import { parsePractice } from '@/lib/lessons/practice';
import { cn } from '@/lib/utils';

// 首页预览：1.3 课的练习代码，前三行占位已经敲完，第四行敲到一半。样式和课时页编辑器保持一致。
const LESSON = lessons['tool-result'];
const DONE_LINES = 3;
const PARTIAL = '    call_id: call.';

function buildRows() {
  const { pending } = parsePractice(LESSON.practice);
  const source = LESSON.practice.split('\n').map((line) => (line.startsWith('@@') ? line.slice(2) : line));
  const highlighted = highlightLines(source.join('\n'));
  let seen = 0;
  const rows = source.map((text, i) => {
    const mark = pending[i];
    if (!mark) return { n: i + 1, html: highlighted[i], state: 'plain' as const };
    seen++;
    if (seen <= DONE_LINES) return { n: i + 1, html: highlighted[i], state: 'done' as const };
    const typed = seen === DONE_LINES + 1 ? PARTIAL : text.match(/^\s*/)![0];
    const { html } = pendingLineHtml(typed, mark, true);
    return { n: i + 1, html, state: seen === DONE_LINES + 1 ? ('caret' as const) : ('pending' as const), caretAt: typed.length };
  });
  const total = pending.filter(Boolean).length;
  // 只展示 runAgent 里从调用工具到返回的这一段
  const from = source.findIndex((l) => l.includes('const result = getWeather'));
  const to = source.findIndex((l, i) => i > from && l === '}');
  return { rows: rows.slice(from, to + 1), total };
}

export function EditorPreview({ className }: { className?: string }) {
  const { rows, total } = buildRows();
  return (
    <figure className={cn('overflow-hidden rounded-xl border bg-background shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.18)]', className)} aria-label={`课时 ${LESSON.num} 的编辑器：照着灰色占位代码敲`}>
      <div className="flex items-center gap-3 border-b bg-bg-canvas px-4 py-2.5 text-xs">
        <span className="font-mono text-foreground">{LESSON.file}</span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">照着灰色代码敲 · {DONE_LINES} / {total}</span>
        <span className="hidden h-1 w-20 overflow-hidden rounded-full bg-border sm:block">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${(DONE_LINES / total) * 100}%` }} />
        </span>
      </div>
      <div className="overflow-x-auto bg-code-surface/60 py-3">
        <pre className="w-max min-w-full font-mono text-[12.5px] leading-5">
          {rows.map((row) => (
            <span key={row.n} className={cn('flex pr-4', (row.state === 'pending' || row.state === 'caret') && 'bg-primary-soft')}>
              <span
                className={cn(
                  'w-11 flex-none pr-3 text-right text-muted-foreground/60 select-none',
                  (row.state === 'pending' || row.state === 'caret') && 'text-primary',
                  row.state === 'done' && 'text-role-agent',
                )}
              >
                {row.n}
              </span>
              {row.state === 'caret' ? (
                <span className="relative">
                  <span dangerouslySetInnerHTML={{ __html: row.html }} />
                  <span aria-hidden className="absolute top-0.5 h-4 w-px bg-foreground motion-safe:animate-[caret_1.1s_steps(1)_infinite]" style={{ left: `${row.caretAt}ch` }} />
                </span>
              ) : (
                <span dangerouslySetInnerHTML={{ __html: row.html || ' ' }} />
              )}
            </span>
          ))}
        </pre>
      </div>
      <div className="flex items-center gap-2 border-t px-3 py-2 text-xs">
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-foreground"><PlayIcon className="size-3.5" />运行<Kbd>⌘↵</Kbd></span>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-primary-foreground"><SendIcon className="size-3.5" />提交<Kbd>⌘⇧↵</Kbd></span>
        <span className="min-w-0 flex-1 truncate pl-1 text-muted-foreground">敲到一半也可以先运行</span>
      </div>
    </figure>
  );
}

function Kbd({ children }: { children: string }) {
  return <kbd className="font-mono text-[11px] opacity-70">{children}</kbd>;
}
