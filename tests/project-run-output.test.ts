import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProjectRunOutput } from '../src/components/course/project-console';
import type { SandboxResult, TraceEvent } from '../src/lib/execution/types';

const events: TraceEvent[] = [
  { id: 'request', runId: 'run', sequence: 1, kind: 'model-request', label: '模型请求', elapsedMs: 0, callId: 'call' },
  { id: 'delta', runId: 'run', sequence: 2, kind: 'text-delta', label: '片段', elapsedMs: 10, callId: 'call', output: '回答内容' },
  { id: 'response', runId: 'run', sequence: 3, kind: 'model-response', label: '模型返回', elapsedMs: 20, callId: 'call' },
];

test('a completed answer leads while the complete stream and raw object remain expandable', () => {
  const result: SandboxResult = { status: 'completed', logs: [], elapsedMs: 20, value: { answer: '回答内容' } };
  const html = renderToStaticMarkup(createElement(ProjectRunOutput, { result, events, running: false }));
  assert.match(html, /data-state="completed"/);
  assert.match(html, /耗时 20 ms/);
  assert.ok(html.indexOf('助理回答') < html.indexOf('查看完整流式输出'));
  assert.match(html, /<details><summary>查看完整流式输出<\/summary><pre class="stream-output" data-stream-state="complete">回答内容<\/pre><\/details>/);
  assert.match(html, /<details><summary>返回对象/);
});

test('failed and stopped streams keep partial output visible and preserve their status', () => {
  for (const status of ['failed', 'stopped', 'limited'] as const) {
    const result: SandboxResult = { status, logs: [], elapsedMs: 10, error: '请求未完成' };
    const html = renderToStaticMarkup(createElement(ProjectRunOutput, { result, events: events.slice(0, 2), running: false }));
    assert.match(html, new RegExp(`data-state="${status}"`));
    assert.match(html, /data-stream-state="partial">回答内容/);
    assert.match(html, /请求未完成/);
    assert.doesNotMatch(html, /查看完整流式输出|运行完成/);
  }
});

test('non-answer values and untrusted answer text remain readable without executing markup', () => {
  for (const value of [0, { answer: '<script>alert(1)</script>' }]) {
    const result: SandboxResult = { status: 'completed', logs: [], elapsedMs: 1, value };
    const html = renderToStaticMarkup(createElement(ProjectRunOutput, { result, events: [], running: false }));
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, value === 0 ? /<pre>0<\/pre>/ : /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  }
});
