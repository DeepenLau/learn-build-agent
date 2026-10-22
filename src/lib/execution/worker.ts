import { ModelError, isModelErrorCode } from '../models/config';
import { executeSandbox } from './sandbox';
import { simulateProjectModel } from './project-simulation';
import type { ModelResponse, SandboxRequest } from './types';

const pending = new Map<string, { resolve: (value: ModelResponse) => void; reject: (error: Error) => void; onDelta: (text: string) => void }>();
const preferencePending=new Map<string,{resolve:(value:unknown)=>void;reject:(error:Error)=>void}>();
const taskPending=new Map<string,{resolve:(value:unknown)=>void;reject:(error:Error)=>void}>();
const reportPending = new Map<string,{resolve:(value:unknown)=>void;reject:(error:Error)=>void}>();
let runId = '', sequence = 0, active = false;
self.onmessage = async (event: MessageEvent) => {
  const message = event.data;
  if (message.type !== 'start') {
    if (!active || message.runId !== runId) return;
    if(message.type==='preference-result'||message.type==='preference-error'){const call=preferencePending.get(message.rpcId);if(call){preferencePending.delete(message.rpcId);if(message.type==='preference-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
    if(message.type==='task-result'||message.type==='task-error'){const call=taskPending.get(message.rpcId);if(call){taskPending.delete(message.rpcId);if(message.type==='task-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
    if(message.type==='report-result' || message.type==='report-error') {const call=reportPending.get(message.rpcId);if(call){reportPending.delete(message.rpcId);if(message.type==='report-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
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
      mcp:message.mcp===false?null:undefined,
      preference:message.preferences?(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${runId}:preference:${++sequence}`;preferencePending.set(rpcId,{resolve,reject});self.postMessage({type:'preference-call',runId,rpcId,operation,args});}):undefined,
      task:message.tasks?(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${runId}:task:${++sequence}`;taskPending.set(rpcId,{resolve,reject});self.postMessage({type:'task-call',runId,rpcId,operation,args});}):undefined,
      report:message.reports?(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${runId}:report:${++sequence}`;reportPending.set(rpcId,{resolve,reject});self.postMessage({type:'report-call',runId,rpcId,operation,args});}):undefined,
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
  finally { active = false; pending.clear(); reportPending.clear(); preferencePending.clear(); taskPending.clear(); }
};
