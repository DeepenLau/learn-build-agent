'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { CheckIcon, XIcon } from 'lucide-react';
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

export type ResultTab = 'output' | 'trace' | 'checks' | 'session' | 'project' | 'provided';

interface ResultPanelProps {
  tab: ResultTab;
  onTab: (tab: ResultTab) => void;
  running: 'run' | 'submit' | null;
  run: RunView | null;
  /** 「运行」进行中已经收到的输出，边跑边显示。 */
  live: LogLine[] | null;
  /** 「运行」进行中最新的一份轨迹，边跑边显示。 */
  liveTrace: TraceStep[] | null;
  checks: CheckResult[] | null;
  traceFrom: 'run' | 'check';
  onTraceFrom: (from: 'run' | 'check') => void;
  course: CourseId;
  /** 从「已提供」卡片固定下来的函数，有它才显示这个页签。 */
  pinned: ProvidedPreview | null;
  onUnpin: () => void;
  /** 「项目」页签的内容，有项目文件的课程（coding agent）才有。 */
  project?: ReactNode;
  /** 上一次运行改了几个文件，显示在「项目」页签上。 */
  projectChanges?: number;
  /** 保存了真实模型时才有：用真实模型再跑一次起点代码。 */
  onStarterReal?: () => void;
  /** 「会话文件」页签的内容，课时写了 sessionFile 才有。 */
  session?: ReactNode;
  /** 会话文件现在有几行，显示在页签上。 */
  sessionLines?: number;
}


function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn('-mb-px border-b-2 px-2.5 pt-2.5 pb-2 text-sm', active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
      {children}
    </button>
  );
}

const Count = ({ children, tone }: { children: React.ReactNode; tone?: 'good' | 'bad' }) => (
  <span className={cn('ml-1 rounded-full bg-muted px-1.5 text-[11px]', tone === 'good' && 'bg-role-agent-soft text-role-agent', tone === 'bad' && 'bg-destructive/10 text-destructive')}>{children}</span>
);

export function ResultPanel({ tab, onTab, running, run, live, liveTrace, checks, traceFrom, onTraceFrom, course, pinned, onUnpin, project, projectChanges, onStarterReal, session, sessionLines }: ResultPanelProps) {
  const firstFail = checks?.find((c) => !c.ok && !c.skipped) ?? null;
  const passed = checks ? checks.filter((c) => c.ok).length : 0;
  const following = running === 'run' && traceFrom === 'run';
  const runTrace = running === 'run' ? liveTrace ?? [] : run && run.status !== 'failure' ? run.trace : [];
  const traceSteps = traceFrom === 'check' && checks ? (firstFail ?? checks[0])?.trace ?? [] : runTrace;

  // 运行中内容不断变长：滚动条停在底部时跟着往下走，学员往上翻了就不打扰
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
      <div className="flex gap-0.5 border-b px-2">
        <TabButton active={tab === 'output'} onClick={() => onTab('output')}>输出</TabButton>
        <TabButton active={tab === 'trace'} onClick={() => onTab('trace')}>轨迹{runTrace.length > 0 && <Count>{runTrace.length}</Count>}</TabButton>
        <TabButton active={tab === 'checks'} onClick={() => onTab('checks')}>检查{checks && <Count tone={passed === checks.length ? 'good' : 'bad'}>{passed}/{checks.length}</Count>}</TabButton>
        {session && <TabButton active={tab === 'session'} onClick={() => onTab('session')}>会话文件{!!sessionLines && <Count>{sessionLines} 行</Count>}</TabButton>}
        {project && <TabButton active={tab === 'project'} onClick={() => onTab('project')}>项目{!!projectChanges && <Count>改 {projectChanges}</Count>}</TabButton>}
        {pinned && (
          <span className="flex min-w-0 items-center">
            <TabButton active={tab === 'provided'} onClick={() => onTab('provided')}>已提供 · <span className="font-mono text-[13px]">{pinned.name}</span></TabButton>
            <button type="button" aria-label={'取消固定 ' + pinned.name} className="rounded-sm p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground" onClick={onUnpin}><XIcon className="size-3.5" /></button>
          </span>
        )}
      </div>
      {tab === 'session' && session
        ? session
        : tab === 'project' && project
        ? project
        : tab === 'provided' && pinned
        ? <div className="min-h-0 flex-1 overflow-auto"><ProvidedView course={course} preview={pinned} /></div>
        : <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-auto px-3.5 py-3 text-sm">
        {tab === 'output' && <OutputView run={run} running={running} live={live} onTrace={() => { onTraceFrom('run'); onTab('trace'); }} onStarterReal={onStarterReal} />}
        {tab === 'trace' && (
          traceSteps.length === 0
            ? <p className="text-[13px] text-muted-foreground">{following ? '运行中。第一次请求模型以后，这里会边跑边列出每一步。' : '运行后，这里按轮次列出每一次模型请求，它请求的工具调用挂在下面。点开一轮，能看到这次发给模型的 input 比上一轮多了什么。'}</p>
            : <>
                {checks && (
                  <p className="mb-2 text-[13px] text-muted-foreground">
                    {traceFrom === 'check'
                      ? <>显示的是检查「{(firstFail ?? checks[0])?.label}」那次运行的轨迹。<button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('run')}>看我的运行</button></>
                      : <button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('check')}>看检查时的轨迹</button>}
                  </p>
                )}
                <TraceFlow steps={traceSteps} live={following} />
              </>
        )}
        {tab === 'checks' && (
          !checks
            ? <p className="text-[13px] text-muted-foreground">{running === 'submit' ? '检查中…' : '点「提交」后，平台会换几种情况调用你的代码，逐条检查。'}</p>
            : <>
                {passed === checks.length && <div className="mb-2.5 rounded-md bg-role-agent-soft px-3 py-2 font-medium text-role-agent">全部通过</div>}
                {checks.map((c) => (
                  <div key={c.label} className={cn('flex gap-2.5 border-b py-2 text-[13.5px] last:border-b-0', c.skipped && 'text-muted-foreground')}>
                    <span className="w-4 flex-none pt-0.5">{c.ok ? <CheckIcon className="size-4 text-role-agent" /> : c.skipped ? <span className="block text-center">·</span> : <XIcon className="size-4 text-destructive" />}</span>
                    <div className="min-w-0">
                      {c.label}
                      {c.skipped && <div className="text-[13px]">先解决上面那条</div>}
                      {!c.ok && !c.skipped && c.error && (
                        <>
                          <div className="mt-0.5 text-[13px] text-destructive">{c.error.runtime ? '运行出错：' : ''}{c.error.message}</div>
                          <button type="button" className="mt-1 text-[12.5px] text-primary hover:underline" onClick={() => { onTraceFrom('check'); onTab('trace'); }}>看这次检查的轨迹</button>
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

/** console.log 每条占一行；process.stdout.write 的内容不换行，接着往后写。 */
function LogText({ logs }: { logs: LogLine[] }) {
  return (
    <pre className="m-0 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words">
      {logs.map((l, i) => <span key={i} className={cn(l.k === 'error' && 'text-destructive')}>{l.t}{!l.w && i < logs.length - 1 && '\n'}</span>)}
    </pre>
  );
}

function OutputView({ run, running, live, onTrace, onStarterReal }: { run: RunView | null; running: 'run' | 'submit' | null; live: LogLine[] | null; onTrace: () => void; onStarterReal?: () => void }) {
  if (!run && running === 'run' && live?.length) {
    return (
      <>
        <div className="mb-2 text-[12.5px] text-muted-foreground">运行中…</div>
        <LogText logs={live} />
      </>
    );
  }
  if (!run) return <p className="text-[13px] text-muted-foreground">{running ? '运行中…' : '这里显示 console.log 的内容。'}</p>;
  if (run.status === 'failure') return <ErrorBox title={run.title ?? '执行器出错'}>{run.message}</ErrorBox>;
  const logs = run.logs.length
    ? <LogText logs={run.logs} />
    : <p className="text-[13px] text-muted-foreground">（没有输出）</p>;
  const meta = (
    <span className="text-muted-foreground">
      {run.fromStarter && '起点代码 · '}{run.real ? '真实模型请求' : run.fromStarter && onStarterReal ? '模拟模型请求' : '模型请求'} {run.calls} 次 · {(run.ms / 1000).toFixed(2)} 秒
      {run.fromStarter && !run.real && onStarterReal && <> · <button type="button" title="起点代码默认用模拟模型，稳定看到这一课要解决的问题；真实模型常常会自己绕过去" className="text-primary hover:underline" onClick={onStarterReal}>用真实模型再跑一次</button></>}
    </span>
  );
  if (run.status === 'timeout') {
    return (
      <>
        <div className="mb-2 flex gap-2 text-[12.5px]"><span className="font-medium text-destructive">运行超时</span>{meta}</div>
        {logs}
        <ErrorBox title="代码一直没有返回，平台已经停止了它">
          可能是一个停不下来的循环，也可能是在等一个一直不回复的请求。
          {run.trace.length > 0 && <button type="button" className="mt-1.5 block text-primary hover:underline" onClick={onTrace}>在轨迹里看停在了哪一步</button>}
        </ErrorBox>
      </>
    );
  }
  return (
    <>
      <div className="mb-2 flex gap-2 text-[12.5px]">{run.error ? <span className="font-medium text-destructive">运行出错</span> : <span className="font-medium text-role-agent">运行结束</span>}{meta}</div>
      {logs}
      {run.error && (
        <ErrorBox title={run.error.limit ? '平台中止了这次运行' : run.error.mock ? '模拟模型拒绝了请求' : '运行出错'}>
          {run.error.message}
          {run.error.line && <div className="font-mono text-xs text-muted-foreground">大约在第 {run.error.line} 行</div>}
          {run.trace.length > 0 && <button type="button" className="mt-1.5 block text-primary hover:underline" onClick={onTrace}>在轨迹里看是哪一步</button>}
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
