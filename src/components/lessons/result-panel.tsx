'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { cn } from '@/lib/utils';
import type { CheckResult, LogLine, RunError } from '@/lib/lessons/runner';
import type { ProvidedPreview } from '@/lib/lessons/provided';
import type { CourseId, TraceStep } from '@/lib/lessons/types';
import { ProvidedView } from './provided-bar';
import { TraceFlow } from './trace-flow';

export type RunView =
  | { status: 'ok' | 'error'; error: RunError | null; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number; fromStarter?: boolean; real?: boolean }
  | { status: 'timeout'; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number; fromStarter?: boolean; real?: boolean }
  | { status: 'failure'; message: string; title?: string };

export type ResultTab = 'output' | 'trace' | 'checks' | 'harness' | 'session' | 'project' | 'provided';

interface ResultPanelProps {
  tab: ResultTab;
  onTab: (tab: ResultTab) => void;
  running: 'run' | 'submit' | null;
  run: RunView | null;
  live: LogLine[] | null;
  liveTrace: TraceStep[] | null;
  checks: CheckResult[] | null;
  traceFrom: 'run' | 'check';
  onTraceFrom: (from: 'run' | 'check') => void;
  course: CourseId;
  pinned: ProvidedPreview | null;
  onUnpin: () => void;
  project?: ReactNode;
  projectChanges?: number;
  onStarterReal?: () => void;
  harness?: ReactNode;
  harnessBadge?: { text: string; tone?: 'good' | 'bad' } | null;
  session?: ReactNode;
  sessionLines?: number;
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('-mb-px flex-none cursor-pointer border-b-2 px-2.5 pt-2.5 pb-2 text-sm whitespace-nowrap', active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
      {children}
    </button>
  );
}

const Count = ({ children, tone }: { children: React.ReactNode; tone?: 'good' | 'bad' }) => (
  <span className={cn('ms-1 rounded-full bg-muted px-1.5 text-[11px]', tone === 'good' && 'bg-role-agent-soft text-role-agent', tone === 'bad' && 'bg-destructive/10 text-destructive')}>{children}</span>
);

export function ResultPanel({ tab, onTab, running, run, live, liveTrace, checks, traceFrom, onTraceFrom, course, pinned, onUnpin, project, projectChanges, onStarterReal, harness, harnessBadge, session, sessionLines }: ResultPanelProps) {
  const { messages, t } = useI18n();
  const rm = messages.result;
  const firstFail = checks?.find((c) => !c.ok && !c.skipped) ?? null;
  const passed = checks ? checks.filter((c) => c.ok).length : 0;
  const following = running === 'run' && traceFrom === 'run';
  const runTrace = running === 'run' ? liveTrace ?? [] : run && run.status !== 'failure' ? run.trace : [];
  const traceSteps = traceFrom === 'check' && checks ? (firstFail ?? checks[0])?.trace ?? [] : runTrace;

  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  useLayoutEffect(() => { if (running === 'run') stick.current = true; }, [running]);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && running === 'run' && stick.current) el.scrollTop = el.scrollHeight;
  }, [running, live, liveTrace, tab]);
  const onScroll = () => {
    const el = scrollRef.current;
    if (el && running === 'run') stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex flex-none gap-0.5 overflow-x-auto border-b px-2">
        <TabButton active={tab === 'output'} onClick={() => onTab('output')}>{rm.tabOutput}</TabButton>
        <TabButton active={tab === 'trace'} onClick={() => onTab('trace')}>{rm.tabTrace}{runTrace.length > 0 && <Count>{runTrace.length}</Count>}</TabButton>
        <TabButton active={tab === 'checks'} onClick={() => onTab('checks')}>{rm.tabChecks}{checks && <Count tone={passed === checks.length ? 'good' : 'bad'}>{passed}/{checks.length}</Count>}</TabButton>
        {harness && <TabButton active={tab === 'harness'} onClick={() => onTab('harness')}>{rm.tabHarness}{harnessBadge && <Count tone={harnessBadge.tone}>{harnessBadge.text}</Count>}</TabButton>}
        {session && <TabButton active={tab === 'session'} onClick={() => onTab('session')}>{rm.tabSession}{!!sessionLines && <Count>{t(rm.linesBadge, { count: sessionLines })}</Count>}</TabButton>}
        {project && <TabButton active={tab === 'project'} onClick={() => onTab('project')}>{rm.tabProject}{!!projectChanges && <Count>{t(rm.changesBadge, { count: projectChanges })}</Count>}</TabButton>}
        {pinned && (
          <span className="flex min-w-0 items-center">
            <TabButton active={tab === 'provided'} onClick={() => onTab('provided')}>{rm.tabProvided} · <span className="font-mono text-[13px]">{pinned.name}</span></TabButton>
            <button type="button" aria-label={t(rm.unpinAria, { name: pinned.name })} className="cursor-pointer rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={onUnpin}><XIcon className="size-3.5" /></button>
          </span>
        )}
      </div>
      {tab === 'harness' && harness
        ? harness
        : tab === 'session' && session
        ? session
        : tab === 'project' && project
        ? project
        : tab === 'provided' && pinned
        ? <div className="min-h-0 flex-1 overflow-auto"><ProvidedView course={course} preview={pinned} /></div>
        : <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto px-3.5 py-3 text-sm">
        {tab === 'output' && <OutputView run={run} running={running} live={live} onTrace={() => { onTraceFrom('run'); onTab('trace'); }} onStarterReal={onStarterReal} />}
        {tab === 'trace' && (
          traceSteps.length === 0
            ? <p className="text-[13px] text-muted-foreground">{following ? rm.traceLiveEmpty : rm.traceEmpty}</p>
            : <>
                {checks && (
                  <p className="mb-2 text-[13px] text-muted-foreground">
                    {traceFrom === 'check'
                      ? <>{t(rm.traceShowingCheck, { label: (firstFail ?? checks[0])?.label ?? '' })}{' '}<button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('run')}>{rm.viewMyRun}</button></>
                      : <button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('check')}>{rm.viewCheckTrace}</button>}
                  </p>
                )}
                <TraceFlow steps={traceSteps} live={following} />
              </>
        )}
        {tab === 'checks' && (
          !checks
            ? <p className="text-[13px] text-muted-foreground">{running === 'submit' ? rm.checksRunning : rm.checksEmpty}</p>
            : <>
                {passed === checks.length && <div className="mb-2.5 rounded-md bg-role-agent-soft px-3 py-2 font-medium text-role-agent">{rm.allPassed}</div>}
                {checks.map((c) => (
                  <div key={c.label} className={cn('flex gap-2.5 border-b py-2 text-[13.5px] last:border-b-0', c.skipped && 'text-muted-foreground')}>
                    <span className="w-4 flex-none pt-0.5">{c.ok ? <CheckIcon className="size-4 text-role-agent" /> : c.skipped ? <span className="block text-center">·</span> : <XIcon className="size-4 text-destructive" />}</span>
                    <div className="min-w-0">
                      {c.label}
                      {c.skipped && <div className="text-[13px]">{rm.solveAboveFirst}</div>}
                      {!c.ok && !c.skipped && c.error && (
                        <>
                          <div className="mt-0.5 text-[13px] text-destructive">{c.error.runtime ? rm.runtimeErrorPrefix : ''}{c.error.message}</div>
                          <button type="button" className="mt-1 text-[12.5px] text-primary hover:underline" onClick={() => { onTraceFrom('check'); onTab('trace'); }}>{rm.viewThisCheckTrace}</button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </>
        )}
      </div>}
    </section>
  );
}

function LogText({ logs }: { logs: LogLine[] }) {
  return (
    <pre dir="ltr" className="m-0 text-left font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words">
      {logs.map((l, i) => <span key={i} className={cn(l.k === 'error' && 'text-destructive')}>{l.t}{!l.w && i < logs.length - 1 && '\n'}</span>)}
    </pre>
  );
}

function OutputView({ run, running, live, onTrace, onStarterReal }: { run: RunView | null; running: 'run' | 'submit' | null; live: LogLine[] | null; onTrace: () => void; onStarterReal?: () => void }) {
  const { messages, t } = useI18n();
  const rm = messages.result;
  if (!run && running === 'run' && live?.length) {
    return (
      <>
        <div className="mb-2 text-[12.5px] text-muted-foreground">{rm.running}</div>
        <LogText logs={live} />
      </>
    );
  }
  if (!run) return <p className="text-[13px] text-muted-foreground">{running ? rm.running : rm.outputEmpty}</p>;
  if (run.status === 'failure') return <ErrorBox title={run.title ?? rm.executorError}>{run.message}</ErrorBox>;
  const logs = run.logs.length
    ? <LogText logs={run.logs} />
    : <p className="text-[13px] text-muted-foreground">{rm.noOutput}</p>;
  const callsText = run.real
    ? t(rm.realModelCalls, { calls: run.calls })
    : run.fromStarter && onStarterReal
      ? t(rm.mockModelCalls, { calls: run.calls })
      : t(rm.modelCalls, { calls: run.calls });
  const meta = (
    <span className="text-muted-foreground">
      {run.fromStarter && rm.starterTag}{callsText} · {t(rm.seconds, { sec: (run.ms / 1000).toFixed(2) })}
      {run.fromStarter && !run.real && onStarterReal && <> · <button type="button" title={rm.runStarterRealTitle} className="text-primary hover:underline" onClick={onStarterReal}>{rm.runStarterReal}</button></>}
    </span>
  );
  if (run.status === 'timeout') {
    return (
      <>
        <div className="mb-2 flex gap-2 text-[12.5px]"><span className="font-medium text-destructive">{rm.runTimeout}</span>{meta}</div>
        {logs}
        <ErrorBox title={rm.timeoutTitle}>
          {rm.timeoutDesc}
          {run.trace.length > 0 && <button type="button" className="mt-1.5 block text-primary hover:underline" onClick={onTrace}>{rm.seeWhereStopped}</button>}
        </ErrorBox>
      </>
    );
  }
  return (
    <>
      <div className="mb-2 flex gap-2 text-[12.5px]">{run.error ? <span className="font-medium text-destructive">{rm.runError}</span> : <span className="font-medium text-role-agent">{rm.runFinished}</span>}{meta}</div>
      {logs}
      {run.error && (
        <ErrorBox title={run.error.limit ? rm.limitAbortedTitle : run.error.mock ? rm.mockRejectedTitle : rm.runError}>
          {run.error.message}
          {run.error.line && <div className="font-mono text-xs text-muted-foreground">{t(rm.approxLine, { line: run.error.line })}</div>}
          {run.trace.length > 0 && <button type="button" className="mt-1.5 block text-primary hover:underline" onClick={onTrace}>{rm.seeWhichStep}</button>}
        </ErrorBox>
      )}
    </>
  );
}

function ErrorBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-2.5 rounded-md border border-destructive/60 bg-destructive/5 px-3 py-2 text-[13px]">
      <div className="font-medium text-destructive">{title}</div>
      {children}
    </div>
  );
}
