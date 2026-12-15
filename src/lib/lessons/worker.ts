/// <reference lib="webworker" />
import { compileLesson } from './compile';
import { runLesson, type FileChanges, type LogLine, type RunRequest } from './runner';
import type { TraceStep } from './types';

export type WorkerRequest =
  | { id: number; type: 'warm' }
  | ({ id: number; type: 'run'; source: string } & Omit<RunRequest, 'js'>)
  | { id: number; type: 'confirm'; qid: number; ok: boolean };

// 正在等页面回答的确认框：qid → resolve
const answers = new Map<number, (ok: boolean) => void>();
let nextQid = 1;

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (message.type === 'confirm') {
    answers.get(message.qid)?.(message.ok);
    answers.delete(message.qid);
    return;
  }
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
    const onLog = (line: LogLine) => self.postMessage({ id, log: line });
    const onTrace = (trace: TraceStep[]) => self.postMessage({ id, trace });
    const onFiles = (files: FileChanges) => self.postMessage({ id, files });
    const onConfirm = (question: string) => new Promise<boolean>((resolve) => {
      const qid = nextQid++;
      answers.set(qid, resolve);
      self.postMessage({ id, confirm: { qid, question } });
    });
    self.postMessage({ id, outcome: await runLesson({ ...request, js: compiled.js }, { onLog, onTrace, onFiles, onConfirm }) });
  } catch (error) {
    self.postMessage({ id, failure: error instanceof Error ? error.message : String(error) });
  }
};
