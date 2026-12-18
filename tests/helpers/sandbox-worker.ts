import { parentPort } from 'node:worker_threads';
import { PRETTIER_OPTIONS } from '../../src/lib/lessons/format';
import { runLesson, type RunRequest } from '../../src/lib/lessons/runner';

type WorkerTask =
  | { id: number; kind: 'runLesson'; request: RunRequest }
  | { id: number; kind: 'format'; source: string };

if (!parentPort) {
  throw new Error('sandbox-worker must run inside a worker thread');
}

const port = parentPort;
let prettierFormatPromise: Promise<(source: string, options: typeof PRETTIER_OPTIONS) => Promise<string>> | undefined;

function getPrettierFormat() {
  prettierFormatPromise ??= import('prettier').then((m) => m.format);
  return prettierFormatPromise;
}

port.on('message', async (task: WorkerTask) => {
  try {
    if (task.kind === 'runLesson') {
      const outcome = await runLesson({ virtualClock: true, ...task.request });
      port.postMessage({ id: task.id, ok: true, result: outcome });
    } else {
      const format = await getPrettierFormat();
      const formatted = await format(task.source, PRETTIER_OPTIONS);
      port.postMessage({ id: task.id, ok: true, result: formatted });
    }
  } catch (err) {
    const error = err instanceof Error ? { message: err.message, stack: err.stack } : { message: String(err) };
    port.postMessage({ id: task.id, ok: false, error });
  }
});
