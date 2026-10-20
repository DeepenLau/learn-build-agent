import { executeSandbox } from './sandbox';
import type { SandboxRequest } from './types';
self.onmessage = async (event: MessageEvent<SandboxRequest>) => {
  try { self.postMessage(await executeSandbox(event.data)); }
  catch { self.postMessage({ status: 'failed', logs: [], error: '执行器加载失败，请重试', elapsedMs: 0 }); }
};
