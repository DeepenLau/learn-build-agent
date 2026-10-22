import { executeSandbox } from './runtime.mjs';

process.once('message', async request => {
  const result = await executeSandbox(request, { onEvent: event => process.send({ type: 'event', event }) });
  process.send({ type: 'result', result });
});
