import assert from 'node:assert/strict';
import test from 'node:test';

// 单独一个文件，模块是新加载的，相当于关掉浏览器后重新打开页面

/** 内存里的 Storage，代替浏览器的 sessionStorage / localStorage。 */
class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}

test('关掉浏览器再打开：sessionStorage 空了，从 localStorage 读回记住的 Key', async () => {
  const session = new MemoryStorage(), local = new MemoryStorage();
  local.setItem('agent-lab:real-model', JSON.stringify({ baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-4', model: 'gpt-4.1-mini' }));
  Object.assign(globalThis, { window: globalThis, sessionStorage: session, localStorage: local });
  try {
    const s = await import('../src/lib/lessons/model-settings');
    assert.equal(s.getRealModelConfig()?.apiKey, 'sk-fake-4');
    assert.equal(s.isKeyRemembered(), true);
  } finally {
    for (const k of ['window', 'sessionStorage', 'localStorage']) Reflect.deleteProperty(globalThis, k);
  }
});
