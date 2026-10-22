import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectRunOutput } from '../src/components/course/project-console';
import type { SandboxResult, TraceEvent } from '../src/lib/execution/types';

test('unfinished analysis keeps parent failure, cancellation and resource states distinct', () => {
  const events: TraceEvent[] = [{ id: 'run-1', runId: 'run', sequence: 1, kind: 'analysis-start', label: 'analysis', elapsedMs: 0, callId: 'call', operationId: 'analysis-1', output: { id: 'analysis-1', file: 'analysis.ts', code: 'export function analyze() {}', sourceDigest: 'a'.repeat(64), dataDigest: 'b'.repeat(64), dataset: 'test', filters: { month: '2026-10' }, rowCount: 0 } }];
  for (const [status, label] of [['failed','执行失败'],['limited','已达到上限'],['stopped','已停止'],['completed','未完成']] as const) {
    const result: SandboxResult = { status, logs: [], elapsedMs: 1, events };
    const html = renderToStaticMarkup(createElement(ProjectRunOutput, { result, events, running: false }));
    assert.match(html, new RegExp('工具调用 call · '+label));
    assert.doesNotMatch(html, /下载 sales-analysis/);
  }
});
