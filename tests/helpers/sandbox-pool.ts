import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { RunOutcome, RunRequest } from '../../src/lib/lessons/runner';

type PendingTask = {
  id: number;
  affinity?: string;
  payload: { id: number; kind: 'runLesson'; request: RunRequest } | { id: number; kind: 'format'; source: string };
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
};

type WorkerSlot = {
  worker: Worker;
  busy: PendingTask | null;
  affinities: Set<string>;
};

const WORKER_URL = new URL('./sandbox-worker.ts', import.meta.url);
const envWorkers = Number(process.env.SANDBOX_POOL_SIZE);
const MAX_WORKERS =
  Number.isFinite(envWorkers) && envWorkers >= 1
    ? Math.min(Math.floor(envWorkers), availableParallelism())
    : Math.max(2, Math.min(8, availableParallelism()));

let nextId = 1;
const slots: WorkerSlot[] = [];
const queue: PendingTask[] = [];
let maxWorkers = MAX_WORKERS;

export function setSandboxPoolSize(size: number) {
  maxWorkers = Math.max(1, Math.min(size, MAX_WORKERS));
}

function spawnSlot(): WorkerSlot {
  const worker = new Worker(WORKER_URL);
  const slot: WorkerSlot = { worker, busy: null, affinities: new Set() };
  worker.on('message', (msg: { id: number; ok: boolean; result?: unknown; error?: { message: string; stack?: string } }) => {
    const task = slot.busy;
    slot.busy = null;
    if (task) {
      if (msg.ok) {
        task.resolve(msg.result);
      } else {
        const err = new Error(msg.error?.message ?? 'Worker task failed');
        if (msg.error?.stack) err.stack = msg.error.stack;
        task.reject(err);
      }
    }
    dispatch();
  });
  worker.on('error', (err) => {
    const task = slot.busy;
    slot.busy = null;
    const idx = slots.indexOf(slot);
    if (idx >= 0) slots.splice(idx, 1);
    if (task) task.reject(err);
    dispatch();
  });
  worker.unref();
  slots.push(slot);
  return slot;
}

function pickTaskIndexForSlot(slot: WorkerSlot): number {
  if (slot.affinities.size > 0) {
    const match = queue.findIndex((t) => t.affinity !== undefined && slot.affinities.has(t.affinity));
    if (match >= 0) return match;
  }
  return 0;
}

function dispatch() {
  while (queue.length > 0) {
    let slot = slots.find((s) => s.busy === null);
    if (!slot && slots.length < maxWorkers) {
      slot = spawnSlot();
    }
    if (!slot) return;
    const idx = pickTaskIndexForSlot(slot);
    const [task] = queue.splice(idx, 1);
    if (task.affinity) slot.affinities.add(task.affinity);
    slot.busy = task;
    slot.worker.ref();
    slot.worker.postMessage(task.payload);
  }
  for (const slot of slots) {
    if (slot.busy === null) slot.worker.unref();
  }
}

function enqueue<T>(
  buildPayload: (id: number) => PendingTask['payload'],
  options?: { priority?: boolean; affinity?: string },
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const id = nextId++;
    const task: PendingTask = {
      id,
      affinity: options?.affinity,
      payload: buildPayload(id),
      resolve: resolve as (value: unknown) => void,
      reject,
    };
    if (options?.priority) queue.unshift(task);
    else queue.push(task);
    dispatch();
  });
}

export function runLessonInPool(
  request: RunRequest,
  options?: { priority?: boolean; affinity?: string },
): Promise<RunOutcome> {
  return enqueue<RunOutcome>((id) => ({ id, kind: 'runLesson', request }), options);
}

export function formatInPool(source: string): Promise<string> {
  return enqueue<string>((id) => ({ id, kind: 'format', source }));
}

export async function closeSandboxPool(): Promise<void> {
  const active = slots.splice(0, slots.length);
  await Promise.all(active.map((s) => s.worker.terminate()));
}
