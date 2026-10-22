import { modelErrorCode, modelErrorTiming } from '../models/config';
import type { ExecutionOptions, ModelRequest, SandboxRequest, SandboxResult, TraceEvent } from './types';

export function startExecution(request: SandboxRequest, options: ExecutionOptions = {}): { result: Promise<SandboxResult>; stop: () => void } {
  const started = performance.now(), runId = request.runId ?? crypto.randomUUID();
  const worker = new Worker('/runtime/exercise-worker.js', { type: 'module' });
  const events: TraceEvent[] = [], logs: string[] = [];
  const controller = new AbortController();
  const modelCalls = new Map<string, AbortController>();
  let outputText = '', settled = false;
  let finish: (result: SandboxResult) => void;
  const result = new Promise<SandboxResult>(resolve => { finish = resolve; });
  const end = (value: SandboxResult) => {
    if (settled) return;
    settled = true; clearTimeout(timer); controller.abort(); worker.terminate();
    options.signal?.removeEventListener('abort', stop);
    void Promise.resolve().then(()=>options.task?.close?.()).then(()=>finish({ ...value, events: [...events], logs: [...logs], outputText }),()=>finish({...value,status:'failed',error:'task_cleanup：任务锁未能正常释放，请检查运行状态',events:[...events],logs:[...logs],outputText}));
  };
  const interrupted = (status: 'stopped' | 'limited', error: string): SandboxResult => ({ status, error, logs, events, outputText, elapsedMs: performance.now() - started });
  const stop = () => end(interrupted('stopped', '已主动停止；已收到的输出和轨迹已保留'));
  // This deadline covers worker/compiler startup as well as asynchronous operations.
  const time = Number.isFinite(request.budget?.timeMs) && request.budget!.timeMs! > 0 ? Math.min(request.budget!.timeMs!, 15000) : 1500;
  const timer = setTimeout(() => end(interrupted('limited', '总运行时间已达到上限，已终止')), time + 5000);
  worker.onmessage = (message: MessageEvent) => {
    const data = message.data;
    if (settled || data.runId !== runId) return;
    if (data.type === 'event') {
      const event: TraceEvent = data.event;
      if (event.runId !== runId || event.sequence !== events.length + 1 || events.length >= 512) return;
      events.push(event);
      if (event.kind === 'log' && typeof event.output === 'string') logs.push(event.output);
      if (event.kind === 'text-delta' && typeof event.output === 'string') outputText += event.output;
      options.onEvent?.(event);
    } else if (data.type === 'result') end(data.result);
    else if(data.type==='preference-call'){
      const respond=(payload:object)=>{if(!settled)worker.postMessage({...payload,runId,rpcId:data.rpcId});};
      if(!options.preference||!['context','load','save'].includes(data.operation))respond({type:'preference-error',error:'memory_unavailable'});
      else void options.preference(data.operation,data.args).then(value=>respond({type:'preference-result',value}),error=>respond({type:'preference-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));
    }
    else if(data.type==='task-call'){
      const respond=(payload:object)=>{if(!settled)worker.postMessage({...payload,runId,rpcId:data.rpcId});};
      if(!options.task||!['context','lock','load','save','list'].includes(data.operation))respond({type:'task-error',error:'task_unavailable'});
      else void options.task(data.operation,data.args).then(value=>respond({type:'task-result',value}),error=>respond({type:'task-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));
    }
    else if (data.type === 'report-call') {
      const respond = (payload:object) => {if(!settled)worker.postMessage({...payload,runId,rpcId:data.rpcId});};
      if(!options.report || !['context','load','save','deliver'].includes(data.operation)) respond({type:'report-error',error:'report_unavailable'});
      else void options.report(data.operation,data.args).then(value=>respond({type:'report-result',value}),error=>respond({type:'report-error',error:String(error instanceof Error?error.message:error).slice(0,500)}));
    }
    else if (data.type === 'model-cancel') modelCalls.get(data.rpcId)?.abort();
    else if (data.type === 'model-call') {
      const callController = new AbortController();
      modelCalls.set(data.rpcId, callController);
      const abortCall = () => callController.abort();
      controller.signal.addEventListener('abort', abortCall, {once:true});
      const respond = (payload: object) => { if (!settled && !callController.signal.aborted) worker.postMessage({ ...payload, runId, rpcId: data.rpcId }); };
      if (!options.model) { respond({ type: 'model-error', code: 'configuration' }); modelCalls.delete(data.rpcId); controller.signal.removeEventListener('abort', abortCall); return; }
      void Promise.resolve().then(() => options.model!(data.request as ModelRequest, { signal: callController.signal, onDelta: text => respond({ type: 'model-delta', text }) })).then(response => respond({ type: 'model-result', response }), error => respond({ type: 'model-error', code: modelErrorCode(error), ...modelErrorTiming(error) })).finally(() => { modelCalls.delete(data.rpcId); controller.signal.removeEventListener('abort', abortCall); });
    }
  };
  worker.onerror = () => end({ status: 'failed', error: '执行器资源加载失败，请重试', errorKind: 'infrastructure', logs, elapsedMs: performance.now() - started });
  options.signal?.addEventListener('abort', stop, { once: true });
  if (options.signal?.aborted) stop(); else worker.postMessage({ type: 'start', request: { ...request, runId }, mcp:options.mcp!==null, reports:!!options.report, preferences:!!options.preference, tasks:!!options.task });
  return { result, stop };
}
