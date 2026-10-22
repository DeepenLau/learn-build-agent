import { ModelError, isModelErrorCode } from '../models/config';
import { executeSandbox } from './sandbox';
import { simulateProjectModel } from './project-simulation';
import type { ModelResponse, SandboxRequest } from './types';

const pending = new Map<string, { resolve: (value: ModelResponse) => void; reject: (error: Error) => void; onDelta: (text: string) => void }>();
let runId = '', sequence = 0, active = false;
self.onmessage = async (event: MessageEvent) => {
  const message = event.data;
  if (message.type !== 'start') {
    if (!active || message.runId !== runId) return;
    const call = pending.get(message.rpcId);
    if (!call) return;
    if (message.type === 'model-delta') { try { call.onDelta(message.text); } catch { call.reject(new Error('模型输出预算耗尽')); pending.delete(message.rpcId); } }
    else { pending.delete(message.rpcId); if (message.type === 'model-result') call.resolve(message.response); else call.reject(new ModelError(isModelErrorCode(message.code) ? message.code : 'upstream', { retryAfterMs: message.retryAfterMs, remainingMs: message.remainingMs })); }
    return;
  }
  if (active) return;
  const request: SandboxRequest = message.request;
  runId = request.runId!; active = true;
  try {
    const result = await executeSandbox(request, {
      simulatedModel: request.project ? (modelRequest, context) => simulateProjectModel(modelRequest, context, request.scenario) : undefined,
      onEvent: trace => self.postMessage({ type: 'event', runId, event: trace }),
      model: request.mode === 'real' ? (request, context) => new Promise((resolve, reject) => {
        const rpcId = `${runId}:rpc:${++sequence}`;
        pending.set(rpcId, { resolve, reject, onDelta: context.onDelta });
        context.signal.addEventListener('abort', () => { pending.delete(rpcId); self.postMessage({type:'model-cancel',runId,rpcId}); reject(new Error('已停止'));  }, { once: true });
        self.postMessage({ type: 'model-call', runId, rpcId, request });
      }) : undefined,
    });
    self.postMessage({ type: 'result', runId, result });
  } catch { self.postMessage({ type: 'result', runId, result: { status: 'failed', logs: [], error: '执行器加载失败，请重试', errorKind: 'infrastructure', elapsedMs: 0 } }); }
  finally { active = false; pending.clear(); }
};
