import { executeSandbox, simulateProjectModel } from './runtime.mjs';

process.once('message', async request => {
  const result = await executeSandbox(request, { simulatedModel: (modelRequest, context) => simulateProjectModel(modelRequest, context, request.scenario), onEvent: event => process.send({ type: 'event', event }) });
  process.send({ type: 'result', result });
});
