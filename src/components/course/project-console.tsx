'use client';

import type { ReactNode } from 'react';
import { Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SandboxResult, TraceEvent } from '@/lib/execution/types';

export function ProjectRunControls({ input, onInput, onRun, onStop, running, disabled = false }: { input: string; onInput: (value: string) => void; onRun: () => void; onStop: () => void; running: boolean; disabled?: boolean }) {
  return <div className="project-run-controls run-toolbar">
    <label>输入<input aria-label="工程输入" value={input} onChange={event => onInput(event.target.value)} /></label>
    {running ? <Button onClick={onStop}><Square size={14} />停止运行</Button> : <Button disabled={disabled} onClick={onRun}><Play size={14} />运行工程</Button>}
  </div>;
}

export function ProjectRunOutput({ result, events, running, children }: { result: SandboxResult | null; events: TraceEvent[]; running: boolean; children?: ReactNode }) {
  const answer = result?.value && typeof result.value === 'object' && 'answer' in result.value && typeof result.value.answer === 'string' ? result.value.answer : undefined;
  return <div className="project-run-output">
    <p>{running ? '运行中' : result ? { completed: '运行完成', failed: '运行失败', limited: '已达到上限', stopped: '已停止' }[result.status] : '尚未运行'}</p>
    {events.some(event => event.kind === 'log') && <pre>{events.filter(event => event.kind === 'log').map(event => String(event.output)).join('\n')}</pre>}
    {answer !== undefined && <div className="project-answer"><h3>助理回答</h3><pre>{answer}</pre></div>}
    {result?.value !== undefined && (answer === undefined ? <pre>{JSON.stringify(result.value, null, 2)}</pre> : <details><summary>返回对象</summary><pre>{JSON.stringify(result.value, null, 2)}</pre></details>)}
    {result?.error && <p className="error-message">{result.error}</p>}
    {children}
  </div>;
}
