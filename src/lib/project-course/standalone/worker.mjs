import { executeSandbox, simulateProjectModel, ModelError, isModelErrorCode, McpBoundaryError, isMcpErrorCode } from './runtime.mjs';

process.once('message', async request => {
  const pending = new Map(),reportPending=new Map(),preferencePending=new Map(),taskPending=new Map();
  let sequence = 0, active = true;
  const receive = message => {
    if (!active || message.runId !== request.runId) return;
    if(message.type==='preference-result'||message.type==='preference-error'){const call=preferencePending.get(message.rpcId);if(call){preferencePending.delete(message.rpcId);if(message.type==='preference-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
    if(message.type==='task-result'||message.type==='task-error'){const call=taskPending.get(message.rpcId);if(call){taskPending.delete(message.rpcId);if(message.type==='task-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
    if(message.type==='report-result'||message.type==='report-error'){const call=reportPending.get(message.rpcId);if(call){reportPending.delete(message.rpcId);if(message.type==='report-result')call.resolve(message.value);else call.reject(new Error(message.error));}return;}
    const call = pending.get(message.rpcId);
    if (!call) return;
    if (message.type === 'mcp-message') { try { call.onMessage(message.message); } catch (error) { call.cleanup?.(); pending.delete(message.rpcId); call.reject(error); } }
    else if (message.type === 'mcp-result') { call.cleanup?.(); pending.delete(message.rpcId); call.resolve(message.response); }
    else if (message.type === 'mcp-error') { call.cleanup?.(); pending.delete(message.rpcId); call.reject(new McpBoundaryError(isMcpErrorCode(message.code) ? message.code : 'mcp_connection')); }
    else if (message.type === 'model-delta') { try { call.onDelta(message.text); } catch (error) { pending.delete(message.rpcId); call.reject(error); } }
    else if (message.type === 'model-result') { pending.delete(message.rpcId); call.resolve(message.response); }
    else if (message.type === 'model-error') { pending.delete(message.rpcId); call.reject(new ModelError(isModelErrorCode(message.code) ? message.code : 'upstream', { retryAfterMs: message.retryAfterMs, remainingMs: message.remainingMs })); }
  };
  process.on('message', receive);
  try {
    const result = await executeSandbox(request, {
      preference:request.evaluation&&request.evaluationPreference!==true?undefined:(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${request.runId}:preference:${++sequence}`;preferencePending.set(rpcId,{resolve,reject});process.send({type:'preference-call',runId:request.runId,rpcId,operation,args});}),
      task:request.evaluation&&request.evaluationTask!==true?undefined:(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${request.runId}:task:${++sequence}`;taskPending.set(rpcId,{resolve,reject});process.send({type:'task-call',runId:request.runId,rpcId,operation,args});}),
      report:request.evaluation&&request.evaluationReport!==true?undefined:(operation,args)=>new Promise((resolve,reject)=>{const rpcId=`${request.runId}:report:${++sequence}`;reportPending.set(rpcId,{resolve,reject});process.send({type:'report-call',runId:request.runId,rpcId,operation,args});}),
      simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario),
      onEvent: event => process.send({ type: 'event', event }),
      mcp: request.evaluation&&request.evaluationMcp!==true?null:(input, context) => new Promise((resolve, reject) => {
        const rpcId = `${request.runId}:mcp:${++sequence}`;
        const abort = () => { pending.delete(rpcId); if (active && process.connected) process.send({ type: 'mcp-cancel', runId: request.runId, rpcId }); reject(new McpBoundaryError('mcp_stopped')); };
        pending.set(rpcId, { resolve, reject, onMessage: context.onMessage, cleanup: () => context.signal.removeEventListener('abort', abort) });
        if (context.signal.aborted) { abort(); return; }
        context.signal.addEventListener('abort', abort, { once: true });
        process.send({ type: 'mcp-call', runId: request.runId, rpcId, request: input, timeMs: context.timeMs });
      }),
      model: request.mode === 'real' ? (input, context) => new Promise((resolve, reject) => {
        const rpcId = `${request.runId}:model:${++sequence}`;
        pending.set(rpcId, { resolve, reject, onDelta: context.onDelta });
        context.signal.addEventListener('abort', () => { pending.delete(rpcId); if (active && process.connected) process.send({ type: 'model-cancel', runId: request.runId, rpcId }); reject(new ModelError('stopped')); }, { once: true });
        process.send({ type: 'model-call', runId: request.runId, rpcId, request: input });
      }) : undefined,
    });
    process.send({ type: 'result', result });
  } finally { active = false; for (const call of pending.values()) call.cleanup?.(); pending.clear(); reportPending.clear(); preferencePending.clear(); taskPending.clear(); process.removeListener('message', receive); }
});
