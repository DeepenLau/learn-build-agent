import { getQuickJS, newQuickJSWASMModule, newVariant, RELEASE_SYNC, type QuickJSHandle, type QuickJSWASMModule } from 'quickjs-emscripten';
import { zodSource } from './generated/zod-source';
import { GUEST_RUNTIME } from './guest-runtime';
import { PROVIDED_NAMES, type ProvidedName, type TraceStep } from './types';

export interface RunError { message: string; line?: number; mock?: boolean; limit?: boolean; runtime?: boolean }
export interface LogLine { k: 'log' | 'warn' | 'error'; t: string }
export interface CheckResult { label: string; ok: boolean; skipped?: boolean; error?: RunError | null; trace: TraceStep[]; calls: number }

export interface RunRequest {
  mode: 'run' | 'submit';
  /** 已经转译好的 JavaScript。 */
  js: string;
  exports: string[];
  provides: ProvidedName[];
  checks?: { label: string; src: string }[];
  timeMs: number;
}
export type RunOutcome =
  | { mode: 'run'; timeout: boolean; error: RunError | null; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number }
  | { mode: 'submit'; timeout: boolean; results: CheckResult[]; ms: number };

const MEMORY_LIMIT = 32 * 1024 * 1024;
const inBrowserWorker = typeof window === 'undefined' && typeof self !== 'undefined';
let engine: Promise<QuickJSWASMModule> | undefined;
const loadEngine = () => (engine ??= inBrowserWorker ? newQuickJSWASMModule(newVariant(RELEASE_SYNC, { wasmLocation: '/runtime/quickjs.wasm' })) : getQuickJS());

/** 学员代码包在工厂函数里，内层再套一层作用域，学员可以声明和已提供函数同名的变量。前缀和第一行同行，报错行号不变。 */
function factorySource(js: string, exportsList: string[]) {
  const names = exportsList.filter((name) => /^[A-Za-z_$][\w$]*$/.test(name));
  const ret = names.map((name) => `${name}: typeof ${name} !== "undefined" ? ${name} : undefined`).join(', ');
  const params = PROVIDED_NAMES.join(', ');
  return `globalThis.__factory = (async (${params}) => { return (async () => { ${js}\n;return { ${ret} }; })(); });`;
}

/** 在一个全新的 QuickJS 环境里运行一次课时代码或一组检查。 */
export async function runLesson(request: RunRequest): Promise<RunOutcome> {
  const QuickJS = await loadEngine();
  const started = Date.now();
  const deadline = started + request.timeMs;
  let snapshotting = false, alive = true, wake: (() => void) | undefined;
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT);
  runtime.setMaxStackSize(512 * 1024);
  runtime.setInterruptHandler(() => !snapshotting && Date.now() > deadline);
  const vm = runtime.newContext();
  const timers = new Map<number, { timer: ReturnType<typeof setTimeout>; fn: QuickJSHandle }>();
  let nextTimer = 1;

  const evalJson = (code: string, file: string) => {
    const result = vm.evalCode(code, file);
    if (result.error) { const err = vm.dump(result.error); result.error.dispose(); throw Object.assign(new Error(String(err?.message ?? err)), { guest: err }); }
    const value = vm.dump(result.value); result.value.dispose();
    return value;
  };

  try {
    const setTimer = vm.newFunction('__hostSetTimeout', (fnHandle, msHandle) => {
      const id = nextTimer++;
      const fn = fnHandle.dup();
      const ms = Math.max(0, Math.min(vm.getNumber(msHandle) || 0, 60_000));
      const timer = setTimeout(() => {
        timers.delete(id);
        if (alive) { const r = vm.callFunction(fn, vm.undefined); (r.error ?? r.value).dispose(); }
        fn.dispose();
        wake?.();
      }, ms);
      timers.set(id, { timer, fn });
      return vm.newNumber(id);
    });
    const clearTimer = vm.newFunction('__hostClearTimeout', (idHandle) => {
      const id = vm.getNumber(idHandle), entry = timers.get(id);
      if (entry) { clearTimeout(entry.timer); entry.fn.dispose(); timers.delete(id); }
    });
    vm.setProp(vm.global, '__hostSetTimeout', setTimer); setTimer.dispose();
    vm.setProp(vm.global, '__hostClearTimeout', clearTimer); clearTimer.dispose();
    if (request.provides.includes('z')) {
      evalJson(zodSource, 'zod.js');
    }
    evalJson(GUEST_RUNTIME, 'runtime.js');

    // 学员代码里的语法和声明错误在这里暴露
    const loaded = vm.evalCode(factorySource(request.js, request.exports), 'lesson.js');
    if (loaded.error) {
      const err = vm.dump(loaded.error); loaded.error.dispose();
      const error: RunError = { message: `${err?.name ?? 'Error'}：${err?.message ?? String(err)}`, line: typeof err?.lineNumber === 'number' ? err.lineNumber : undefined };
      return request.mode === 'run'
        ? { mode: 'run', timeout: false, error, logs: [], trace: [], calls: 0, ms: Date.now() - started }
        : { mode: 'submit', timeout: false, results: (request.checks ?? []).map((c, i) => ({ label: c.label, ok: false, skipped: i > 0, error: i === 0 ? { ...error, runtime: true } : null, trace: [], calls: 0 })), ms: Date.now() - started };
    }
    loaded.value.dispose();

    const payload = JSON.stringify({ mode: request.mode, provides: request.provides, checks: request.checks ?? [] });
    const call = vm.evalCode(`__lessonRun(${payload})`, 'host.js');
    if (call.error) { const err = vm.dump(call.error); call.error.dispose(); throw new Error(String(err?.message ?? err)); }
    const promise = call.value;
    try {
      for (;;) {
        if (Date.now() > deadline) break;
        const jobs = runtime.executePendingJobs(64);
        if (jobs.error) { jobs.error.dispose(); if (Date.now() > deadline) break; }
        const state = vm.getPromiseState(promise);
        if (state.type === 'fulfilled') {
          const text = vm.getString(state.value); state.value.dispose();
          const out = JSON.parse(text);
          // QuickJS 打断同步死循环时抛出的 interrupted 会被沙箱里的 try/catch 接住，这里还原成超时
          const interrupted = (e?: RunError | null) => !!e && /interrupted/i.test(e.message);
          if (request.mode === 'run') return { ...out, mode: 'run', timeout: interrupted(out.error), error: interrupted(out.error) ? null : out.error };
          const results: CheckResult[] = out.results.map((r: CheckResult) => interrupted(r.error) ? { ...r, error: { message: `检查超时：${Math.round(request.timeMs / 1000)} 秒内没有结束。`, runtime: true } } : r);
          return { mode: 'submit', timeout: results.some((r) => r.error?.message.startsWith('检查超时')), results, ms: out.ms };
        }
        if (state.type === 'rejected') { const err = vm.dump(state.error); state.error.dispose(); throw new Error(String(err?.message ?? err)); }
        if (!runtime.hasPendingJob()) {
          await new Promise<void>((resolve) => {
            const t = setTimeout(done, Math.max(1, Math.min(deadline - Date.now() + 1, 1000)));
            function done() { clearTimeout(t); if (wake === done) wake = undefined; resolve(); }
            wake = done;
          });
        }
      }
    } finally { promise.dispose(); }

    // 超时：取出到目前为止的输出和轨迹
    snapshotting = true;
    const snap = JSON.parse(evalJson('__lessonSnapshot()', 'host.js'));
    const ms = Date.now() - started;
    if (request.mode === 'run') return { mode: 'run', timeout: true, error: null, logs: snap.logs, trace: snap.trace, calls: snap.calls, ms };
    const done: CheckResult[] = snap.results;
    const results = (request.checks ?? []).map((c, i): CheckResult => {
      if (i < done.length) return done[i];
      if (i === done.length) return { label: c.label, ok: false, error: { message: `检查超时：${Math.round(request.timeMs / 1000)} 秒内没有结束。`, runtime: true }, trace: snap.trace, calls: snap.calls };
      return { label: c.label, ok: false, skipped: true, trace: [], calls: 0 };
    });
    return { mode: 'submit', timeout: true, results, ms };
  } finally {
    alive = false;
    for (const { timer, fn } of timers.values()) { clearTimeout(timer); fn.dispose(); }
    timers.clear();
    vm.dispose();
    runtime.dispose();
  }
}
