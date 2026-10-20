'use client';

import { AlertCircle, CheckCircle2, LoaderCircle, Terminal } from 'lucide-react';
import type { ExecutionResult, ExecutionSnapshot, SourceLocation, TraceEvent } from '@/lib/execution/types';

const labels = { completed: '运行完成', failed: '运行失败', limited: '已达到上限', stopped: '已停止' };
export function RunResults({ result, running, events, code, view, onLocate }: { result: ExecutionResult | null; running: ExecutionSnapshot | null; events: TraceEvent[]; code: string; view: '执行轨迹' | '输出'; onLocate: (source: SourceLocation) => void }) {
  const snapshot = running ?? result?.snapshot;
  if (!snapshot) return <div className="empty-result"><Terminal size={25} /><p>尚未运行。修改上方代码，运行后在这里查看真实结果。</p></div>;
  const trace = running ? events : result?.events ?? [];
  const stale = snapshot.code !== code;
  const logs = running ? trace.filter(e=>e.kind==='log').map(e=>String(e.output)) : result?.logs ?? [];
  const text = running ? trace.filter(e=>e.kind==='text-delta').map(e=>String(e.output)).join('') : result?.outputText;
  return <>
    <div className="result-title">{running ? <LoaderCircle size={17} /> : result?.status === 'completed' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}{running ? '运行中' : result && labels[result.status]}</div>
    <p className="result-meta">{snapshot.mode === 'real' ? `真实调用${snapshot.model ? ` · ${snapshot.model.provider} / ${snapshot.model.model}` : ''}` : '模拟响应／数据'} · {snapshot.id.slice(0,8)} · {running ? `${trace.length} 条事件` : `${Math.round(result?.elapsedMs ?? 0)} ms`}</p>
    {stale && <p className="stale-result">{running ? '当前运行使用修改前的代码' : '来自上次运行，代码已修改'}；旧位置不再高亮。</p>}
    {view === '执行轨迹' ? <div className="trace-list">{trace.length ? trace.map(event=><details key={event.id} className="trace-event" onToggle={e=>{ if(e.currentTarget.open && event.source && !stale) onLocate(event.source); }}>
      <summary><span className="trace-number">{event.sequence}</span><span>{event.label}</span><span className="trace-duration">{event.durationMs ?? event.elapsedMs} ms</span></summary>
      <p className="result-meta">{event.kind}{event.callId && ` · ${event.callId}`}</p>
      {event.input !== undefined && <><h3>输入／参数</h3><pre>{JSON.stringify(event.input,null,2)}</pre></>}
      {event.output !== undefined && <><h3>输出</h3><pre>{typeof event.output==='string'?event.output:JSON.stringify(event.output,null,2)}</pre></>}
      {event.error && <p className="error-message">{event.error}</p>}
      <p className="source-note">{stale ? '草稿已修改，不能在新稿上定位旧运行。' : event.source ? `本次快照第 ${event.source.line} 行，第 ${event.source.column} 列` : '此步骤没有可靠源码位置。'}</p>
    </details>) : <p>正在准备执行环境，步骤发生后会立即显示。</p>}</div> : <>
      {text && <><h3>流式输出{running ? '（接收中）' : ''}</h3><pre className="stream-output">{text}</pre></>}
      <pre className="result-output">{logs.join('\n') || '（没有控制台输出）'}</pre>
      {!running && result?.value !== undefined && <><h3>返回结果</h3><pre>{JSON.stringify(result.value,null,2)}</pre></>}
    </>}
    {!running && result?.error && <p className="error-message">{result.error}</p>}
  </>;
}
