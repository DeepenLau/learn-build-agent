import type { RunOutcome, RunRequest } from './runner';

export type RunReply =
  | { kind: 'outcome'; outcome: RunOutcome }
  | { kind: 'compile-error'; message: string; line?: number }
  | { kind: 'failure'; message: string }
  | { kind: 'stopped' };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (reply: RunReply) => void>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker('/runtime/lesson-worker.js', { type: 'module' });
  worker.onmessage = (event) => {
    const data = event.data;
    const resolve = pending.get(data.id);
    if (!resolve) return;
    pending.delete(data.id);
    if (data.outcome) resolve({ kind: 'outcome', outcome: data.outcome });
    else if (data.compileError) resolve({ kind: 'compile-error', ...data.compileError });
    else if (data.failure) resolve({ kind: 'failure', message: data.failure });
    else resolve({ kind: 'failure', message: '执行器没有返回结果' });
  };
  worker.onerror = () => resetWorker({ kind: 'failure', message: '执行器加载失败，请刷新页面重试' });
  return worker;
}

function resetWorker(reply: RunReply) {
  worker?.terminate();
  worker = null;
  for (const resolve of pending.values()) resolve(reply);
  pending.clear();
}

/** 提前创建执行器并加载 QuickJS。 */
export function warmUpRunner() {
  const id = nextId++;
  pending.set(id, () => {});
  getWorker().postMessage({ id, type: 'warm' });
}

/** 在 Worker 里编译并运行课时代码。stop() 会直接结束 Worker。 */
export function startRun(request: Omit<RunRequest, 'js'> & { source: string }): { result: Promise<RunReply>; stop: () => void } {
  const id = nextId++;
  const result = new Promise<RunReply>((resolve) => {
    // 沙箱自己有时间上限；这里再留一道保险，防止执行器本身卡住
    const guard = setTimeout(() => resetWorker({ kind: 'failure', message: '执行器没有响应，已重启' }), request.timeMs + 5000);
    pending.set(id, (reply) => { clearTimeout(guard); resolve(reply); });
    getWorker().postMessage({ id, type: 'run', ...request });
  });
  return { result, stop: () => resetWorker({ kind: 'stopped' }) };
}
