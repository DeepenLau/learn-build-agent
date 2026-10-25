'use client';
import {ProjectQueryActivity} from './project-query-activity';

import { ProjectAnalysisResults } from './project-analysis-results';
import type { ReactNode } from 'react';
import { CheckCircle2, Circle, CircleAlert, LoaderCircle, Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SandboxResult, TraceEvent } from '@/lib/execution/types';

export function ProjectRunControls({ input, onInput, onRun, onStop, running, disabled = false }: { input: string; onInput: (value: string) => void; onRun: () => void; onStop: () => void; running: boolean; disabled?: boolean }) {
  return <div className="project-run-controls run-toolbar">
    <label>输入<textarea aria-label="工程输入" rows={2} value={input} onChange={event => onInput(event.target.value)} /></label>
    {running ? <Button onClick={onStop}><Square size={14} />停止运行</Button> : <Button disabled={disabled} onClick={onRun}><Play size={14} />运行工程</Button>}
  </div>;
}

export function ProjectRunOutput({ result, events, running, children }: { result: SandboxResult | null; events: TraceEvent[]; running: boolean; children?: ReactNode }) {
  const answer = result?.value && typeof result.value === 'object' && 'answer' in result.value && typeof result.value.answer === 'string' ? result.value.answer : undefined;
  const value = result?.value && typeof result.value === 'object' ? result.value as Record<string, unknown> : undefined;
  const facts = Array.isArray(value?.facts) ? value.facts : undefined;
  const failures = Array.isArray(value?.errors) ? value.errors : undefined;
  const deltas = events.filter(event => event.kind === 'text-delta');
  const partial = deltas.map(event => String(event.output)).join('');
  const requests = events.filter(event => event.kind === 'model-request');
  const toolResults = events.filter(event => event.kind === 'tool-result' || event.kind === 'error' && event.operationId);
  const mcpTransport = events.filter(event => event.kind === 'mcp-message').map(event => (event.output as {transport?:string})?.transport).find(Boolean);
  const streamComplete = requests.every(request => events.some(event => event.kind === 'model-response' && event.callId === request.callId)) && deltas.length > 0 && deltas.every(delta => events.some(event => event.kind === 'model-response' && event.callId === delta.callId));
  const status = running ? 'running' : result?.status ?? 'idle';
  const StatusIcon = running ? LoaderCircle : status === 'completed' ? CheckCircle2 : status === 'failed' || status === 'limited' ? CircleAlert : status === 'stopped' ? Square : Circle;
  const collapsedStream = answer !== undefined && streamComplete && result?.status === 'completed' && !running;
  const stream = <pre className="stream-output" data-stream-state={streamComplete ? 'complete' : running ? 'receiving' : 'partial'}>{partial}</pre>;
  return <div className="project-run-output">
    <div className="project-run-status" data-state={status}><span><StatusIcon size={15} aria-hidden="true" />{{ running: '运行中', completed: '运行完成', failed: '运行失败', limited: '已达到上限', stopped: '已停止', idle: '尚未运行' }[status]}</span>{result && !running && <span className="project-run-duration">耗时 {result.elapsedMs.toLocaleString()} ms</span>}</div>
    {status === 'idle' && <p className="project-result-empty">运行工程后，在这里查看回答和执行过程。</p>}
    {result?.error && <p className="error-message">{result.error}</p>}
    {mcpTransport && <p className="project-mcp-transport">{mcpTransport === 'stdio' ? '实际 MCP stdio 服务' : mcpTransport === 'http' ? '实际 MCP Streamable HTTP 服务' : '网页 MCP 协议模拟（SDK 内存连接）'} · 模型模式见运行快照</p>}
    {partial && !collapsedStream && <div><h3>流式片段（{streamComplete ? '已完整接收' : running ? '接收中' : '已保留，未完成'}）</h3>{stream}</div>}
    {result && !running && streamComplete && result.status !== 'completed' && <p>模型输出已收全，后续处理未完成。</p>}
    {result?.status === 'completed' && partial && !streamComplete && <p>代码已结束，模型流未完成；这些片段不能作为完整回答。</p>}
    {answer !== undefined && <div className="project-answer"><h3>助理回答</h3><pre>{answer}</pre></div>}
    {partial && collapsedStream && <details><summary>查看完整流式输出</summary>{stream}</details>}
    {events.some(event => event.kind === 'log') && <details open={answer === undefined}><summary>控制台输出</summary><pre>{events.filter(event => event.kind === 'log').map(event => String(event.output)).join('\n')}</pre></details>}
    {facts && <section aria-label="查询依据"><h3>查询依据</h3><pre>{JSON.stringify(facts, null, 2)}</pre></section>}
    {!!failures?.length && <section aria-label="查询失败回执"><h3>查询失败回执</h3><pre>{JSON.stringify(failures, null, 2)}</pre></section>}
    {result?.value !== undefined && (answer === undefined ? <pre>{JSON.stringify(result.value, null, 2)}</pre> : <details><summary>返回对象</summary><pre>{JSON.stringify(result.value, null, 2)}</pre></details>)}
    {toolResults.length > 0 && <details className="project-tool-results" open><summary>已收到的工具结果 · {toolResults.length}</summary><ol>{toolResults.map(event => <li key={event.id}><p>{event.label} · {event.callId} · {event.kind === 'tool-result' ? '工具已返回' : '工具执行失败'}</p><pre>{event.kind === 'tool-result' ? JSON.stringify(event.output, null, 2) : event.error}</pre></li>)}</ol></details>}
    <ProjectQueryActivity events={events} />
    {result?.projectSnapshot && <p>运行快照：{result.projectSnapshot.mode === 'real' ? `真实模式 · ${result.projectSnapshot.model?.provider ?? '未配置'} / ${result.projectSnapshot.model?.model ?? '未配置'}` : '模拟响应'} · {result.projectSnapshot.version} · {result.projectSnapshot.sourceDigest.slice(0, 12)} · 输入：{typeof result.projectSnapshot.input==='string'?result.projectSnapshot.input:JSON.stringify(result.projectSnapshot.input)} · 场景：{result.projectSnapshot.scenario}</p>}
    {mcpTransport && <details className="project-mcp-messages"><summary>MCP 协议消息</summary><p>协议错误只展示可配对的请求标识和错误码；外部异常正文与附加诊断字段不写入记录。</p>{events.filter(event => event.kind === 'mcp-message').map(event => <pre key={event.id}>{JSON.stringify(event.output,null,2)}</pre>)}</details>}
    <ProjectAnalysisResults events={events} running={running} result={result} />
    {children}
  </div>;
}
