'use client';

import { useMemo, useState } from 'react';
import { BotIcon, BrainIcon, CornerDownRightIcon, FileWarningIcon, GitBranchIcon, RadioIcon, UserRoundIcon, WrenchIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import { lineLabel, parseSession, sessionTree, type ParsedSession, type SessionLine, type SessionMessage, type SessionSnapshot } from '@/lib/lessons/session-view';

// 「会话文件」页签：左边是会话文件（JSONL）的每一行，右边是按这份文件渲染出的对话。

/** 每份快照和它前一份比较后的解析结果；第一份如果是这次新建的，每行都算新的。 */
export function useParsedSnapshots(snapshots: SessionSnapshot[]): ParsedSession[] {
  return useMemo(() => snapshots.map((s, i) => parseSession(s.content, i > 0 ? snapshots[i - 1].content : s.op === 'start' ? undefined : '')), [snapshots]);
}

export function SessionPanel({ file, snapshots, running }: { file: string; snapshots: SessionSnapshot[]; running: boolean }) {
  const { messages, t } = useI18n();
  const sm = messages.session;
  const opName: Record<SessionSnapshot['op'], string> = {
    start: sm.opStart,
    read: sm.opRead,
    write: sm.opWrite,
    append: sm.opAppend,
  };
  const parsed = useParsedSnapshots(snapshots);
  // pick：回看第几个版本；null 跟着最新的走
  const [pick, setPick] = useState<number | null>(null);
  const [leaf, setLeaf] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const at = pick != null && pick < snapshots.length ? pick : snapshots.length - 1;
  const view = parsed[at];
  const tree = useMemo(() => sessionTree(view?.lines ?? [], leaf), [view, leaf]);
  const name = file.split('/').pop() ?? file;

  if (!view) {
    return (
      <div className="min-h-0 flex-1 overflow-auto px-3.5 py-3 text-[13px] text-muted-foreground">
        {running ? t(sm.runningWaiting, { name }) : t(sm.emptyDesc, { file })}
      </div>
    );
  }

  const broken = view.lines.filter((l) => l.kind === 'broken').length;
  const hasHeader = view.lines.some((l) => l.kind === 'header');
  const fresh = view.lines.filter((l) => l.fresh).length;

  return (
    <div className="@container flex min-h-0 flex-1 flex-col text-[13px]">
      <div className="flex flex-none flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3.5 py-2">
        <span dir="ltr" className="font-mono text-xs break-all text-muted-foreground">{file}</span>
        {snapshots.length > 1 && (
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={sm.versionsAria}>
            {snapshots.map((s, i) => {
              const p = parsed[i];
              const added = p.lines.filter((l) => l.fresh).length;
              const label = s.op === 'append' || (s.op === 'write' && !p.overwritten && i > 0) ? `+${added}` : opName[s.op];
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={i === at}
                  title={t(sm.versionTitle, { op: opName[s.op], count: p.lines.length }) + (p.overwritten ? t(sm.versionOverwritten, { prev: p.previousLines }) : '')}
                  onClick={() => setPick(i === snapshots.length - 1 ? null : i)}
                  className={cn('rounded-full border px-1.5 font-mono text-[11px] leading-[18px] hover:bg-muted',
                    p.overwritten && 'border-status-amber/50 text-status-amber',
                    i === at && 'border-primary bg-primary text-primary-foreground hover:bg-primary')}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
        {pick != null && pick < snapshots.length - 1
          ? <button type="button" className="text-xs text-primary hover:underline" onClick={() => setPick(null)}>{sm.backToLatest}</button>
          : running && <span className="flex items-center gap-1 text-xs text-role-agent"><RadioIcon className="size-3 motion-safe:animate-pulse" />{sm.live}</span>}
      </div>

      {(view.overwritten || broken > 0 || (!hasHeader && view.lines.length > 0)) && (
        <div className="flex flex-none flex-col gap-1 border-b px-3.5 py-2 text-[12.5px]">
          {view.overwritten && <Note tone="amber">{t(sm.warnOverwritten, { prev: view.previousLines, count: view.lines.length })}</Note>}
          {broken > 0 && <Note tone="bad">{t(sm.warnBroken, { count: broken })}</Note>}
          {!hasHeader && view.lines.length > 0 && <Note tone="amber">{t(sm.warnNoHeader, { header: '{ type: "session" }' })}</Note>}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-rows-2 @2xl:grid-cols-2 @2xl:grid-rows-1">
        <section className="flex min-h-0 flex-col border-b @2xl:border-r @2xl:border-b-0">
          <PaneTitle>
            {t(sm.fileContentTitle, { count: view.lines.length })}
            {fresh > 0 && <span className="ms-2 inline-flex items-center gap-1 font-normal"><span className="size-2 rounded-sm bg-role-agent-soft ring-1 ring-role-agent/40" />{t(sm.newlyWrittenLines, { count: fresh })}</span>}
          </PaneTitle>
          <ol className="m-0 min-h-0 flex-1 list-none overflow-auto p-0 py-1">
            {view.lines.map((line) => (
              <FileLine
                key={`${line.no}:${line.raw.length}`}
                line={line}
                onBranch={line.id != null && tree.branch.some((b) => b.line.id === line.id)}
                isLeaf={line.id != null && line.id === tree.leafId}
                hovered={line.id != null && line.id === hover}
                onHover={setHover}
                onPick={setLeaf}
              />
            ))}
            {view.lines.length === 0 && <li className="px-3.5 py-1 text-muted-foreground">{messages.project.emptyFile}</li>}
          </ol>
        </section>

        <section className="flex min-h-0 flex-col">
          <PaneTitle>
            {sm.renderedConversation}
            {tree.leafId && <span className="ms-2 font-normal">{t(sm.walkFromLeaf, { leafId: tree.leafId })}</span>}
            {leaf && <button type="button" className="ms-2 font-normal text-primary hover:underline" onClick={() => setLeaf(null)}>{sm.backToLast}</button>}
          </PaneTitle>
          <div className="min-h-0 flex-1 overflow-auto px-3.5 py-2">
            {tree.branch.length === 0
              ? <p className="text-muted-foreground">{t(sm.noRenderableMessages, { schema: '{ type: "message", id, parentId, message }' })}</p>
              : (
                <div className="flex flex-col gap-2">
                  {tree.branch.map(({ line, forks }) => (
                    <div key={line.id} className="flex flex-col gap-1.5">
                      <MessageView line={line} hovered={line.id === hover} onHover={setHover} />
                      {forks.map((f) => (
                        <button
                          key={f.first.id}
                          type="button"
                          onClick={() => setLeaf(f.leaf.id!)}
                          className="ms-5 flex items-start gap-1.5 rounded-md border border-dashed px-2 py-1 text-start text-xs text-muted-foreground hover:border-primary/60 hover:text-foreground"
                        >
                          <GitBranchIcon className="mt-0.5 size-3 flex-none" />
                          <span>
                            {t(sm.forkText, {
                              firstId: f.first.id ?? '',
                              leafId: f.leaf.id ?? '',
                              size: f.size,
                              summary: summary(f.first.message, (nameArg, targetArg) => t(sm.callSummaryPrefix, { name: nameArg, target: targetArg })),
                            })}{' '}
                            <span className="text-primary">{sm.switchBranch}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                  {tree.offBranch > 0 && <p className="mt-1 text-xs text-muted-foreground">{t(sm.offBranchNote, { count: tree.offBranch })}</p>}
                  {tree.orphans.length > 0 && <p className="text-xs text-status-amber">{t(sm.orphanNote, { ids: tree.orphans.map((l) => l.id).join(', ') })}</p>}
                </div>
              )}
            <p className="mt-3 text-[11.5px] text-muted-foreground">{sm.clickLeftTip}</p>
          </div>
        </section>
      </div>
    </div>
  );
}

const PaneTitle = ({ children }: { children: React.ReactNode }) => (
  <div className="flex-none border-b bg-muted/40 px-3.5 py-1 text-xs font-medium text-muted-foreground">{children}</div>
);

function Note({ tone, children }: { tone: 'amber' | 'bad'; children: React.ReactNode }) {
  return (
    <p className={cn('m-0 flex items-start gap-1.5', tone === 'amber' ? 'text-status-amber' : 'text-destructive')}>
      <FileWarningIcon className="mt-0.5 size-3.5 flex-none" />
      <span>{children}</span>
    </p>
  );
}

function FileLine({ line, onBranch, isLeaf, hovered, onHover, onPick }: {
  line: SessionLine; onBranch: boolean; isLeaf: boolean; hovered: boolean; onHover: (id: string | null) => void; onPick: (id: string) => void;
}) {
  const { messages } = useI18n();
  const sm = messages.session;
  const [open, setOpen] = useState(false);
  const isMessage = line.kind === 'message';
  return (
    <li
      onMouseEnter={() => isMessage && onHover(line.id!)}
      onMouseLeave={() => isMessage && onHover(null)}
      className={cn('grid grid-cols-[2rem_4.5rem_minmax(0,1fr)] items-baseline gap-x-2 px-2 py-px',
        line.fresh && 'bg-role-agent-soft motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1',
        hovered && 'bg-primary/10',
        isMessage && !onBranch && 'opacity-55')}
    >
      <span className="text-right font-mono text-[11px] text-muted-foreground tabular-nums">{line.no}</span>
      {isMessage
        ? (
          <button type="button" title={sm.fromHereTitle} onClick={() => onPick(line.id!)} className={cn('truncate rounded-sm px-1 text-left font-mono text-[11.5px] hover:bg-muted', isLeaf ? 'bg-primary text-primary-foreground hover:bg-primary' : 'text-primary')}>
            {line.id}{line.parentId ? <span className={cn(isLeaf ? 'text-primary-foreground/70' : 'text-muted-foreground')}>←{line.parentId}</span> : null}
          </button>
        )
        : <span className={cn('truncate text-[11px]', line.kind === 'broken' ? 'text-destructive' : 'text-muted-foreground')}>{lineLabel(line, sm)}</span>}
      <button
        type="button"
        dir="ltr"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn('min-w-0 text-left font-mono text-[11.5px] leading-[18px]', open ? 'break-all whitespace-pre-wrap' : 'truncate', line.kind === 'broken' && 'text-destructive')}
      >
        {line.raw}
      </button>
    </li>
  );
}

const textOf = (content: unknown) =>
  typeof content === 'string' ? content : Array.isArray(content) ? content.map((c: { text?: string }) => c?.text ?? '').join('') : JSON.stringify(content ?? '');

function argsTarget(raw: string | undefined): string {
  try {
    const args = JSON.parse(raw || '{}') as Record<string, unknown>;
    const key = ['path', 'command', 'pattern', 'query'].find((k) => typeof args[k] === 'string');
    return key ? String(args[key]) : '';
  } catch { return ''; }
}

function summary(message: SessionMessage | undefined, formatCall: (name: string, target: string) => string, max = 24): string {
  if (!message) return '';
  const text = message.type === 'function_call' ? formatCall(message.name ?? '', argsTarget(message.arguments)).trim()
    : message.type === 'function_call_output' ? textOf(message.output)
    : textOf(message.content);
  const line = text.split('\n')[0];
  return line.length > max ? line.slice(0, max) + '…' : line;
}

function MessageView({ line, hovered, onHover }: { line: SessionLine; hovered: boolean; onHover: (id: string | null) => void }) {
  const { messages } = useI18n();
  const sm = messages.session;
  const m = line.message ?? {};
  const tag = <span className="ms-auto flex-none font-mono text-[11px] text-muted-foreground">{line.id}</span>;
  const box = cn('flex min-w-0 items-start gap-2 rounded-md transition-colors', hovered && 'bg-primary/10 ring-1 ring-primary/40',
    line.fresh && 'motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1');
  const events = { onMouseEnter: () => onHover(line.id!), onMouseLeave: () => onHover(null) };

  if (m.type === 'function_call') {
    return (
      <div className={cn(box, 'ms-5 px-1.5 py-0.5')} {...events}>
        <WrenchIcon className="mt-0.5 size-3.5 flex-none text-role-agent" />
        <span dir="ltr" className="min-w-0 font-mono text-[12.5px] break-all"><span className="font-medium">{m.name}</span> {argsTarget(m.arguments)}</span>
        {tag}
      </div>
    );
  }
  if (m.type === 'function_call_output') {
    const out = textOf(m.output);
    const lines = out.split('\n');
    return (
      <div className={cn(box, 'ms-5 px-1.5 py-0.5')} {...events}>
        <CornerDownRightIcon className="mt-0.5 size-3.5 flex-none text-muted-foreground" />
        <pre dir="ltr" className="m-0 min-w-0 flex-1 rounded-sm bg-muted/60 px-2 py-1 text-left font-mono text-[11.5px] break-all whitespace-pre-wrap">{lines.slice(0, 3).join('\n')}{lines.length > 3 ? '\n…' : ''}</pre>
        {tag}
      </div>
    );
  }
  if (m.type === 'reasoning') {
    return (
      <div className={cn(box, 'ms-5 px-1.5 py-0.5 text-muted-foreground italic')} {...events}>
        <BrainIcon className="mt-0.5 size-3.5 flex-none" />
        <span className="min-w-0 break-words">{(m.summary ?? []).map((s) => s?.text).join('') || sm.reasoningPlaceholder}</span>
        {tag}
      </div>
    );
  }
  const user = m.role === 'user';
  return (
    <div className={cn(box, 'px-1.5 py-1')} {...events}>
      {user ? <UserRoundIcon className="mt-0.5 size-3.5 flex-none text-muted-foreground" /> : <BotIcon className="mt-0.5 size-3.5 flex-none text-role-agent" />}
      <div className={cn('min-w-0 flex-1 rounded-md px-2.5 py-1.5 break-words whitespace-pre-wrap', user ? 'bg-muted' : 'border border-role-agent/40 bg-role-agent-soft')}>
        {textOf(m.content) || <span className="text-muted-foreground">({m.role ?? m.type ?? sm.unknownRole})</span>}
      </div>
      {tag}
    </div>
  );
}
