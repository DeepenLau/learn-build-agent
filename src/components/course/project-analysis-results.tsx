'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import type { AnalysisArtifact, AnalysisResult, AnalysisSnapshot } from '@/lib/analysis/types';
import type { SandboxResult, SourceLocation, TraceEvent } from '@/lib/execution/types';
import { ProjectSourceSnapshot } from './project-source-snapshot';

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
function snapshot(value: unknown): AnalysisSnapshot | undefined {
  const data = object(value);
  if (typeof data.id !== 'string' || data.file !== 'analysis.ts' || typeof data.code !== 'string' || data.code.length > 4096 || typeof data.dataDigest !== 'string' || !/^[a-f0-9]{64}$/.test(data.dataDigest) || typeof data.sourceDigest !== 'string' || !/^[a-f0-9]{64}$/.test(data.sourceDigest)) return;
  return data as unknown as AnalysisSnapshot;
}
function artifact(value: unknown, id: string): AnalysisArtifact | undefined {
  const data = object(value);
  if (data.id !== id || data.mediaType !== 'application/json' || typeof data.name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\.json$/.test(data.name) || typeof data.content !== 'string' || data.content.length > 32000 || typeof data.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(data.sha256)) return;
  try { JSON.parse(data.content); } catch { return; }
  return data as unknown as AnalysisArtifact;
}
function location(value: unknown, code: string): SourceLocation | undefined {
  const data = object(value), lines = code.split('\n');
  if (data.file !== 'analysis.ts' || !Number.isSafeInteger(data.line) || Number(data.line) < 1 || Number(data.line) > lines.length || !Number.isSafeInteger(data.column) || Number(data.column) < 1 || Number(data.column) > lines[Number(data.line) - 1].length + 1) return;
  return data as unknown as SourceLocation;
}
export function ProjectAnalysisResults({ events, running, result }: { events: TraceEvent[]; running: boolean; result: SandboxResult | null }) {
  const [selected, setSelected] = useState<{ snapshot: AnalysisSnapshot; source: SourceLocation } | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => { const active = urls.current; return () => { for (const url of active) URL.revokeObjectURL(url); active.clear(); }; }, []);
  const starts = events.filter(event => event.kind === 'analysis-start').flatMap(event => { const source = snapshot(event.output); return source ? [{ event, source }] : []; });
  if (!starts.length) return null;
  const visible = selected && starts.some(item => item.source.id === selected.snapshot.id) ? selected : null;
  function download(file: AnalysisArtifact) {
    const url = URL.createObjectURL(new Blob([file.content], { type: file.mediaType })); urls.current.add(url);
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; anchor.click();
    setTimeout(() => { URL.revokeObjectURL(url); urls.current.delete(url); }, 1000);
  }
  return <section aria-label="受限分析与产物" className="analysis-panel space-y-4">
    <h3>受限分析与产物</h3>
    <p>片段实际运行在独立 QuickJS runtime 中，只能读取本次允许的数据。产物来自执行返回值；业务字段是否通过核对，查看工具回执。</p>
    {visible ? <div className="analysis-source max-h-96 overflow-auto"><ProjectSourceSnapshot code={visible.snapshot.code} source={visible.source} onReturn={() => setSelected(null)} returnLabel="返回分析结果" description="这是本次分析的只读片段快照，不是当前工程文件；定位不会改动代码。" /></div> : starts.map(({ event, source }) => {
      const raw = object(events.find(item => item.kind === 'analysis-result' && item.operationId === source.id)?.output);
      const completedSnapshot = snapshot(raw.snapshot);
      const complete = completedSnapshot?.id === source.id && completedSnapshot.sourceDigest === source.sourceDigest && ['completed','failed','limited','stopped'].includes(String(raw.status)) ? raw as unknown as AnalysisResult : undefined;
      const file = artifact(complete?.artifact, source.id), failure = object(complete?.failure);
      const position = location(failure.source, source.code);
      const status = complete?.status ?? (running ? 'running' : result?.status === 'stopped' ? 'stopped' : result?.status === 'limited' ? 'limited' : result?.status === 'failed' ? 'failed' : 'incomplete');
      const binding = object(source.repairOf);
      const original = starts.find(item => item.source.id === binding.id && item.source.sourceDigest === binding.baseDigest && item.source.dataDigest === source.dataDigest)?.source;
      const before = original?.code.split('\n') ?? [], after = source.code.split('\n');
      const differences = original ? Array.from({length: Math.max(before.length, after.length)}, (_, index) => before[index] === after[index] ? '' : `第 ${index + 1} 行\n- ${before[index] ?? ''}\n+ ${after[index] ?? ''}`).filter(Boolean).join('\n') : '';
      return <article aria-label={original ? '修复后分析' : `分析片段 ${source.sourceDigest.slice(0,12)}`} key={source.id} className="rounded border p-3 space-y-2">
        <p>片段 {source.sourceDigest.slice(0, 12)} · 工具调用 {event.callId} · {{ completed: '执行完成', failed: '执行失败', limited: '已达到上限', stopped: '已停止', running: '分析中', incomplete: '未完成' }[status]}</p>
        {Array.isArray(source.regressions) && <p>本次分析顺序运行当前数据与 {source.regressions.length} 个既定回归样例，共用一次时间、内存和输出额度。</p>}
        {original && <details><summary>本次修复差异 · analysis.ts</summary><p>本次修复只改变分析片段，工程文件未被修改。数据与回归样例摘要保持一致。</p><p className="break-all">原片段 {original.sourceDigest} → 本次片段 {source.sourceDigest}</p><pre>{differences || '代码没有变化'}</pre></details>}
        {typeof failure.message === 'string' && <p className="error-message">{{ compile: '编译错误', runtime: '运行异常', resource: '资源限制', cancel: '取消' }[String(failure.kind) as 'compile' | 'runtime' | 'resource' | 'cancel'] ?? '分析失败'}：{failure.message}</p>}
        {!complete && !running && <p>本次分析未报告完成，没有可发布的迟到产物。</p>}
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setSelected({ snapshot: source, source: position ?? { file: source.file, line: 1, column: 1 } })}>{position ? `定位分析片段 ${position.file}:${position.line}:${position.column}` : '查看本次分析片段'}</Button>{file && <Button variant="outline" onClick={() => download(file)}>下载 {file.name}</Button>}</div>
        {events.filter(item => item.kind === 'analysis-log' && item.operationId === source.id).map(item => <pre key={item.id}>日志：{String(object(item.output).text ?? '')}</pre>)}
        {file && <details open><summary>实际 JSON 产物 · {file.name}</summary><p className="break-all">SHA-256：{file.sha256}</p><pre>{file.content}</pre></details>}
      </article>;
    })}
  </section>;
}
