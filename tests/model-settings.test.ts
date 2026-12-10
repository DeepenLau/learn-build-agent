import assert from 'node:assert/strict';
import test from 'node:test';

/** 内存里的 Storage，代替浏览器的 sessionStorage / localStorage。 */
class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}

test('Key 只进 sessionStorage，服务地址、模型名和模型列表进 localStorage', async () => {
  const session = new MemoryStorage(), local = new MemoryStorage();
  // 模拟上一次刷新前存下的内容
  session.setItem('agent-lab:real-model', JSON.stringify({ baseURL: 'https://api.deepseek.com', apiKey: 'sk-fake-1', model: 'deepseek-flash' }));
  local.setItem('agent-lab:real-model-prefs', JSON.stringify({ baseURL: 'https://api.deepseek.com', model: 'deepseek-flash', lists: { 'https://api.deepseek.com': ['deepseek-flash', 'deepseek-v4-pro'], bad: 'x' } }));
  Object.assign(globalThis, { window: globalThis, sessionStorage: session, localStorage: local });
  try {
    const s = await import('../src/lib/lessons/model-settings');

    // 刷新以后读回来
    assert.deepEqual(s.getRealModelConfig(), { baseURL: 'https://api.deepseek.com', apiKey: 'sk-fake-1', model: 'deepseek-flash' });
    assert.deepEqual(s.getModelList('https://api.deepseek.com/'), ['deepseek-flash', 'deepseek-v4-pro']);
    assert.deepEqual(s.getModelList('bad'), []);

    s.setRealModelConfig({ baseURL: ' https://api.openai.com/v1 ', apiKey: ' sk-fake-2 ', model: 'gpt-4.1-mini' });
    assert.deepEqual(JSON.parse(session.getItem('agent-lab:real-model')!), { baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-2', model: 'gpt-4.1-mini' });
    assert.ok(!local.getItem('agent-lab:real-model-prefs')!.includes('sk-fake'), 'localStorage 里不能有 Key');
    assert.deepEqual(s.getRealModelPrefs(), { baseURL: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' });

    s.rememberModelList('https://api.openai.com/v1', ['gpt-4.1-mini']);
    assert.deepEqual(JSON.parse(local.getItem('agent-lab:real-model-prefs')!).lists['https://api.openai.com/v1'], ['gpt-4.1-mini']);

    // 勾了「记住 Key」：改存 localStorage，sessionStorage 里的删掉
    assert.equal(s.isKeyRemembered(), false);
    s.setRealModelConfig({ baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-3', model: 'gpt-4.1-mini' }, { remember: true });
    assert.equal(s.isKeyRemembered(), true);
    assert.equal(session.getItem('agent-lab:real-model'), null);
    assert.equal(JSON.parse(local.getItem('agent-lab:real-model')!).apiKey, 'sk-fake-3');

    // 取消勾选再保存：搬回 sessionStorage
    s.setRealModelConfig({ baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-3', model: 'gpt-4.1-mini' });
    assert.equal(s.isKeyRemembered(), false);
    assert.equal(local.getItem('agent-lab:real-model'), null);
    assert.equal(JSON.parse(session.getItem('agent-lab:real-model')!).apiKey, 'sk-fake-3');

    // 顶栏开关：关掉时「运行」拿不到设置，Key 还在；再打开不用重填。保存设置会把开关打开
    s.setRealModelEnabled(false);
    assert.equal(s.getRealModelConfig(), null);
    assert.equal(s.getSavedRealModelConfig()?.apiKey, 'sk-fake-3');
    assert.equal(JSON.parse(session.getItem('agent-lab:real-model')!).apiKey, 'sk-fake-3');
    assert.equal(JSON.parse(local.getItem('agent-lab:real-model-prefs')!).off, true);
    s.setRealModelEnabled(true);
    assert.equal(s.getRealModelConfig()?.apiKey, 'sk-fake-3');
    s.setRealModelEnabled(false);
    s.setRealModelConfig({ baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-3', model: 'gpt-4.1-mini' });
    assert.equal(s.getRealModelConfig()?.apiKey, 'sk-fake-3');

    // 删除 Key：两处的 Key 都删掉，地址和模型名留着
    s.setRealModelConfig({ baseURL: 'https://api.openai.com/v1', apiKey: 'sk-fake-3', model: 'gpt-4.1-mini' }, { remember: true });
    s.setRealModelConfig(null);
    assert.equal(s.getRealModelConfig(), null);
    assert.equal(s.isKeyRemembered(), false);
    assert.equal(session.getItem('agent-lab:real-model'), null);
    assert.equal(local.getItem('agent-lab:real-model'), null);
    assert.deepEqual(s.getRealModelPrefs(), { baseURL: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' });
  } finally {
    for (const k of ['window', 'sessionStorage', 'localStorage']) Reflect.deleteProperty(globalThis, k);
  }
});
