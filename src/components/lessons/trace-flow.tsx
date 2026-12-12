'use client';

import { useMemo, useRef, useState } from 'react';
import { ArrowDownLeftIcon, ArrowUpRightIcon, BotIcon, HistoryIcon, LoaderCircleIcon, OctagonXIcon, UserRoundIcon, WrenchIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace';
import { estimateTokens, finalAttempt, groupTrace, roundCalls, splitInput, type InputItem, type TraceCall, type TraceCallGroup, type TraceRound } from '@/lib/lessons/trace-view';
import type { TraceStep } from '@/lib/lessons/types';
import { highlightJson } from './highlight';
import { useProjectLink } from './project-panel';

// 轨迹面板：按时间往下排用户消息、每一轮模型请求和它调用的工具。
// 每次工具调用连着它执行时的文件读写、命令，和交回模型的结果；原始 JSON 收在「原始请求」里

type OutputItem = { type?: string; content?: { text?: string }[]; summary?: { text?: string }[] };

const isWrite = (op: TraceStep) => /write|append|mkdir|rmSync|unlink/i.test(String(op.name));
const firstLine = (text: string, max = 72) => {
  const line = text.split('\n')[0];
  return line.length > max ? line.slice(0, max) + '…' : line + (text.includes('\n') ? ' …' : '');
};
const show = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value));

/** 参数里最能说明这次调用做什么的一项（路径、命令……），其余的压成一行摘要。 */
function describeArgs(args: unknown): { target: string; rest: string } {
  if (!args || typeof args !== 'object') return { target: '', rest: typeof args === 'string' ? firstLine(args, 40) : '' };
  const entries = Object.entries(args as Record<string, unknown>);
  const key = ['path', 'command', 'pattern', 'city', 'query', 'url', 'file', 'title'].find((k) => typeof (args as Record<string, unknown>)[k] === 'string');
  const rest = entries.filter(([k]) => k !== key).map(([k, v]) => {
    if (Array.isArray(v)) return `${k} × ${v.length}`;
    if (typeof v === 'string') return v.length > 24 ? `${k} ${v.length} 字` : `${k}: "${v}"`;
    return `${k}: ${firstLine(JSON.stringify(v) ?? '', 24)}`;
  }).join('，');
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

/** live：运行还没结束，还没交回模型的结果显示成"等待"，末尾标出运行中。 */
export function TraceFlow({ steps, live = false }: { steps: TraceStep[]; live?: boolean }) {
  const entries = useMemo(() => groupTrace(steps), [steps]);
  const groups = useMemo(() => entries.map((e, i) => (e.kind === 'round' ? roundCalls(entries, i) : null)), [entries]);
  const listRef = useRef<HTMLDivElement>(null);
  const jump = (i: number) => listRef.current?.querySelector(`[data-entry="${i}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Overview entries={entries} groups={groups} onJump={jump} />
      <div ref={listRef} className="relative flex min-w-0 flex-col gap-3.5 pl-7 before:absolute before:top-2 before:bottom-2 before:left-[9px] before:border-l-2 before:border-border">
        {entries.map((entry, i) => {
          if (entry.kind !== 'round') return entry.kind === 'limit'
            ? <Node key={i} index={i} marker={<OctagonXIcon className="size-3 text-destructive" />} tone="bad"><span className="text-[13px] font-medium text-destructive">中止</span><span className="ml-2 text-[13px] text-destructive">平台在这里停下了这次运行</span></Node>
            : <Node key={i} index={i} marker={<WrenchIcon className="size-3" />}><ToolLine step={entry.step} direct /></Node>;
          const before = entries.slice(0, i).some((e) => e.kind === 'round');
          // instructions 和上一次请求不一样时，在标题旁写出第一行，分得清是哪段代码发的请求（比如压缩时写摘要的那次）
          const prev = entries.slice(0, i).reverse().find((e): e is TraceRound => e.kind === 'round');
          // 上一轮模型已经回答完（没再要工具），这条用户消息是新的一轮对话；上一轮还在调工具，才是运行中途的插话
          const prevIndex = prev ? entries.lastIndexOf(prev, i - 1) : -1;
          const afterAnswer = !!prev && !finalAttempt(prev).error && (groups[prevIndex]?.calls.length ?? 0) === 0;
          const ins = finalAttempt(entry).request?.instructions;
          const prevIns = prev ? finalAttempt(prev).request?.instructions : undefined;
          const insLine = typeof ins === 'string' && ins !== prevIns && (prev || entries.slice(i + 1).some((e) => e.kind === 'round')) ? firstLine(ins, 48) : undefined;
          const { history, users } = splitInput(entry);
          return (
            <div key={i} className="flex min-w-0 flex-col gap-3.5">
              {entry.fresh && before && <div className="-ml-7 border-t pt-2 text-[11px] text-muted-foreground">下面这次请求的 input 是重新拼的，和上一次没有重叠</div>}
              {history.length > 0 && <HistoryNode items={history} />}
              {users.map((u, k) => (
                <Node key={k} marker={<UserRoundIcon className="size-3" />}>
                  <div className="text-[13px] font-medium">{entry.fresh || afterAnswer ? '用户' : '用户插话'}</div>
                  <div className="text-[13px] break-words whitespace-pre-wrap">{firstLine(show((u as { content?: unknown }).content), 400)}</div>
                </Node>
              ))}
              <RoundNode index={i} round={entry} group={groups[i]!} live={live} instructions={insLine} />
            </div>
          );
        })}
        {live && <div className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground"><LoaderCircleIcon className="size-3.5 animate-spin" />运行中…</div>}
      </div>
    </div>
  );
}

const textOf = (content: unknown) =>
  typeof content === 'string' ? content : Array.isArray(content) ? content.map((c: { text?: string }) => c?.text ?? '').join('') : show(content ?? '');

function historyLine(it: InputItem): [string, string] {
  if (it?.type === 'function_call') {
    let args: unknown = it.arguments ?? '';
    try { args = JSON.parse(it.arguments || '{}'); } catch { /* 留原始字符串 */ }
    const { target, rest } = describeArgs(args);
    return ['调用', [it.name, target || rest].filter(Boolean).join(' ')];
  }
  if (it?.type === 'function_call_output') return ['结果', firstLine(show(it.output ?? ''), 60)];
  if (it?.type === 'reasoning') return ['推理', firstLine((it.summary ?? []).map((c) => c?.text ?? '').join('') || '（加密的推理内容）', 60)];
  if (it?.role === 'user') return ['用户', firstLine(textOf(it.content), 60)];
  if (it?.role === 'assistant') return ['助手', firstLine(textOf(it.content), 60)];
  return [it?.type ?? it?.role ?? '其他', firstLine(show(it), 60)];
}

/** 新开的一轮 input 开头带着的之前的对话，一项一行；超过 8 项先收起。 */
function HistoryNode({ items }: { items: InputItem[] }) {
  const [open, setOpen] = useState(items.length <= 8);
  return (
    <Node marker={<HistoryIcon className="size-3" />}>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-[13px] font-medium">之前的对话</span>
        <span className="text-xs text-muted-foreground">input 开头带着 {items.length} 项，模型这一轮都能看到</span>
        {items.length > 8 && <button type="button" className="text-xs text-primary hover:underline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{open ? '收起' : '展开'}</button>}
      </div>
      {open && (
        <ul className="m-0 mt-1 flex list-none flex-col gap-0.5 border-l-2 border-border/70 p-0 pl-2.5">
          {items.map((it, k) => {
            const [label, text] = historyLine(it);
            return (
              <li key={k} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 text-[12.5px]">
                <span className="text-xs leading-[18px] text-muted-foreground">{label}</span>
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
  const rounds = entries.map((e, i) => ({ e, g: groups[i], i })).filter((x): x is { e: TraceRound; g: TraceCallGroup; i: number } => x.e.kind === 'round');
  const calls = rounds.flatMap((r) => r.g.calls);
  const errors = calls.filter((c) => c.status === 'error').length + rounds.filter((r) => finalAttempt(r.e).error).length;
  const writes = rounds.flatMap((r) => r.e.tools).filter(isWrite).length;
  const stats = [`请求模型 ${rounds.length} 次`, `工具调用 ${calls.length} 次`, errors > 0 && `出错 ${errors} 次`, writes > 0 && `写文件 ${writes} 次`].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
      <span className="mr-1.5 text-[12.5px] text-muted-foreground">{stats}</span>
      {rounds.map(({ e, g, i }, k) => {
        const step = finalAttempt(e);
        const bad = !!step.error || g.calls.some((c) => c.status === 'error');
        const label = step.error ? '被拒' : step.pending ? '等待' : g.calls.length ? [...new Set(g.calls.map((c) => c.name))].join('、') : '回答';
        const done = !step.error && !step.pending && g.calls.length === 0;
        return (
          <span key={i} className="flex items-center gap-1">
            {k > 0 && <span className="text-[11px] text-muted-foreground">→</span>}
            <button
              type="button"
              onClick={() => onJump(i)}
              className={cn('rounded-full border px-2 py-px text-xs whitespace-nowrap hover:bg-muted', bad && 'border-destructive/50 text-destructive', done && 'border-role-agent/50 text-role-agent')}
            >
              {e.n} {label}{bad && ' ✗'}
            </button>
          </span>
        );
      })}
    </div>
  );
}

function Node({ index, marker, tone, children }: { index?: number; marker: React.ReactNode; tone?: 'bad' | 'done' | 'model'; children: React.ReactNode }) {
  return (
    <div data-entry={index} className="relative min-w-0 scroll-mt-2">
      <span className={cn('absolute top-0.5 -left-7 grid size-5 place-items-center rounded-full border-2 bg-background text-muted-foreground',
        tone === 'model' && 'border-primary text-primary', tone === 'done' && 'border-role-agent text-role-agent', tone === 'bad' && 'border-destructive text-destructive')}>{marker}</span>
      {children}
    </div>
  );
}

const Tag = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-sm border border-primary/40 px-1.5 text-[11px] leading-4 text-primary">{children}</span>
);

function RoundNode({ index, round, group, live, instructions }: { index: number; round: TraceRound; group: TraceCallGroup; live: boolean; instructions?: string }) {
  const [raw, setRaw] = useState(false);
  const step = finalAttempt(round);
  const output: OutputItem[] = step.response?.output ?? [];
  const reasoning = output.filter((o) => o?.type === 'reasoning').flatMap((o) => [...(o.content ?? []), ...(o.summary ?? [])]).map((c) => c?.text).filter(Boolean).join('\n');
  const text: string = step.response?.output_text ?? '';
  const answered = !step.error && !step.pending && group.calls.length === 0;
  const added = round.added.filter(Boolean).length;
  const meta = [`input ${round.items.length} 项`, `约 ${estimateTokens(step.request)} token`, added > 0 && `新增 ${added}`, round.removed > 0 && `裁掉 ${round.removed}`, round.attempts.length > 1 && `重试 ${round.attempts.length - 1} 次`].filter(Boolean).join(' · ');
  return (
    <Node index={index} marker={<BotIcon className="size-3" />} tone={step.error ? 'bad' : answered ? 'done' : 'model'}>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="text-[13px] font-medium">第 {round.n} 轮 · 模型</span>
        {step.real && <Tag>真实模型</Tag>}
        <span className="text-xs text-muted-foreground">{meta}</span>
        <button type="button" className="text-xs text-primary hover:underline" aria-expanded={raw} onClick={() => setRaw((v) => !v)}>{raw ? '收起原始请求' : '原始请求'}</button>
      </div>
      {instructions && <div className="mt-0.5 text-xs text-muted-foreground">instructions：<span className="text-foreground/80">{instructions}</span></div>}
      {reasoning && <p className="mt-1 line-clamp-2 text-[12.5px] text-muted-foreground italic" title={reasoning}>{reasoning}</p>}
      {step.error && <p className="mt-1 text-[13px] text-destructive">请求被拒绝：{String(step.error)}</p>}
      {step.pending && <p className="mt-1 text-[13px] text-muted-foreground">等待回复…</p>}
      {answered && (
        <div className="mt-1.5 rounded-md border border-role-agent/40 bg-role-agent-soft px-3 py-2 text-[13px] break-words whitespace-pre-wrap">
          {text || '（回答是空的）'}
          {step.response?.status === 'incomplete' && <span className="ml-1 text-status-amber">（被截断）</span>}
        </div>
      )}
      {!answered && text && <p className="mt-1 text-[13px] break-words whitespace-pre-wrap">{text}</p>}
      {group.calls.length > 0 && (
        <div className="mt-1.5 flex min-w-0 flex-col gap-2">
          {group.calls.map((c) => <CallCard key={c.callId} call={c} live={live} />)}
        </div>
      )}
      {group.loose.length > 0 && (
        <div className="mt-1.5 text-[12.5px]">
          <div className="text-xs text-muted-foreground">执行这一轮的工具时（分不清各属于哪次调用）</div>
          <OpList ops={group.loose} />
        </div>
      )}
      {raw && <div className="mt-1.5"><RoundDetail round={round} /></div>}
    </Node>
  );
}

function CallCard({ call, live }: { call: TraceCall; live: boolean }) {
  const [args, setArgs] = useState(false);
  const [full, setFull] = useState(false);
  const { target, rest } = describeArgs(call.args);
  // 参数里的路径是项目里的文件，就能点开到「项目」页签看
  const link = useProjectLink();
  const file = target ? link?.resolve(target) ?? null : null;
  const lines = call.output?.split('\n') ?? [];
  const long = lines.length > 4 || (call.output?.length ?? 0) > 400;
  const shown = full || !long ? call.output : lines.slice(0, 4).join('\n').slice(0, 400).trimEnd() + ' …';
  return (
    <div className={cn('min-w-0 overflow-hidden rounded-md border', call.status === 'error' && 'border-destructive/40')}>
      <div className="flex flex-wrap items-baseline gap-x-2 bg-muted/60 px-2.5 py-1.5">
        <WrenchIcon className="size-3 self-center text-role-agent" />
        <span className="font-mono text-[12.5px] font-medium">{call.name}</span>
        {target && (file
          ? <button type="button" title="在「项目」里打开这个文件" className="min-w-0 text-left font-mono text-[12.5px] break-all text-primary hover:underline" onClick={() => link!.open(file)}>{target}</button>
          : <span className="min-w-0 font-mono text-[12.5px] break-all">{target}</span>)}
        {rest && <span className="min-w-0 text-xs text-muted-foreground">{rest}</span>}
        <button type="button" className="ml-auto text-xs text-primary hover:underline" aria-expanded={args} onClick={() => setArgs((v) => !v)}>{args ? '收起参数' : '参数'}</button>
      </div>
      {args && <div className="px-2.5 pt-2"><JsonPre><Json value={call.args} /></JsonPre></div>}
      <dl className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 px-2.5 py-2 text-[12.5px] max-sm:grid-cols-1">
        {call.ops.length > 0 && <><dt className="pt-px text-xs text-muted-foreground">执行</dt><dd className="min-w-0"><OpList ops={call.ops} /></dd></>}
        <dt className="pt-px text-xs text-muted-foreground">结果</dt>
        <dd className="min-w-0">
          {call.output == null
            ? <span className="text-muted-foreground">{!live ? '没有交回模型：运行停在了这里，或者循环没把结果放进 input。' : call.ops.some((op) => op.name === 'runCommand' && op.result === undefined && !op.error) ? '命令还在运行…' : '等下一次请求模型时交回…'}</span>
            : <>
                <pre className={cn('m-0 font-mono text-[12.5px] leading-relaxed break-words whitespace-pre-wrap', call.status === 'error' && 'text-destructive')}>{shown}</pre>
                {long && <button type="button" className="text-xs text-primary hover:underline" onClick={() => setFull((v) => !v)}>{full ? '收起' : `展开全部（${lines.length} 行）`}</button>}
                <div className="text-[11.5px] text-muted-foreground">↳ 交回模型，第 {call.seenIn} 轮能看到</div>
              </>}
        </dd>
      </dl>
    </div>
  );
}

function OpList({ ops }: { ops: TraceStep[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {ops.map((op, i) => (
        <li key={i} className={cn('font-mono text-xs break-all', isWrite(op) && 'text-status-amber', op.error && 'text-destructive')}>
          {isWrite(op) ? '✎ ' : '· '}{opLabel(op)}
        </li>
      ))}
    </ul>
  );
}

/** 一轮的详情：发出的 input 和返回的 output 各占一块，原始 JSON 着色显示；input 里比上一轮新增的条目加底色。 */
function RoundDetail({ round }: { round: TraceRound }) {
  const step = finalAttempt(round);
  const input = step.request?.input;
  const output = step.response?.output;
  const newCount = round.added.filter(Boolean).length;
  const tools = Array.isArray(step.request?.tools) ? step.request.tools.map((t: { name?: string }) => t?.name).join(', ') : '';
  return (
    <div className="flex flex-col gap-2">
      <DetailBlock
        tone="in"
        title="发给模型"
        field="input"
        meta={<>
          {Array.isArray(input) && <span>{input.length} 项</span>}
          {newCount > 0 && <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-primary-soft ring-1 ring-primary/40" />新增 {newCount} 项</span>}
        </>}
      >
        {step.request?.instructions != null && <><Label>instructions</Label>{String(step.request.instructions)}<Label>input</Label></>}
        {Array.isArray(input) ? <InputArray items={input} added={round.added} /> : <Json value={input} />}
        {round.removed > 0 && <Label>上一轮的 {round.removed} 项这次没有发出去（被裁剪了）</Label>}
        {(step.restoredReasoning > 0 || step.regroupedCalls) && (
          <Label>
            {step.restoredReasoning > 0 && `其中 ${step.restoredReasoning} 项 reasoning 是平台补上的。`}
            {step.regroupedCalls && '同一次回复的工具调用被平台排到了一起，结果放在后面。'}
            这个模型在思考模式下调用工具后，要求把推理和那次回复的全部调用一起原样传回
          </Label>
        )}
        {tools && <><Label>tools</Label>{tools}</>}
      </DetailBlock>
      <DetailBlock
        tone={step.error ? 'bad' : 'out'}
        title={step.error ? '请求出错' : '模型返回'}
        field={step.error ? undefined : 'output'}
        meta={!step.error && Array.isArray(output) ? <span>{output.length} 项</span> : null}
      >
        {round.attempts.slice(0, -1).map((a, i) => (
          <span key={i}><Label>第 {i + 1} 次请求失败，原样重发</Label><span className="text-destructive">{String(a.error)}</span>{'\n'}</span>
        ))}
        {step.error ? <span className="text-destructive">{String(step.error)}</span> : step.pending ? '（还没有回复）' : <Json value={output} />}
      </DetailBlock>
    </div>
  );
}

const DETAIL_TONE = {
  in: { icon: ArrowUpRightIcon, badge: 'bg-primary-soft text-primary', border: 'border-l-primary/60' },
  out: { icon: ArrowDownLeftIcon, badge: 'bg-role-agent-soft text-role-agent', border: 'border-l-role-agent/60' },
  bad: { icon: OctagonXIcon, badge: 'bg-destructive/10 text-destructive', border: 'border-l-destructive/60' },
};

/** 原始请求里的一块：标题栏写明方向和字段名，下面是可以单独滚动的 JSON。 */
function DetailBlock({ tone, title, field, meta, children }: { tone: keyof typeof DETAIL_TONE; title: string; field?: string; meta?: React.ReactNode; children: React.ReactNode }) {
  const t = DETAIL_TONE[tone];
  const Icon = t.icon;
  return (
    <section className={cn('overflow-hidden rounded-md border border-l-2 border-border', t.border)}>
      <header className="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-border bg-muted/40 px-2.5 py-1.5 text-xs">
        <span className={cn('flex size-5 items-center justify-center rounded', t.badge)}><Icon className="size-3.5" /></span>
        <span className="font-medium text-foreground">{title}</span>
        {field && <code className="rounded bg-muted px-1 font-mono text-[11px] text-foreground/80">{field}</code>}
        {meta && <span className="ml-auto flex items-center gap-3 text-[11px] text-muted-foreground">{meta}</span>}
      </header>
      <pre className="m-0 max-h-72 overflow-auto bg-code-surface/60 px-2.5 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">
        {children}
      </pre>
    </section>
  );
}

/** input 数组按 JSON.stringify(_, null, 2) 的样子逐项排出来，方便给新增的条目加底色。 */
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
    <pre className="m-0 max-h-72 overflow-auto rounded-md bg-code-surface/60 px-2.5 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">
      {children}
    </pre>
  );
}

function ToolLine({ step, direct }: { step: TraceStep; direct?: boolean }) {
  return (
    <StepCollapsible
      status={step.error ? 'error' : undefined}
      icon={<WrenchIcon className="text-role-agent" />}
      title={<><Kind>{direct ? '程序调用' : '工具'}</Kind>{step.name}({JSON.stringify(step.args)}) → {step.error ? `抛出异常：${step.error}` : JSON.stringify(step.result)}</>}
    >
      <JsonPre>
        <Label>参数</Label><Json value={step.args} />
        <Label>{step.error ? '异常' : '返回'}</Label>{step.error ? <span className="text-destructive">{step.error}</span> : <Json value={step.result} />}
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

const Kind = ({ children }: { children: React.ReactNode }) => <span className="mr-1.5 font-medium">{children}</span>;

const Label = ({ children }: { children: React.ReactNode }) => <span className="mt-1.5 block font-sans text-[11px] text-muted-foreground first:mt-0">{children}</span>;
