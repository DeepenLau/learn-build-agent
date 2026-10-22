import { executeSandbox, simulateProjectModel, ModelError, isModelErrorCode } from './runtime.mjs';

process.once('message', async request => {
  const pending = new Map();
  let sequence = 0, active = true;
  const receive = message => {
    if (!active || message.runId !== request.runId) return;
    const call = pending.get(message.rpcId);
    if (!call) return;
    if (message.type === 'model-delta') { try { call.onDelta(message.text); } catch (error) { pending.delete(message.rpcId); call.reject(error); } }
    else if (message.type === 'model-result') { pending.delete(message.rpcId); call.resolve(message.response); }
    else if (message.type === 'model-error') { pending.delete(message.rpcId); call.reject(new ModelError(isModelErrorCode(message.code) ? message.code : 'upstream', { retryAfterMs: message.retryAfterMs, remainingMs: message.remainingMs })); }
  };
  process.on('message', receive);
  try {
    const result = await executeSandbox(request, {
      simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario),
      onEvent: event => process.send({ type: 'event', event }),
      model: request.mode === 'real' ? (input, context) => new Promise((resolve, reject) => {
        const rpcId = `${request.runId}:model:${++sequence}`;
        pending.set(rpcId, { resolve, reject, onDelta: context.onDelta });
        context.signal.addEventListener('abort', () => { pending.delete(rpcId); if (active && process.connected) process.send({ type: 'model-cancel', runId: request.runId, rpcId }); reject(new ModelError('stopped')); }, { once: true });
        process.send({ type: 'model-call', runId: request.runId, rpcId, request: input });
      }) : undefined,
    });
    process.send({ type: 'result', result });
  } finally { active = false; pending.clear(); process.removeListener('message', receive); }
});
