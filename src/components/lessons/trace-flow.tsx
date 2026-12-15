'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowDownLeftIcon, ArrowUpRightIcon, BotIcon, ChevronRightIcon, HistoryIcon, LoaderCircleIcon, OctagonXIcon, UserRoundIcon, WrenchIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import type { Messages } from '@/i18n/dictionaries';
import { formatMessage } from '@/i18n/format';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace';
import { countSubAgents, estimateTokens, finalAttempt, groupTrace, roundCalls, splitInput, type InputItem, type TraceAgentRun, type TraceCall, type TraceCallGroup, type TraceEntry, type TraceRound } from '@/lib/lessons/trace-view';
import type { TraceStep } from '@/lib/lessons/types';
import { highlightJson } from './highlight';
import { useProjectLink } from './project-panel';

type OutputItem = { type?: string; content?: { text?: string }[]; summary?: { text?: string }[] };

const isWrite = (op: TraceStep) => /write|append|mkdir|rmSync|unlink/i.test(String(op.name));
const firstLine = (text: string, max = 72) => {
  const line = text.split('\n')[0];
  return line.length > max ? line.slice(0, max) + '…' : line + (text.includes('\n') ? ' …' : '');
};
const show = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));

function describeArgs(args: unknown, charsShort: string): { target: string; rest: string } {
  if (!args || typeof args !== 'object') return { target: '', rest: typeof args === 'string' ? firstLine(args, 40) : '' };
  const entries = Object.entries(args as Record<string, unknown>);
  const key = ['path', 'command', 'pattern', 'city', 'query', 'url', 'file', 'title'].find((k) => typeof (args as Record<string, unknown>)[k] === 'string');
  const rest = entries.filter(([k]) => k !== key).map(([k, v]) => {
    if (Array.isArray(v)) return `${k} × ${v.length}`;
    if (typeof v === 'string') return v.length > 24 ? `${k} ${formatMessage(charsShort, { count: v.length })}` : `${k}: "${v}"`;
    return `${k}: ${firstLine(JSON.stringify(v) ?? '', 24)}`;
  }).join(', ');
  return { target: key ? String((args as Record<string, unknown>)[key]) : '', rest };
}

function opLabel(op: TraceStep) {
  const args = op.args as Record<string, unknown> | null;
  const target = args && typeof args === 'object' ? (args.path ?? args.command ?? args.question) : undefined;
  const head = `${op.name}${target != null ? ' ' + String(target) : args && Object.keys(args).length ? '(' + firstLine(JSON.stringify(args), 40) + ')' : ''}`;
  if (op.error) return `${head} → ${op.error}`;
  if (op.result != null) return `${head} → ${firstLine(show(op.result), 48)}`;
  return head;
}

export function TraceFlow({ steps, live = false }: { steps: TraceStep[]; live?: boolean }) {
  const entries = useMemo(() => groupTrace(steps), [steps]);
  const groups = useMemo(() => entries.map((e, i) => (e.kind === 'round' ? roundCalls(entries, i) : null)), [entries]);
  const listRef = useRef<HTMLDivElement>(null);
  const jump = (i: number) => listRef.current?.querySelector(`[data-entry="${i}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Overview entries={entries} groups={groups} onJump={jump} />
      <TraceTimeline entries={entries} groups={groups} live={live} depth={0} listRef={listRef} />
    </div>
  );
}

function TraceTimeline({ entries, groups, live, depth, listRef }: {
  entries: TraceEntry[];
  groups: (TraceCallGroup | null)[];
  live: boolean;
  depth: number;
  listRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const { messages } = useI18n();
  const tr = messages.trace;
  const compact = depth > 0;
  return (
    <div
      ref={listRef}
      className={cn(
        'relative flex min-w-0 flex-col',
        compact
          ? 'gap-2.5 border-s-2 border-border ps-3'
          : 'gap-3.5 ps-7 before:absolute before:top-2 before:bottom-2 before:start-[9px] before:border-s-2 before:border-border',
      )}
    >
      {entries.map((entry, i) => {
        if (entry.kind !== 'round') return entry.kind === 'limit'
          ? <Node key={i} index={compact ? undefined : i} compact={compact} marker={<OctagonXIcon className="size-3 text-destructive" />} tone="bad"><span className="text-[13px] font-medium text-destructive">{tr.aborted}</span><span className="ms-2 text-[13px] text-destructive">{tr.abortedDetail}</span></Node>
          : <Node key={i} index={compact ? undefined : i} compact={compact} marker={<WrenchIcon className="size-3" />}><ToolLine step={entry.step} direct /></Node>;
        const before = entries.slice(0, i).some((e) => e.kind === 'round');
        const prev = entries.slice(0, i).reverse().find((e): e is TraceRound => e.kind === 'round');
        const prevIndex = prev ? entries.lastIndexOf(prev, i - 1) : -1;
        const afterAnswer = !!prev && !finalAttempt(prev).error && (groups[prevIndex]?.calls.length ?? 0) === 0;
        const ins = finalAttempt(entry).request?.instructions;
        const prevIns = prev ? finalAttempt(prev).request?.instructions : undefined;
        const insLine = typeof ins === 'string' && ins !== prevIns && (prev || entries.slice(i + 1).some((e) => e.kind === 'round')) ? firstLine(ins, 48) : undefined;
        const { history, users } = splitInput(entry);
        return (
          <div key={i} className={cn('flex min-w-0 flex-col', compact ? 'gap-2.5' : 'gap-3.5')}>
            {entry.fresh && before && <div className={cn(compact ? 'border-t pt-1.5' : '-ms-7 border-t pt-2', 'text-[11px] text-muted-foreground')}>{tr.freshInputDivider}</div>}
            {history.length > 0 && <HistoryNode items={history} compact={compact} />}
            {users.map((u, k) => (
              <Node key={k} compact={compact} marker={<UserRoundIcon className="size-3" />}>
                <div className="text-[13px] font-medium">{entry.fresh || afterAnswer ? tr.user : tr.userSteering}</div>
                <div className="text-[13px] break-words whitespace-pre-wrap">{firstLine(show((u as { content?: unknown }).content), 400)}</div>
              </Node>
            ))}
            <RoundNode index={compact ? undefined : i} round={entry} group={groups[i]!} live={live} depth={depth} instructions={insLine} />
          </div>
        );
      })}
      {!compact && live && <div className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground"><LoaderCircleIcon className="size-3.5 animate-spin" />{messages.result.running}</div>}
    </div>
  );
}

const textOf = (content: unknown) =>
  typeof content === 'string' ? content : Array.isArray(content) ? content.map((c: { text?: string }) => c?.text ?? '').join('') : show(content ?? '');

function historyLine(it: InputItem, tr: Messages['trace']): [string, string] {
  if (it?.type === 'function_call') {
    let args: unknown = it.arguments ?? '';
    try { args = JSON.parse(it.arguments || '{}'); } catch { /* 留原始字符串 */ }
    const { target, rest } = describeArgs(args, tr.charsShort);
    return [tr.kindCall, [it.name, target || rest].filter(Boolean).join(' ')];
  }
  if (it?.type === 'function_call_output') return [tr.kindResult, firstLine(show(it.output ?? ''), 60)];
  if (it?.type === 'reasoning') return [tr.kindReasoning, firstLine((it.summary ?? []).map((c) => c?.text ?? '').join('') || tr.encryptedReasoning, 60)];
  if (it?.role === 'user') return [tr.kindUser, firstLine(textOf(it.content), 60)];
  if (it?.role === 'assistant') return [tr.kindAssistant, firstLine(textOf(it.content), 60)];
  return [it?.type ?? it?.role ?? tr.kindOther, firstLine(show(it), 60)];
}

function HistoryNode({ items, compact = false }: { items: InputItem[]; compact?: boolean }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const [open, setOpen] = useState(items.length <= 8);
  return (
    <Node compact={compact} marker={<HistoryIcon className="size-3" />}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[13px] font-medium">{tr.previousConversation}</span>
        <span className="text-xs text-muted-foreground">{t(tr.historyCount, { count: items.length })}</span>
        {items.length > 8 && <button type="button" className="cursor-pointer text-xs text-primary hover:underline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? tr.collapse : tr.expand}</button>}
      </div>
      {open && (
        <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 border-s-2 border-border/70 p-0 ps-2.5">
          {items.map((it, k) => {
            const [label, text] = historyLine(it, tr);
            return (
              <li key={k} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2 text-[12.5px]">
                <span className="truncate text-xs leading-[18px] text-muted-foreground">{label}</span>
                <span className="break-words whitespace-pre-wrap">{text}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Node>
  );
}

function Overview({ entries, groups, onJump }: { entries: ReturnType<typeof groupTrace>; groups: (TraceCallGroup | null)[]; onJump: (i: number) => void }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const rounds = entries.map((e, i) => ({ e, g: groups[i], i })).filter((x): x is { e: TraceRound; g: TraceCallGroup; i: number } => x.e.kind === 'round');
  const calls = rounds.flatMap((r) => r.g.calls);
  const subAgents = countSubAgents(groups);
  const errors = calls.filter((c) => c.status === 'error').length + rounds.filter((r) => finalAttempt(r.e).error).length;
  const writes = rounds.flatMap((r) => r.e.tools).filter(isWrite).length;
  const stats = [
    t(tr.statModelCalls, { count: rounds.length }),
    t(tr.statToolCalls, { count: calls.length }),
    subAgents > 0 && t(tr.statSubAgents, { count: subAgents }),
    errors > 0 && t(tr.statErrors, { count: errors }),
    writes > 0 && t(tr.statWrites, { count: writes }),
  ].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
      <span className="me-1.5 text-[12.5px] text-muted-foreground">{stats}</span>
      {rounds.map(({ e, g, i }, k) => {
        const step = finalAttempt(e);
        const bad = !!step.error || g.calls.some((c) => c.status === 'error');
        const label = step.error ? tr.chipRejected : step.pending ? tr.chipWaiting : g.calls.length ? [...new Set(g.calls.map((c) => c.name))].join(', ') : tr.chipAnswer;
        const done = !step.error && !step.pending && g.calls.length === 0;
        return (
          <span key={i} className="flex items-center gap-1">
            {k > 0 && <span className="text-[11px] text-muted-foreground">→</span>}
            <button
              type="button"
              onClick={() => onJump(i)}
              className={cn('cursor-pointer rounded-full border px-2 py-px text-xs whitespace-nowrap hover:bg-muted', bad && 'border-destructive/50 text-destructive', done && 'border-role-agent/50 text-role-agent')}
            >
              {e.n} {label}{bad && ' ✗'}
            </button>
          </span>
        );
      })}
    </div>
  );
}

function Node({ index, compact = false, marker, tone, children }: { index?: number; compact?: boolean; marker: React.ReactNode; tone?: 'bad' | 'done' | 'model'; children: React.ReactNode }) {
  return (
    <div data-entry={index} className="relative min-w-0 scroll-mt-2">
      {!compact && (
        <span className={cn('absolute top-0.5 -start-7 grid size-5 place-items-center rounded-full border-2 bg-background text-muted-foreground',
          tone === 'model' && 'border-primary text-primary', tone === 'done' && 'border-role-agent text-role-agent', tone === 'bad' && 'border-destructive text-destructive')}>{marker}</span>
      )}
      {children}
    </div>
  );
}

/** 「新增 / 裁掉」只是和上一轮请求逐项对比的结果，悬停说明这一点，免得误以为代码删了东西。 */
function DiffHint({ hint, children }: { hint: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span tabIndex={0} className="cursor-help underline decoration-dotted underline-offset-2" />}>{children}</TooltipTrigger>
      <TooltipContent>{hint}</TooltipContent>
    </Tooltip>
  );
}

const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-sm border border-primary/40 px-1.5 text-[11px] leading-4 text-primary">{children}</span>
);

function RoundNode({ index, round, group, live, depth, instructions }: { index?: number; round: TraceRound; group: TraceCallGroup; live: boolean; depth: number; instructions?: string }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const [raw, setRaw] = useState(false);
  const compact = depth > 0;
  const step = finalAttempt(round);
  const output: OutputItem[] = step.response?.output ?? [];
  const reasoning = output.filter((o) => o?.type === 'reasoning').flatMap((o) => [...(o.content ?? []), ...(o.summary ?? [])]).map((c) => c?.text).filter(Boolean).join('\n');
  const text: string = step.response?.output_text ?? '';
  const answered = !step.error && !step.pending && group.calls.length === 0;
  const tone: 'bad' | 'done' | 'model' = step.error ? 'bad' : answered ? 'done' : 'model';
  const added = round.added.filter(Boolean).length;
  const meta: React.ReactNode[] = [
    t(tr.inputItems, { count: round.items.length }),
    t(tr.approxTokens, { count: estimateTokens(step.request) }),
    added > 0 && <DiffHint key="added" hint={tr.addedHint}>{t(tr.addedCount, { count: added })}</DiffHint>,
    round.removed > 0 && <DiffHint key="removed" hint={tr.trimmedHint}>{t(tr.trimmedCount, { count: round.removed })}</DiffHint>,
    round.attempts.length > 1 && t(tr.retriesCount, { count: round.attempts.length - 1 }),
  ].filter(Boolean).flatMap((part, i) => (i === 0 ? [part] : [' · ', part]));
  return (
    <Node index={index} compact={compact} marker={<BotIcon className="size-3" />} tone={tone}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="inline-flex items-center gap-1.5 text-[13px] font-medium">
          {compact && (
            <span
              aria-hidden="true"
              className={cn(
                'size-2 shrink-0 rounded-full',
                tone === 'model' && 'bg-primary',
                tone === 'done' && 'bg-role-agent',
                tone === 'bad' && 'bg-destructive',
              )}
            />
          )}
          {t(tr.roundTitle, { n: round.n })}
        </span>
        {step.real && <Tag>{tr.realModelBadge}</Tag>}
        <span className="text-xs text-muted-foreground">{meta}</span>
        {round.agentId && round.sharedPrefixBytes !== undefined && (
          <span
            data-testid="trace-shared-prefix"
            className="inline-flex max-w-full items-center rounded-sm border bg-muted/40 px-1.5 py-px font-mono text-[11px] leading-4 text-muted-foreground tabular-nums"
          >
            {t(tr.sharedPrefix, { bytes: round.sharedPrefixBytes })}
          </span>
        )}
        <button type="button" className="cursor-pointer text-xs text-primary hover:underline" aria-expanded={raw} onClick={() => setRaw((v) => !v)}>{raw ? tr.hideRawRequest : tr.rawRequest}</button>
      </div>
      {instructions && <div className="mt-0.5 text-xs text-muted-foreground">{tr.instructionsPrefix}<span className="text-foreground/80">{instructions}</span></div>}
      {reasoning && <p className="mt-1 line-clamp-2 text-[12.5px] text-muted-foreground italic" title={reasoning}>{reasoning}</p>}
      {step.error && <p className="mt-1 text-[13px] text-destructive">{t(tr.requestRejected, { error: String(step.error) })}</p>}
      {step.pending && <p className="mt-1 text-[13px] text-muted-foreground">{tr.waitingReply}</p>}
      {answered && (
        <div className="mt-1.5 rounded-md border border-role-agent/40 bg-role-agent-soft px-3 py-2 text-[13px] break-words whitespace-pre-wrap">
          {text || tr.emptyAnswer}
          {step.response?.status === 'incomplete' && <span className="ms-1 text-status-amber">{tr.truncated}</span>}
        </div>
      )}
      {!answered && text && <p className="mt-1 text-[13px] break-words whitespace-pre-wrap">{text}</p>}
      {group.calls.length > 0 && (
        <div className="mt-1.5 flex min-w-0 flex-col gap-2">
          {group.calls.map((c) => <CallCard key={c.callId} call={c} live={live} depth={depth} />)}
        </div>
      )}
      {group.loose.length > 0 && (
        <div className="mt-1.5 text-[12.5px]">
          <div className="text-xs text-muted-foreground">{tr.looseToolsNote}</div>
          <OpList ops={group.loose} />
        </div>
      )}
      {raw && <div className="mt-1.5"><RoundDetail round={round} /></div>}
    </Node>
  );
}

function childHasError(child: TraceAgentRun): boolean {
  for (let i = 0; i < child.entries.length; i++) {
    const e = child.entries[i];
    if (e.kind === 'limit') return true;
    if (e.kind === 'round') {
      if (finalAttempt(e).error) return true;
      const g = child.groups[i];
      if (g?.calls.some((c) => c.status === 'error' || c.children?.some(childHasError))) return true;
    }
  }
  return false;
}

function ChildRunCard({ child, index, live, depth }: { child: TraceAgentRun; index?: number; live: boolean; depth: number }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const [open, setOpen] = useState(false);
  const rounds = child.entries.filter((e): e is TraceRound => e.kind === 'round');
  const toolCalls = child.groups.reduce((sum, g) => sum + (g?.calls.length ?? 0), 0);
  const lastRound = rounds[rounds.length - 1];
  const tokens = lastRound ? estimateTokens(finalAttempt(lastRound).request) : 0;
  const hasError = childHasError(child);
  const summary = [
    rounds.length > 0 && t(tr.childRounds, { count: rounds.length }),
    toolCalls > 0 && t(tr.statToolCalls, { count: toolCalls }),
    tokens > 0 && t(tr.approxTokens, { count: tokens }),
  ].filter(Boolean).join(' · ');

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      data-child-agent={child.agentId}
      className={cn(
        'min-w-0 overflow-hidden rounded-md border border-s-2 bg-muted/25',
        hasError ? 'border-s-destructive' : 'border-s-primary/60',
      )}
    >
      <CollapsibleTrigger
        aria-label={open ? tr.childCollapse : tr.childExpand}
        className="flex w-full min-w-0 cursor-pointer flex-wrap items-center gap-x-1.5 gap-y-1 px-2 py-1.5 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <ChevronRightIcon className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', open && 'rotate-90')} />
        <span className="text-xs font-medium text-foreground">{index != null ? `${tr.childRun} #${index}` : tr.childRun}</span>
        {child.role && (
          <span className="rounded-sm border border-primary/40 bg-primary-soft px-1.5 font-mono text-[11px] leading-4 text-primary">
            {t(tr.agentRole, { role: child.role })}
          </span>
        )}
        {summary && <span className="min-w-0 text-[11.5px] text-muted-foreground">{summary}</span>}
        <span className="ms-auto shrink-0 text-[11.5px] text-primary">{open ? tr.collapse : tr.expand}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="min-w-0 border-t border-border bg-background px-2 py-2">
        <TraceTimeline entries={child.entries} groups={child.groups} live={live} depth={depth + 1} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function CallCard({ call, live, depth }: { call: TraceCall; live: boolean; depth: number }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const [args, setArgs] = useState(false);
  const [full, setFull] = useState(false);
  const { target, rest } = describeArgs(call.args, tr.charsShort);
  const link = useProjectLink();
  const file = target ? link?.resolve(target) ?? null : null;
  const lines = call.output?.split('\n') ?? [];
  const long = lines.length > 4 || (call.output?.length ?? 0) > 400;
  const shown = full || !long ? call.output : lines.slice(0, 4).join('\n').slice(0, 400).trimEnd() + ' …';
  return (
    <div className={cn('min-w-0 overflow-hidden rounded-md border', call.status === 'error' && 'border-destructive/40')}>
      <div className="flex flex-wrap items-baseline gap-x-2 bg-muted/60 px-2.5 py-1.5">
        <WrenchIcon className="size-3 self-center text-role-agent" />
        <span dir="ltr" className="font-mono text-[12.5px] font-medium">{call.name}</span>
        {target && (file
          ? <button type="button" dir="ltr" title={tr.openInProjectTitle} className="min-w-0 cursor-pointer text-left font-mono text-[12.5px] break-all text-primary hover:underline" onClick={() => link!.open(file)}>{target}</button>
          : <span dir="ltr" className="min-w-0 font-mono text-[12.5px] break-all">{target}</span>)}
        {rest && <span className="min-w-0 text-xs text-muted-foreground break-words">{rest}</span>}
        <button type="button" className="ms-auto cursor-pointer text-xs text-primary hover:underline" aria-expanded={args} onClick={() => setArgs((v) => !v)}>{args ? tr.hideArgs : tr.args}</button>
      </div>
      {args && <div className="px-2.5 pt-2"><JsonPre><Json value={call.args} /></JsonPre></div>}
      {call.children && call.children.length > 0 && (
        <div className="flex min-w-0 flex-col gap-1.5 px-2.5 pt-2">
          {call.children.map((child, idx) => (
            <ChildRunCard key={child.agentId} child={child} index={call.children!.length > 1 ? idx + 1 : undefined} live={live} depth={depth} />
          ))}
        </div>
      )}
      <dl className="grid grid-cols-[3.2rem_minmax(0,1fr)] gap-x-2 gap-y-1 px-2.5 py-2 text-[12.5px] max-sm:grid-cols-1">
        {call.ops.length > 0 && <><dt className="pt-px text-xs text-muted-foreground">{tr.execLabel}</dt><dd className="min-w-0"><OpList ops={call.ops} /></dd></>}
        <dt className="pt-px text-xs text-muted-foreground">{tr.resultLabel}</dt>
        <dd className="min-w-0">
          {call.output == null
            ? <span className="text-muted-foreground">{!live ? tr.notReturnedToModel : call.ops.some((op) => op.name === 'runCommand' && op.result === undefined && !op.error) ? tr.commandStillRunning : tr.waitingNextModelCall}</span>
            : <>
                <pre dir="ltr" className={cn('m-0 text-left font-mono text-[12.5px] leading-relaxed break-words whitespace-pre-wrap', call.status === 'error' && 'text-destructive')}>{shown}</pre>
                {long && <button type="button" className="cursor-pointer text-xs text-primary hover:underline" onClick={() => setFull((v) => !v)}>{full ? tr.collapse : t(tr.expandAllLines, { count: lines.length })}</button>}
                <div className="text-[11.5px] text-muted-foreground">{t(tr.returnedSeenInRound, { round: call.seenIn ?? 0 })}</div>
              </>}
        </dd>
      </dl>
    </div>
  );
}

function OpList({ ops }: { ops: TraceStep[] }) {
  return (
    <ul dir="ltr" className="m-0 flex list-none flex-col gap-0.5 p-0 text-left">
      {ops.map((op, i) => (
        <li key={i} className={cn('font-mono text-xs break-all', isWrite(op) && 'text-status-amber', op.error && 'text-destructive')}>
          {isWrite(op) ? '✎ ' : '· '}{opLabel(op)}
        </li>
      ))}
    </ul>
  );
}

function RoundDetail({ round }: { round: TraceRound }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  const step = finalAttempt(round);
  const input = step.request?.input;
  const output = step.response?.output;
  const newCount = round.added.filter(Boolean).length;
  const tools = Array.isArray(step.request?.tools) ? step.request.tools.map((tool: { name?: string }) => tool?.name).join(', ') : '';
  return (
    <div className="flex flex-col gap-2">
      <DetailBlock
        tone="in"
        title={tr.sentToModel}
        field="input"
        meta={<>
          {Array.isArray(input) && <span>{t(tr.itemsCount, { count: input.length })}</span>}
          {newCount > 0 && <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-primary-soft ring-1 ring-primary/40" />{t(tr.addedItemsCount, { count: newCount })}</span>}
        </>}
      >
        {step.request?.instructions != null && <><Label>instructions</Label>{String(step.request.instructions)}<Label>input</Label></>}
        {Array.isArray(input) ? <InputArray items={input} added={round.added} /> : <Json value={input} />}
        {round.removed > 0 && <Label>{t(tr.removedFromPrevRound, { count: round.removed })}</Label>}
        {(step.restoredReasoning > 0 || step.regroupedCalls) && (
          <Label>
            {step.restoredReasoning > 0 && t(tr.restoredReasoningNote, { count: step.restoredReasoning })}
            {step.regroupedCalls && tr.regroupedCallsNote}
            {tr.thinkingModeNote}
          </Label>
        )}
        {tools && <><Label>tools</Label>{tools}</>}
      </DetailBlock>
      <DetailBlock
        tone={step.error ? 'bad' : 'out'}
        title={step.error ? tr.requestError : tr.modelReturned}
        field={step.error ? undefined : 'output'}
        meta={!step.error && Array.isArray(output) ? <span>{t(tr.itemsCount, { count: output.length })}</span> : null}
      >
        {round.attempts.slice(0, -1).map((a, i) => (
          <span key={i}><Label>{t(tr.attemptFailedRetry, { n: i + 1 })}</Label><span className="text-destructive">{String(a.error)}</span>{'\n'}</span>
        ))}
        {step.error ? <span className="text-destructive">{String(step.error)}</span> : step.pending ? tr.noReplyYet : <Json value={output} />}
      </DetailBlock>
    </div>
  );
}

const DETAIL_TONE = {
  in: { icon: ArrowUpRightIcon, badge: 'bg-primary-soft text-primary', border: 'border-s-primary/60' },
  out: { icon: ArrowDownLeftIcon, badge: 'bg-role-agent-soft text-role-agent', border: 'border-s-role-agent/60' },
  bad: { icon: OctagonXIcon, badge: 'bg-destructive/10 text-destructive', border: 'border-s-destructive/60' },
};

function DetailBlock({ tone, title, field, meta, children }: { tone: keyof typeof DETAIL_TONE; title: string; field?: string; meta?: React.ReactNode; children: React.ReactNode }) {
  const toneStyle = DETAIL_TONE[tone];
  const Icon = toneStyle.icon;
  return (
    <section className={cn('overflow-hidden rounded-md border border-s-2 border-border', toneStyle.border)}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-border bg-muted/40 px-2.5 py-1.5 text-xs">
        <span className={cn('flex size-5 items-center justify-center rounded', toneStyle.badge)}><Icon className="size-3.5" /></span>
        <span className="font-medium text-foreground">{title}</span>
        {field && <code className="rounded bg-muted px-1 font-mono text-[11px] text-foreground/80">{field}</code>}
        {meta && <span className="ms-auto flex items-center gap-3 text-[11px] text-muted-foreground">{meta}</span>}
      </header>
      <pre dir="ltr" className="m-0 max-h-72 overflow-auto bg-code-surface/60 px-2.5 py-2 text-left font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">
        {children}
      </pre>
    </section>
  );
}

function InputArray({ items, added }: { items: unknown[]; added: boolean[] }) {
  if (items.length === 0) return <>[]</>;
  return (
    <>
      {'['}
      {items.map((item, i) => (
        <span key={i} className={cn('-mx-2.5 block px-2.5', added[i] && 'bg-primary-soft')}>
          <Json value={item} indent="  " />{i < items.length - 1 ? ',' : ''}
        </span>
      ))}
      {']'}
    </>
  );
}

function Json({ value, indent = '' }: { value: unknown; indent?: string }) {
  const text = indent + (JSON.stringify(value, null, 2) ?? 'undefined').replace(/\n/g, '\n' + indent);
  return <span dangerouslySetInnerHTML={{ __html: highlightJson(text) }} />;
}

function JsonPre({ children }: { children: React.ReactNode }) {
  return (
    <pre dir="ltr" className="m-0 max-h-72 overflow-auto rounded-md bg-code-surface/60 px-2.5 py-2 text-left font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">
      {children}
    </pre>
  );
}

function ToolLine({ step, direct }: { step: TraceStep; direct?: boolean }) {
  const { messages, t } = useI18n();
  const tr = messages.trace;
  return (
    <StepCollapsible
      status={step.error ? 'error' : undefined}
      icon={<WrenchIcon className="text-role-agent" />}
      title={<><Kind>{direct ? tr.directCall : tr.toolLabel}</Kind><span dir="ltr">{step.name}({JSON.stringify(step.args)}) → {step.error ? t(tr.threwError, { error: String(step.error) }) : JSON.stringify(step.result)}</span></>}
    >
      <JsonPre>
        <Label>{tr.argsHeading}</Label><Json value={step.args} />
        <Label>{step.error ? tr.exceptionHeading : tr.returnHeading}</Label>{step.error ? <span className="text-destructive">{step.error}</span> : <Json value={step.result} />}
      </JsonPre>
    </StepCollapsible>
  );
}

function StepCollapsible({ status, icon, title, description, children }: {
  status?: 'running' | 'error'; icon: React.ReactNode; title: React.ReactNode; description?: string; children: React.ReactNode;
}) {
  return (
    <TraceCollapsible>
      <TraceCollapsibleTrigger>
        <TraceLine status={status} className="text-[13px]">
          <TraceIcon>{icon}</TraceIcon>
          <TraceTitle>{title}</TraceTitle>
          {description && <TraceDescription>{description}</TraceDescription>}
        </TraceLine>
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>{children}</TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

const Kind = ({ children }: { children: React.ReactNode }) => <span className="me-1.5 font-medium">{children}</span>;

const Label = ({ children }: { children: React.ReactNode }) => <span className="mt-1.5 block font-sans text-[11px] text-muted-foreground first:mt-0">{children}</span>;
