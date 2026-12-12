import assert from 'node:assert/strict';
import test from 'node:test';

/** 内存里的 Storage，代替浏览器的 sessionStorage / localStorage。 */
class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}

test('别的标签页存下的模型列表，不会被这一页保存设置时冲掉', async () => {
  const session = new MemoryStorage(), local = new MemoryStorage();
  const handlers: ((event: { key: string | null; storageArea: unknown }) => void)[] = [];
  local.setItem('agent-lab:real-model-prefs', JSON.stringify({ baseURL: 'https://api.deepseek.com', model: 'deepseek-flash', lists: {} }));
  Object.assign(globalThis, {
    window: globalThis, sessionStorage: session, localStorage: local,
    addEventListener: (type: string, handler: (typeof handlers)[number]) => { if (type === 'storage') handlers.push(handler); },
  });
  try {
    const s = await import('../src/lib/lessons/model-settings');
    // 这一页先打开，读到的设置里还没有列表
    assert.deepEqual(s.getModelList('https://api.deepseek.com'), []);
    let notified = 0;
    s.subscribeRealModelConfig(() => notified++);

    // 另一个标签页点了「测试连接」，列表存进 localStorage
    const prefs = { baseURL: 'https://api.deepseek.com', model: 'deepseek-flash', lists: { 'https://api.deepseek.com': ['deepseek-flash', 'deepseek-v4-pro'] } };
    local.setItem('agent-lab:real-model-prefs', JSON.stringify(prefs));
    handlers.forEach((h) => h({ key: 'agent-lab:real-model-prefs', storageArea: local }));
    assert.equal(notified, 1, '别的标签页改了设置，这一页要收到通知');
    assert.deepEqual(s.getModelList('https://api.deepseek.com'), ['deepseek-flash', 'deepseek-v4-pro']);

    // 这一页保存设置、记另一个服务的列表：上面那份列表都要留着
    s.setRealModelConfig({ baseURL: 'https://api.deepseek.com', apiKey: 'sk-fake', model: 'deepseek-v4-pro' });
    s.rememberModelList('https://api.openai.com/v1', ['gpt-4.1-mini']);
    const saved = JSON.parse(local.getItem('agent-lab:real-model-prefs')!);
    assert.deepEqual(saved.lists['https://api.deepseek.com'], ['deepseek-flash', 'deepseek-v4-pro']);
    assert.deepEqual(saved.lists['https://api.openai.com/v1'], ['gpt-4.1-mini']);
    assert.equal(saved.model, 'deepseek-v4-pro');
  } finally {
    for (const k of ['window', 'sessionStorage', 'localStorage', 'addEventListener']) Reflect.deleteProperty(globalThis, k);
  }
});
