import { getQuickJS, newQuickJSWASMModule, newVariant, RELEASE_SYNC } from 'quickjs-emscripten';
import ts from 'typescript';
import type { SandboxRequest, SandboxResult } from './types';

const browserEngine = typeof window === 'undefined' && typeof self !== 'undefined';
let engine: ReturnType<typeof getQuickJS>;

/** Executes only inside QuickJS. No browser/Node handles are passed to guest code. */
export async function executeSandbox(request: SandboxRequest): Promise<SandboxResult> {
  const started = Date.now();
  const logs: string[] = [];
  let limited = false;
  const finish = (result: Omit<SandboxResult, 'logs' | 'elapsedMs'>): SandboxResult => ({ ...result, logs, elapsedMs: Date.now() - started });
  if (request.code.length > 100_000) return finish({ status: 'limited', error: '代码超过 100 KB 上限' });
  engine ??= browserEngine ? newQuickJSWASMModule(newVariant(RELEASE_SYNC, { wasmLocation: '/runtime/quickjs.wasm' })) : getQuickJS();
  const QuickJS = await engine;
  const runtime = QuickJS.newRuntime();
  const deadline = Date.now() + Math.min(request.budget?.timeMs ?? 1500, 5000);
  const outputLimit = Math.min(request.budget?.outputChars ?? 8000, 32000);
  runtime.setMemoryLimit(Math.min(request.budget?.memoryBytes ?? 16 * 1024 * 1024, 32 * 1024 * 1024));
  runtime.setMaxStackSize(512 * 1024);
  runtime.setInterruptHandler(() => limited || Date.now() >= deadline);
  const vm = runtime.newContext();
  let outputChars = 0;
  try {
    const log = vm.newFunction('log', (...args) => {
      const line = args.map(arg => { const value = vm.dump(arg); return typeof value === 'string' ? value : JSON.stringify(value); }).join(' ');
      outputChars += line.length;
      if (outputChars > outputLimit || logs.length >= 200) { limited = true; throw new Error('输出超过本课上限'); }
      logs.push(line);
    });
    const consoleObject = vm.newObject();
    vm.setProp(consoleObject, 'log', log);
    vm.setProp(consoleObject, 'error', log);
    vm.setProp(vm.global, 'console', consoleObject);
    log.dispose(); consoleObject.dispose();
    const data = JSON.stringify(request.data ?? null);
    vm.unwrapResult(vm.evalCode(`globalThis.course = { data: ${data} };`)).dispose();
    const compiled = ts.transpileModule(request.code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None }, reportDiagnostics: true });
    const syntaxError = compiled.diagnostics?.find(d => d.category === ts.DiagnosticCategory.Error && d.code !== 1108);
    if (syntaxError) throw new Error(ts.flattenDiagnosticMessageText(syntaxError.messageText, '\n'));
    const promise = vm.unwrapResult(vm.evalCode(`(async () => {\n${compiled.outputText}\n})()`, 'lesson.js'));
    try {
      while (runtime.hasPendingJob()) runtime.executePendingJobs().unwrap();
      const state = vm.getPromiseState(promise);
      if (state.type === 'pending') throw new Error('等待未完成的异步操作；本课仅提供预置能力');
      const result = vm.unwrapResult(state);
      try {
        const value = vm.dump(result);
        if (JSON.stringify(value)?.length > outputLimit) return finish({ status: 'limited', error: '返回结果超过本课输出上限' });
        return finish({ status: 'completed', value });
      } finally { result.dispose(); }
    } finally { promise.dispose(); }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const overBudget = limited || message.length > outputLimit || Date.now() >= deadline || /out of memory|stack overflow/i.test(message);
    return finish({ status: overBudget ? 'limited' : 'failed', error: (overBudget ? `已达到执行预算：${message}` : message).slice(0, outputLimit) });
  } finally { vm.dispose(); runtime.dispose(); }
}
