import type { FileChanges, LogLine, RunOutcome, RunRequest } from './runner';
import type { TraceStep } from './types';

export interface RunnerMessages {
  noResult: string;
  loadFailed: string;
  noResponseRestarted: string;
}

const DEFAULT_RUNNER_MESSAGES: RunnerMessages = {
  noResult: '执行器没有返回结果',
  loadFailed: '执行器加载失败，请刷新页面重试',
  noResponseRestarted: '执行器没有响应，已重启',
};

let runnerMessages: RunnerMessages = DEFAULT_RUNNER_MESSAGES;

export function setRunnerMessages(m: RunnerMessages) {
  runnerMessages = m;
}

export type RunReply =
  | { kind: 'outcome'; outcome: RunOutcome }
  | { kind: 'compile-error'; message: string; line?: number }
  | { kind: 'failure'; message: string }
  | { kind: 'stopped' };

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (reply: RunReply) => void>();
const logListeners = new Map<number, (line: LogLine) => void>();
const traceListeners = new Map<number, (trace: TraceStep[]) => void>();
const fileListeners = new Map<number, (files: FileChanges) => void>();
const confirmListeners = new Map<number, (question: string) => Promise<boolean>>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker('/runtime/lesson-worker.js', { type: 'module' });
  worker.onmessage = (event) => {
    const data = event.data;
    // 运行中途的输出，不结束这次运行
    if (data.log) { logListeners.get(data.id)?.(data.log); return; }
    if (data.trace) { traceListeners.get(data.id)?.(data.trace); return; }
    if (data.files) { fileListeners.get(data.id)?.(data.files); return; }
    // 沙箱里的 confirm()：问页面，答案送回执行器
    if (data.confirm) {
      const { qid, question } = data.confirm as { qid: number; question: string };
      const ask = confirmListeners.get(data.id);
      void (ask ? ask(question) : Promise.resolve(false)).then((ok) => worker?.postMessage({ id: data.id, type: 'confirm', qid, ok }));
      return;
    }
    logListeners.delete(data.id);
    traceListeners.delete(data.id);
    fileListeners.delete(data.id);
    confirmListeners.delete(data.id);
    const resolve = pending.get(data.id);
    if (!resolve) return;
    pending.delete(data.id);
    if (data.outcome) resolve({ kind: 'outcome', outcome: data.outcome });
    else if (data.compileError) resolve({ kind: 'compile-error', ...data.compileError });
    else if (data.failure) resolve({ kind: 'failure', message: data.failure });
    else resolve({ kind: 'failure', message: runnerMessages.noResult });
  };
  worker.onerror = () => resetWorker({ kind: 'failure', message: runnerMessages.loadFailed });
  return worker;
}

function resetWorker(reply: RunReply) {
  worker?.terminate();
  worker = null;
  for (const resolve of pending.values()) resolve(reply);
  pending.clear();
  logListeners.clear();
  traceListeners.clear();
  fileListeners.clear();
  confirmListeners.clear();
}

export interface RunHooks {
  onLog?: (line: LogLine) => void;
  onTrace?: (trace: TraceStep[]) => void;
  onFiles?: (files: FileChanges) => void;
  onConfirm?: (question: string) => Promise<boolean>;
}

/** 提前创建执行器并加载 QuickJS。 */
export function warmUpRunner() {
  const id = nextId++;
  pending.set(id, () => {});
  getWorker().postMessage({ id, type: 'warm' });
}

/**
 * 在 Worker 里编译并运行课时代码。stop() 会直接结束 Worker。onLog 在「运行」中途每输出一条就调用一次，onTrace 在轨迹有变化时交来整份轨迹，
 * onFiles 在项目文件改动有变化时交来整份改动（相对这一课开始时的项目）。
 * onConfirm：request.askUser 时，沙箱里每次 confirm() 都交给它，由页面问学员。
 */
export function startRun(request: Omit<RunRequest, 'js'> & { source: string }, hooks: RunHooks = {}): { result: Promise<RunReply>; stop: () => void } {
  const { onLog, onTrace, onFiles, onConfirm } = hooks;
  const id = nextId++;
  if (onLog) logListeners.set(id, onLog);
  if (onTrace) traceListeners.set(id, onTrace);
  if (onFiles) fileListeners.set(id, onFiles);
  const result = new Promise<RunReply>((resolve) => {
    // 沙箱自己有时间上限；这里再留一道保险，防止执行器本身卡住。等学员点确认框的时候不计时，点完重新计
    let guard: ReturnType<typeof setTimeout> | undefined;
    const arm = () => { clearTimeout(guard); guard = setTimeout(() => resetWorker({ kind: 'failure', message: runnerMessages.noResponseRestarted }), request.timeMs + 5000); };
    arm();
    if (onConfirm) confirmListeners.set(id, (question) => { clearTimeout(guard); return onConfirm(question).finally(arm); });
    pending.set(id, (reply) => { clearTimeout(guard); resolve(reply); });
    getWorker().postMessage({ id, type: 'run', ...request });
  });
  return { result, stop: () => resetWorker({ kind: 'stopped' }) };
}
