import type { SandboxRequest, SandboxResult } from './types';

export function startExecution(request: SandboxRequest): { result: Promise<SandboxResult>; stop: () => void } {
  const started = performance.now();
  const worker = new Worker('/runtime/exercise-worker.js', { type: 'module' });
  let finish: (result: SandboxResult) => void;
  let settled = false;
  const result = new Promise<SandboxResult>(resolve => { finish = resolve; });
  const end = (value: SandboxResult) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    worker.terminate();
    finish(value);
  };
  const stopped = (status: 'stopped' | 'limited', error: string): SandboxResult => ({ status, error, logs: [], elapsedMs: performance.now() - started });
  // The outer deadline also covers compiler/WASM initialization, independently of guest code.
  const timer = setTimeout(() => end(stopped('limited', '执行超过总时间预算，已终止')), Math.min(request.budget?.timeMs ?? 1500, 5000) + 5000);
  worker.onmessage = (event: MessageEvent<SandboxResult>) => end(event.data);
  worker.onerror = () => end({ status: 'failed', error: '执行器资源加载失败，请重试', logs: [], elapsedMs: performance.now() - started });
  worker.postMessage(request);
  return { result, stop: () => end(stopped('stopped', '已主动停止')) };
}
