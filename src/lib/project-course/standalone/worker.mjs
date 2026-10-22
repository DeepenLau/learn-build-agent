import { executeSandbox, simulateProjectModel } from './runtime.mjs';

process.once('message', async request => {
  const result = await executeSandbox(request, { simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario), onEvent: event => process.send({ type: 'event', event }) });
  process.send({ type: 'result', result });
});
