import type { EvaluationExecute } from '../../../components/course/project-evaluation-panel';

export const executeStandaloneEvaluation: EvaluationExecute = async (options, replay) => {
  const runId = crypto.randomUUID();
  let latest, finished = false;
  const stop = () => {
    void fetch('/api/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId }) }).catch(() => {});
  };
  options.signal?.addEventListener('abort', stop, { once: true });
  try {
    if (options.signal?.aborted) throw new Error('评测尚未开始');
    const response = await fetch('/api/evaluate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId, replay }) });
    if (options.signal?.aborted) stop();
    if (!response.ok || !response.body) throw new Error('评测服务拒绝请求，请检查源码与服务');
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let newline;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        if (newline > 8000000) throw new Error('评测报告超过传输上限');
        const message = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        if (message.type === 'error') throw new Error(message.error);
        if (message.type === 'progress' || message.type === 'result') {
          latest = message.report;
          options.onProgress?.(latest);
          if (message.type === 'result') finished = true;
        }
      }
      if (buffer.length > 8000000) throw new Error('评测报告超过传输上限');
    }
    if (!finished || !latest) throw new Error('评测连接提前结束；已收到的记录仍可查看');
    return latest;
  } finally {
    options.signal?.removeEventListener('abort', stop);
    if (!finished) stop();
  }
};
