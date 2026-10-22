import { executeSandbox } from './runtime.mjs';
process.once('message', async request => {
  try { process.send({ type: 'result', result: await executeSandbox(request, { mcp: null, mcpQuery: true }) }); }
  catch { process.send({ type: 'result', result: { status: 'failed', errorKind: 'infrastructure', error: '查询执行器不可用', logs: [], elapsedMs: 0 } }); }
});
