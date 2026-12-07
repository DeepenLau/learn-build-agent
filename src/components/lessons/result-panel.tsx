'use client';

import { BotIcon, CheckIcon, OctagonXIcon, WrenchIcon, XIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace';
import type { CheckResult, LogLine, RunError } from '@/lib/lessons/runner';
import type { TraceStep } from '@/lib/lessons/types';

export type RunView =
  | { status: 'ok' | 'error'; error: RunError | null; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number; fromStarter?: boolean }
  | { status: 'timeout'; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number; fromStarter?: boolean }
  | { status: 'failure'; message: string; title?: string };

export type ResultTab = 'output' | 'trace' | 'checks';

interface ResultPanelProps {
  tab: ResultTab;
  onTab: (tab: ResultTab) => void;
  running: 'run' | 'submit' | null;
  run: RunView | null;
  checks: CheckResult[] | null;
  traceFrom: 'run' | 'check';
  onTraceFrom: (from: 'run' | 'check') => void;
}

const json = (value: unknown) => JSON.stringify(value, null, 2);

/** 轨迹里的一步：一行摘要，点开看完整的请求和返回。 */
function StepRow({ step }: { step: TraceStep }) {
  if (step.kind === 'limit') {
    return (
      <TraceLine status="error" className="text-[13px]">
        <TraceIcon><OctagonXIcon /></TraceIcon>
        <TraceTitle><Kind>中止</Kind>平台在这里停下了这次运行</TraceTitle>
      </TraceLine>
    );
  }
  if (step.kind === 'tool') {
    return (
      <StepCollapsible
        status={step.error ? 'error' : undefined}
        icon={<WrenchIcon className="text-status-amber" />}
        title={<><Kind>工具</Kind>{step.name}({JSON.stringify(step.args)}) → {step.error ? `抛出异常：${step.error}` : JSON.stringify(step.result)}</>}
      >
        <Label>参数</Label>{json(step.args)}<Label>{step.error ? '异常' : '返回'}</Label>{step.error ?? json(step.result)}
      </StepCollapsible>
    );
  }
  const input = step.request?.input;
  const calls = step.response?.output?.filter((o: { type: string }) => o.type === 'function_call') ?? [];
  const text: string = step.response?.output_text ?? '';
  const summary = step.error ? (step.error.startsWith('请求被取消') ? '请求被取消' : '请求被拒绝')
    : step.pending ? '等待回复…'
    : calls.length ? `请求工具 ${calls.map((c: { name: string; arguments: string }) => `${c.name}(${c.arguments})`).join('、')}`
    : `回答"${text.slice(0, 40)}${text.length > 40 ? '…' : ''}"${step.response?.status === 'incomplete' ? '（被截断）' : ''}`;
  return (
    <StepCollapsible
      status={step.error ? 'error' : step.pending ? 'running' : undefined}
      icon={<BotIcon className={step.error ? undefined : 'text-primary'} />}
      title={<><Kind>模型</Kind>{summary}</>}
      description={Array.isArray(input) ? `input ${input.length} 项` : 'input 是字符串'}
    >
      {step.request?.instructions != null && <><Label>instructions</Label>{String(step.request.instructions)}</>}
      <Label>发出的 input</Label>{json(input)}
      {Array.isArray(step.request?.tools) && <><Label>tools</Label>{step.request.tools.map((t: { name?: string }) => t?.name).join(', ')}</>}
      <Label>{step.error ? '错误' : '返回的 output'}</Label>{step.error ?? (step.pending ? '（还没有回复）' : json(step.response?.output))}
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
      <TraceCollapsibleContent>
        <pre className="m-0 max-h-72 overflow-auto rounded-md bg-code-surface/60 px-2.5 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">
          {children}
        </pre>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  );
}

const Kind = ({ children }: { children: React.ReactNode }) => <span className="mr-1.5 font-medium">{children}</span>;

const Label = ({ children }: { children: React.ReactNode }) => <span className="mt-1.5 block font-sans text-[11px] text-muted-foreground first:mt-0">{children}</span>;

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

export function ResultPanel({ tab, onTab, running, run, checks, traceFrom, onTraceFrom }: ResultPanelProps) {
  const firstFail = checks?.find((c) => !c.ok && !c.skipped) ?? null;
  const passed = checks ? checks.filter((c) => c.ok).length : 0;
  const runTrace = run && run.status !== 'failure' ? run.trace : [];
  const traceSteps = traceFrom === 'check' && checks ? (firstFail ?? checks[0])?.trace ?? [] : runTrace;

  return (
    <section className="flex min-h-0 flex-1 flex-col bg-background">
      <div className="flex gap-0.5 border-b px-2">
        <TabButton active={tab === 'output'} onClick={() => onTab('output')}>输出</TabButton>
        <TabButton active={tab === 'trace'} onClick={() => onTab('trace')}>轨迹{runTrace.length > 0 && <Count>{runTrace.length}</Count>}</TabButton>
        <TabButton active={tab === 'checks'} onClick={() => onTab('checks')}>检查{checks && <Count tone={passed === checks.length ? 'good' : 'bad'}>{passed}/{checks.length}</Count>}</TabButton>
      </div>
      <div className="min-h-0 flex-1 overflow-auto px-3.5 py-3 text-sm">
        {tab === 'output' && <OutputView run={run} running={running} onTrace={() => { onTraceFrom('run'); onTab('trace'); }} />}
        {tab === 'trace' && (
          traceSteps.length === 0
            ? <p className="text-[13px] text-muted-foreground">运行后，这里按顺序列出每一次模型请求和工具调用。点开能看到发给模型的完整 input。</p>
            : <>
                {checks && (
                  <p className="mb-2 text-[13px] text-muted-foreground">
                    {traceFrom === 'check'
                      ? <>显示的是检查「{(firstFail ?? checks[0])?.label}」那次运行的轨迹。<button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('run')}>看我的运行</button></>
                      : <button type="button" className="text-primary hover:underline" onClick={() => onTraceFrom('check')}>看检查时的轨迹</button>}
                  </p>
                )}
                <Trace>{traceSteps.map((step, i) => <StepRow key={i} step={step} />)}</Trace>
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
      </div>
    </section>
  );
}

function OutputView({ run, running, onTrace }: { run: RunView | null; running: 'run' | 'submit' | null; onTrace: () => void }) {
  if (!run) return <p className="text-[13px] text-muted-foreground">{running ? '运行中…' : '这里显示 console.log 的内容。'}</p>;
  if (run.status === 'failure') return <ErrorBox title={run.title ?? '执行器出错'}>{run.message}</ErrorBox>;
  const logs = run.logs.length
    ? <pre className="m-0 font-mono text-[13px] leading-relaxed whitespace-pre-wrap break-words">{run.logs.map((l, i) => <span key={i} className={cn('block', l.k === 'error' && 'text-destructive')}>{l.t}</span>)}</pre>
    : <p className="text-[13px] text-muted-foreground">（没有输出）</p>;
  const meta = <span className="text-muted-foreground">{run.fromStarter && '起点代码 · '}模型请求 {run.calls} 次 · {(run.ms / 1000).toFixed(2)} 秒</span>;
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
