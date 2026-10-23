import type { ExecutionOptions, ProjectScenario, SandboxResult, TraceEvent } from '../../execution/types';

export function startStandaloneExecution(input: unknown, scenario: ProjectScenario, options: Pick<ExecutionOptions, 'onEvent'> & { mode?: 'simulated' | 'real'; conversationId?: string } = {}) {
  const runId = crypto.randomUUID(), started = performance.now();
  const controller = new AbortController();
  const events: TraceEvent[] = [], logs: string[] = [];
  let projectSnapshot: SandboxResult['projectSnapshot'];
  let outputText = '', settled = false, cancelled = false;
  let resolveResult!: (result: SandboxResult) => void;
  const result = new Promise<SandboxResult>(resolve => { resolveResult = resolve; });
  const finish = (value: Omit<SandboxResult, 'logs' | 'events' | 'outputText' | 'elapsedMs'>) => {
    if (settled) return;
    settled = true; controller.abort();
    resolveResult({ ...value, projectSnapshot: value.projectSnapshot ?? projectSnapshot, events: [...events], logs: [...logs], outputText, elapsedMs: performance.now() - started });
  };
  const stop = () => {
    if (settled || cancelled) return;
    cancelled = true;
    void fetch('/api/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId }), signal: AbortSignal.timeout(1500) }).catch(() => {}).finally(() => finish({ status: 'stopped', error: '已主动停止；已收到的片段已保留' }));
  };
  void (async () => {
    try {
      const response = await fetch('/api/run', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/x-ndjson' }, body: JSON.stringify({ runId, input, scenario, mode: options.mode ?? 'simulated', conversationId: options.conversationId }), signal: controller.signal });
      if (!response.ok || !response.body) throw new Error('运行服务拒绝了请求');
      const reader = response.body.getReader(), decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          if (newline > 200_000) throw new Error('运行消息超过上限');
          const message = JSON.parse(buffer.slice(0, newline)); buffer = buffer.slice(newline + 1);
          if (settled || message.runId !== runId) continue;
          if (message.type === 'snapshot') { projectSnapshot = message.snapshot; continue; }
          if (cancelled && message.type !== 'result') continue;
          if (message.type === 'event') {
            const event: TraceEvent = message.event;
            if (event.runId !== runId || event.sequence !== events.length + 1 || events.length >= 512) throw new Error('执行事件序列无效');
            events.push(event);
            if (event.kind === 'log') logs.push(String(event.output));
            if (event.kind === 'text-delta') outputText += String(event.output);
            options.onEvent?.(event);
          } else if (message.type === 'result') finish(cancelled ? { status: 'stopped', error: '已主动停止；已收到的片段已保留' } : message.result);
        }
        if (buffer.length > 200_000) throw new Error('运行消息超过上限');
      }
      if (!settled && !cancelled) throw new Error('运行连接提前结束；已保留收到的片段');
    } catch (error) {
      if (!settled && !cancelled) finish({ status: 'failed', errorKind: 'infrastructure', error: error instanceof Error ? error.message : '运行连接失败' });
    }
  })();
  return { result, stop };
}
