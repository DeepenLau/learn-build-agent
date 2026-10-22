import { fork } from 'node:child_process';
import type { SandboxResult } from '../execution/types';
import type { ScopedExecutor } from './query';
export function createIsolatedQueryExecutor(root: URL) {
    const active = new Set<() => Promise<void>>();
    const execute: ScopedExecutor = (request, options = {}) => new Promise(resolve => {
        if (options.signal?.aborted) {
            resolve({ status: 'stopped', logs: [], elapsedMs: 0 });
            return;
        }
        const started = Date.now();
        const worker = fork(new URL('mcp-query-worker.mjs', root), [], { cwd: root, env: {} as NodeJS.ProcessEnv, serialization: 'advanced', stdio: ['ignore', 'ignore', 'ignore', 'ipc'], execArgv: ['--max-old-space-size=256'] });
        let finished = false, resolveClosed!: () => void;
        const closed = new Promise<void>(resolve => { resolveClosed = resolve; });
        const finish = (value: SandboxResult) => {
            if (finished)
                return;
            finished = true;
            clearTimeout(timer);
            options.signal?.removeEventListener('abort', abort);
            worker.removeAllListeners('message');
            const complete = () => { active.delete(stop); worker.removeAllListeners(); resolveClosed(); resolve({ ...value, elapsedMs: Date.now() - started }); };
            if (worker.exitCode === null && worker.signalCode === null) {
                worker.once('exit', complete);
                worker.kill('SIGKILL');
            }
            else
                complete();
        };
        const stop = () => { finish({ status: 'stopped', logs: [], elapsedMs: 0 }); return closed; };
        const abort = () => { void stop(); };
        const timer = setTimeout(() => finish({ status: 'limited', logs: [], error: '查询执行时间已达到上限', elapsedMs: 0 }), 5250);
        active.add(stop);
        options.signal?.addEventListener('abort', abort, { once: true });
        worker.on('message', message => { const value = message as {
            type?: string;
            result?: SandboxResult;
        }; if (value.type === 'result' && value.result)
            finish(value.result); });
        worker.once('error', () => finish({ status: 'failed', errorKind: 'infrastructure', error: '查询执行器启动失败', logs: [], elapsedMs: 0 }));
        worker.once('exit', () => { if (!finished)
            finish({ status: 'failed', errorKind: 'infrastructure', error: '查询执行器意外退出', logs: [], elapsedMs: 0 }); });
        worker.send(request);
    });
    return { execute, close: async () => { await Promise.all([...active].map(stop => stop())); } };
}
