import { getQuickJS, newQuickJSWASMModule, newVariant, RELEASE_SYNC, type QuickJSDeferredPromise, type QuickJSHandle, type QuickJSWASMModule } from 'quickjs-emscripten';
import type { CourseRuntimeLocale } from '@/i18n/runtime/types';
import { sharedPrefixSource } from './generated/shared-prefix-source';
import { zodSource } from './generated/zod-source';
import { GUEST_RUNTIME } from './guest-runtime';
import { createModelBridge, REAL_CALL_CAP, type ModelBridge, type RealModelConfig } from './real-model';
import { buildProjectFiles } from './coding/project';
import { CODING_RUNTIME } from './coding/runtime';
import { buildBillingProjectFiles } from './harness/project';
import { HARNESS_RUNTIME } from './harness/runtime';
import { SHARED_CODING_RUNTIME } from './shared-coding-runtime';
import { PROVIDED_NAMES, type CourseId, type ProvidedName, type TraceStep } from './types';

export interface RunError { message: string; line?: number; mock?: boolean; limit?: boolean; runtime?: boolean }
/** 一条输出。w 为 true 表示来自 process.stdout.write，末尾不换行。 */
export interface LogLine { k: 'log' | 'warn' | 'error'; t: string; w?: boolean }
/** 一次「运行」结束时项目文件和起点相比的变化：changed 是新建或改过的文件（绝对路径 → 新内容），removed 是删掉的。 */
export interface FileChanges { changed: Record<string, string>; removed: string[] }
export interface CheckResult { label: string; ok: boolean; skipped?: boolean; error?: RunError | null; trace: TraceStep[]; calls: number }

export interface RunRequest {
  mode: 'run' | 'submit';
  /** 已经转译好的 JavaScript。 */
  js: string;
  exports: string[];
  provides: ProvidedName[];
  /** 课时所属的课程，决定沙箱里加载哪一套模拟模型规则和已提供函数。不填就是《从零写一个 Agent》。 */
  course?: CourseId;
  checks?: { label: string; src: string }[];
  timeMs: number;
  /** 有值时，课时代码里的 client.responses.create 改为真实调用，请求这里填的服务。只用于选修课时的「运行」。 */
  /** cap 是这次运行最多请求几次真实模型，不填就是 REAL_CALL_CAP。 */
  real?: { config: RealModelConfig; cap?: number };
  /** 这一课时项目里还没有的文件（绝对路径），运行和检查前拿掉，见 coding/project-files.ts。 */
  hidden?: string[];
  /** 「运行」时 confirm() 交给页面弹出真的确认框，由学员来点；不填就是模拟用户自动回答。 */
  askUser?: boolean;
  /** 非 zh-CN 语言时的运行时多语言词典与模拟模型规则。 */
  runtime?: CourseRuntimeLocale | null;
  /** Advance guest setTimeout and Date.now deterministically without wall-clock waiting (used by tests). */
  virtualClock?: boolean;
}
export type RunOutcome =
  | { mode: 'run'; timeout: boolean; error: RunError | null; logs: LogLine[]; trace: TraceStep[]; calls: number; ms: number; files?: FileChanges | null }
  | { mode: 'submit'; timeout: boolean; results: CheckResult[]; ms: number };

const MEMORY_LIMIT = 32 * 1024 * 1024;
const TRACE_EVERY_MS = 150;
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
/** onLog：「运行」时每输出一条就回调一次，界面可以边跑边显示。onTrace / onFiles：「运行」时轨迹或项目文件改动有变化就回调，最多每 TRACE_EVERY_MS 一次。 */
/** onConfirm：askUser 时，沙箱里的 confirm(question) 交给它，等学员点完再接着跑；等待的时间不算进运行时限。 */
export async function runLesson(request: RunRequest, hooks: { onLog?: (line: LogLine) => void; onTrace?: (trace: TraceStep[]) => void; onFiles?: (files: FileChanges) => void; onConfirm?: (question: string) => Promise<boolean> } = {}): Promise<RunOutcome> {
  const QuickJS = await loadEngine();
  const started = Date.now();
  let deadline = started + request.timeMs;
  const useVirtualClock =
    !!request.virtualClock &&
    !request.real &&
    !hooks.onLog &&
    !hooks.onTrace &&
    !hooks.onFiles;
  let virtualNow = started;
  const virtualDeadline = started + request.timeMs;
  // 正在等学员回答确认框的个数：等的时候不算超时，答完把等的时间补回时限
  let asking = 0;
  let snapshotting = false, alive = true, wake: (() => void) | undefined;
  const runtime = QuickJS.newRuntime();
  runtime.setMemoryLimit(MEMORY_LIMIT);
  runtime.setMaxStackSize(512 * 1024);
  runtime.setInterruptHandler(() => !snapshotting && Date.now() > deadline);
  const vm = runtime.newContext();
  const timers = new Map<number, { timer: ReturnType<typeof setTimeout>; fn: QuickJSHandle }>();
  const virtualTimers = new Map<number, { id: number; at: number; seq: number; fn: QuickJSHandle }>();
  let nextTimer = 1;
  let nextVirtualSeq = 1;
  let bridge: ModelBridge | undefined;
  const waiting = new Set<QuickJSDeferredPromise>();

  /** 真实调用的桥：沙箱里调用 __hostModelStart 等函数，网络请求在宿主这边完成，结果以 JSON 字符串交回。 */
  const exposeModelBridge = (b: ModelBridge) => {
    // 返回给沙箱的 promise 句柄由 quickjs-emscripten 在调用结束后释放；resolve 会释放内部的 resolve/reject 句柄。
    // 运行结束时还没等到结果的，在 finally 里统一释放
    const settle = (work: Promise<string>) => {
      const deferred = vm.newPromise();
      waiting.add(deferred);
      work.then((text) => {
        waiting.delete(deferred);
        if (!alive) return;
        const handle = vm.newString(text);
        deferred.resolve(handle);
        handle.dispose();
        wake?.();
      });
      return deferred.handle;
    };
    const fns = {
      __hostModelStart: vm.newFunction('__hostModelStart', (payload) => vm.newNumber(b.start(vm.getString(payload)))),
      __hostModelResult: vm.newFunction('__hostModelResult', (id) => settle(b.result(vm.getNumber(id)))),
      __hostModelNext: vm.newFunction('__hostModelNext', (id) => settle(b.next(vm.getNumber(id)))),
      __hostModelAbort: vm.newFunction('__hostModelAbort', (id) => { b.abort(vm.getNumber(id)); }),
    };
    for (const [name, fn] of Object.entries(fns)) { vm.setProp(vm.global, name, fn); fn.dispose(); }
  };

  const evalJson = (code: string, file: string) => {
    const result = vm.evalCode(code, file);
    if (result.error) { const err = vm.dump(result.error); result.error.dispose(); throw Object.assign(new Error(String(err?.message ?? err)), { guest: err }); }
    const value = vm.dump(result.value); result.value.dispose();
    return value;
  };

  try {
    if (useVirtualClock) {
      const hostNow = vm.newFunction('__hostNow', () => vm.newNumber(virtualNow));
      vm.setProp(vm.global, '__hostNow', hostNow);
      hostNow.dispose();
      evalJson('(function(){ var now = globalThis.__hostNow; delete globalThis.__hostNow; Date.now = function () { return now(); }; })();', 'virtual-clock.js');
    }
    const setTimer = vm.newFunction('__hostSetTimeout', (fnHandle, msHandle) => {
      const id = nextTimer++;
      const fn = fnHandle.dup();
      const ms = Math.max(0, Math.min(vm.getNumber(msHandle) || 0, 60_000));
      if (useVirtualClock) {
        virtualTimers.set(id, { id, at: virtualNow + ms, seq: nextVirtualSeq++, fn });
        return vm.newNumber(id);
      }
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
      const id = vm.getNumber(idHandle);
      if (useVirtualClock) {
        const ventry = virtualTimers.get(id);
        if (ventry) { ventry.fn.dispose(); virtualTimers.delete(id); }
        return;
      }
      const entry = timers.get(id);
      if (entry) { clearTimeout(entry.timer); entry.fn.dispose(); timers.delete(id); }
    });
    vm.setProp(vm.global, '__hostSetTimeout', setTimer); setTimer.dispose();
    vm.setProp(vm.global, '__hostClearTimeout', clearTimer); clearTimer.dispose();
    const onLog = hooks.onLog;
    if (onLog && request.mode === 'run') {
      const hostLog = vm.newFunction('__hostLog', (line) => { onLog(JSON.parse(vm.getString(line))); });
      vm.setProp(vm.global, '__hostLog', hostLog); hostLog.dispose();
    }
    const onConfirm = hooks.onConfirm;
    if (onConfirm && request.askUser && request.mode === 'run') {
      const hostConfirm = vm.newFunction('__hostConfirm', (question) => {
        const deferred = vm.newPromise();
        waiting.add(deferred);
        const askedAt = Date.now();
        asking++;
        onConfirm(vm.getString(question)).catch(() => false).then((ok) => {
          asking--;
          deadline += Date.now() - askedAt;
          waiting.delete(deferred);
          if (!alive) return;
          const handle = vm.newString(ok ? 'true' : 'false');
          deferred.resolve(handle);
          handle.dispose();
          wake?.();
        });
        return deferred.handle;
      });
      vm.setProp(vm.global, '__hostConfirm', hostConfirm); hostConfirm.dispose();
    }
    if (request.real) {
      bridge = createModelBridge(request.real.config);
      exposeModelBridge(bridge);
    }
    if (request.provides.includes('z') || request.provides.includes('createReviewGate')) {
      evalJson(zodSource, 'zod.js');
    }
    if (request.runtime) {
      evalJson(`globalThis.__RUNTIME_LOCALE = ${JSON.stringify(request.runtime)};`, 'locale.js');
    }
    evalJson(GUEST_RUNTIME, 'runtime.js');
    if (request.course === 'coding-agent') {
      evalJson(SHARED_CODING_RUNTIME, 'shared-coding-runtime.js');
      evalJson(CODING_RUNTIME, 'coding-runtime.js');
    } else if (request.course === 'agent-harness') {
      evalJson(sharedPrefixSource, 'shared-prefix.js');
      evalJson(SHARED_CODING_RUNTIME, 'shared-coding-runtime.js');
      evalJson(HARNESS_RUNTIME, 'harness-runtime.js');
    }

    const errColon = request.runtime?.build?.text?.errColon ?? '：';
    const checkTimeoutMsg = (
      request.runtime?.build?.text?.checkTimeout ?? '检查超时：{sec} 秒内没有结束。'
    ).replace('{sec}', String(Math.round(request.timeMs / 1000)));

    // 学员代码里的语法和声明错误在这里暴露
    const loaded = vm.evalCode(factorySource(request.js, request.exports), 'lesson.js');
    if (loaded.error) {
      const err = vm.dump(loaded.error); loaded.error.dispose();
      const error: RunError = { message: `${err?.name ?? 'Error'}${errColon}${err?.message ?? String(err)}`, line: typeof err?.lineNumber === 'number' ? err.lineNumber : undefined };
      return request.mode === 'run'
        ? { mode: 'run', timeout: false, error, logs: [], trace: [], calls: 0, ms: Date.now() - started }
        : { mode: 'submit', timeout: false, results: (request.checks ?? []).map((c, i) => ({ label: c.label, ok: false, skipped: i > 0, error: i === 0 ? { ...error, runtime: true } : null, trace: [], calls: 0 })), ms: Date.now() - started };
    }
    loaded.value.dispose();

    const localizedProject =
      request.course === 'coding-agent' && request.runtime?.coding?.project
        ? buildProjectFiles(request.runtime.coding.project)
        : request.course === 'agent-harness' && request.runtime?.harness?.project
          ? { buildLines: undefined, ...buildBillingProjectFiles(request.runtime.harness.project) }
          : null;
    const payload = JSON.stringify({
      mode: request.mode,
      provides: request.provides,
      providedNames: PROVIDED_NAMES,
      checks: request.checks ?? [],
      hidden: request.hidden ?? [],
      real: request.real ? { cap: request.real.cap ?? REAL_CALL_CAP, model: (request.real.config.model ?? '').trim() } : null,
      buildLines: localizedProject?.buildLines,
      projectFiles: localizedProject?.projectFiles,
    });
    const call = vm.evalCode(`__lessonRun(${payload})`, 'host.js');
    if (call.error) { const err = vm.dump(call.error); call.error.dispose(); throw new Error(String(err?.message ?? err)); }
    const promise = call.value;
    // 轨迹里的步骤会被后来的结果补全（比如工具结果、模型回复），所以每次交出整份快照，内容没变就不交。项目文件改动同样整份交出
    const onTrace = request.mode === 'run' ? hooks.onTrace : undefined;
    const onFiles = request.mode === 'run' ? hooks.onFiles : undefined;
    const live = !!(onTrace || onFiles);
    let liveAt = 0, lastTrace = '', lastFiles = '';
    const flushLive = () => {
      if (!live || Date.now() - liveAt < TRACE_EVERY_MS) return;
      liveAt = Date.now();
      snapshotting = true;
      try {
        if (onTrace) {
          const text = evalJson('__lessonTrace()', 'host.js') as string;
          if (text !== lastTrace) { lastTrace = text; onTrace(JSON.parse(text)); }
        }
        if (onFiles) {
          const text = evalJson('__lessonFiles()', 'host.js') as string;
          if (text !== lastFiles) { lastFiles = text; const files = JSON.parse(text) as FileChanges | null; if (files) onFiles(files); }
        }
      } catch { /* 取不到就等下一次 */ } finally { snapshotting = false; }
    };
    try {
      for (;;) {
        if (!asking && Date.now() > deadline) break;
        const jobs = runtime.executePendingJobs(64);
        if (jobs.error) { jobs.error.dispose(); if (!asking && Date.now() > deadline) break; }
        flushLive();
        const state = vm.getPromiseState(promise);
        if (state.type === 'fulfilled') {
          const text = vm.getString(state.value); state.value.dispose();
          const out = JSON.parse(text);
          // QuickJS 打断同步死循环时抛出的 interrupted 会被沙箱里的 try/catch 接住，这里还原成超时
          const interrupted = (e?: RunError | null) => !!e && /interrupted/i.test(e.message);
          if (request.mode === 'run') return { ...out, mode: 'run', timeout: interrupted(out.error), error: interrupted(out.error) ? null : out.error };
          const results: CheckResult[] = out.results.map((r: CheckResult) => interrupted(r.error) ? { ...r, error: { message: checkTimeoutMsg, runtime: true } } : r);
          return { mode: 'submit', timeout: results.some((r) => r.error?.message === checkTimeoutMsg), results, ms: out.ms };
        }
        if (state.type === 'rejected') { const err = vm.dump(state.error); state.error.dispose(); throw new Error(String(err?.message ?? err)); }
        if (!runtime.hasPendingJob()) {
          if (useVirtualClock && waiting.size === 0) {
            let earliest: { id: number; at: number; seq: number; fn: QuickJSHandle } | undefined;
            for (const entry of virtualTimers.values()) {
              if (!earliest || entry.at < earliest.at || (entry.at === earliest.at && entry.seq < earliest.seq)) {
                earliest = entry;
              }
            }
            if (!earliest || earliest.at > virtualDeadline) {
              virtualNow = virtualDeadline;
              break;
            }
            virtualNow = earliest.at;
            virtualTimers.delete(earliest.id);
            if (alive) {
              const r = vm.callFunction(earliest.fn, vm.undefined);
              (r.error ?? r.value).dispose();
            }
            earliest.fn.dispose();
            continue;
          }
          await new Promise<void>((resolve) => {
            const t = setTimeout(done, asking ? 1000 : Math.max(1, Math.min(deadline - Date.now() + 1, live ? TRACE_EVERY_MS : 1000)));
            function done() { clearTimeout(t); if (wake === done) wake = undefined; resolve(); }
            wake = done;
          });
        }
      }
    } finally { promise.dispose(); }

    // 超时：取出到目前为止的输出和轨迹
    snapshotting = true;
    const snap = JSON.parse(evalJson('__lessonSnapshot()', 'host.js'));
    const ms = useVirtualClock ? virtualNow - started : Date.now() - started;
    if (request.mode === 'run') return { mode: 'run', timeout: true, error: null, logs: snap.logs, trace: snap.trace, calls: snap.calls, ms, files: snap.files };
    const done: CheckResult[] = snap.results;
    const results = (request.checks ?? []).map((c, i): CheckResult => {
      if (i < done.length) return done[i];
      if (i === done.length) return { label: c.label, ok: false, error: { message: checkTimeoutMsg, runtime: true }, trace: snap.trace, calls: snap.calls };
      return { label: c.label, ok: false, skipped: true, trace: [], calls: 0 };
    });
    return { mode: 'submit', timeout: true, results, ms };
  } finally {
    alive = false;
    bridge?.closeAll();
    for (const deferred of waiting) deferred.dispose();
    waiting.clear();
    for (const { timer, fn } of timers.values()) { clearTimeout(timer); fn.dispose(); }
    timers.clear();
    for (const { fn } of virtualTimers.values()) fn.dispose();
    virtualTimers.clear();
    vm.dispose();
    runtime.dispose();
  }
}
