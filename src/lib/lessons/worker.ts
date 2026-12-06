/// <reference lib="webworker" />
import { compileLesson } from './compile';
import { runLesson, type RunRequest } from './runner';

export type WorkerRequest = { id: number; type: 'warm' } | ({ id: number; type: 'run'; source: string } & Omit<RunRequest, 'js'>);

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === 'warm') {
    // 预先加载 QuickJS，第一次点「运行」时不用再等
    await runLesson({ mode: 'run', js: 'async function main() {}', exports: ['main'], provides: [], timeMs: 2000 }).catch(() => {});
    self.postMessage({ id: message.id, warm: true });
    return;
  }
  const { id, source, ...request } = message;
  const compiled = compileLesson(source);
  if (!compiled.ok) { self.postMessage({ id, compileError: { message: compiled.message, line: compiled.line } }); return; }
  try {
    self.postMessage({ id, outcome: await runLesson({ ...request, js: compiled.js }) });
  } catch (error) {
    self.postMessage({ id, failure: error instanceof Error ? error.message : String(error) });
  }
};
