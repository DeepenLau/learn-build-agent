import type { RealModelConfig } from './real-model';

/**
 * 学习者填的真实模型设置（见 ADR 0003）：
 * - 整份设置（含 Key）默认存 sessionStorage：刷新页面还在，关掉标签页就清除，Key 不会一直留在浏览器里。
 * - 勾了「在这台电脑上记住 Key」就改存 localStorage，关掉浏览器再打开也还在，直到关闭真实模型或取消勾选。
 * - 服务地址、模型名和「测试连接」拿到的模型列表不是秘密，另存一份到 localStorage，下次打开对话框直接带出来，只要重新填 Key。
 * 存储不可用（隐私模式、被禁用）时退回只放内存。
 */
const CONFIG_KEY = 'agent-lab:real-model';
const PREFS_KEY = 'agent-lab:real-model-prefs';

type Prefs = { baseURL: string; model: string; lists: Record<string, string[]> };

let config: RealModelConfig | null = null;
let remembered = false;
let prefs: Prefs = { baseURL: '', model: '', lists: {} };
let loaded = false;
const listeners = new Set<() => void>();

const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((s) => typeof s === 'string');

function read(storage: () => Storage, key: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(storage().getItem(key) ?? 'null');
    return value && typeof value === 'object' ? value as Record<string, unknown> : null;
  } catch { return null; }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value == null) storage().removeItem(key);
    else storage().setItem(key, JSON.stringify(value));
  } catch { /* 存不了就只放内存 */ }
}

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  const valid = (saved: Record<string, unknown> | null): RealModelConfig | null =>
    saved && typeof saved.baseURL === 'string' && typeof saved.apiKey === 'string' && saved.apiKey && typeof saved.model === 'string'
      ? { baseURL: saved.baseURL, apiKey: saved.apiKey, model: saved.model }
      : null;
  config = valid(read(() => sessionStorage, CONFIG_KEY));
  if (!config) {
    config = valid(read(() => localStorage, CONFIG_KEY));
    remembered = !!config;
  }
  const p = read(() => localStorage, PREFS_KEY);
  if (p) {
    const lists = p.lists && typeof p.lists === 'object'
      ? Object.fromEntries(Object.entries(p.lists as Record<string, unknown>).filter((e): e is [string, string[]] => isStrings(e[1])))
      : {};
    prefs = { baseURL: typeof p.baseURL === 'string' ? p.baseURL : '', model: typeof p.model === 'string' ? p.model : '', lists };
  }
}

export const getRealModelConfig = (): RealModelConfig | null => { load(); return config; };

/** 上次保存的服务地址和模型名（不含 Key），关掉真实模型或换了标签页也还在。 */
export const getRealModelPrefs = (): { baseURL: string; model: string } => { load(); return { baseURL: prefs.baseURL, model: prefs.model }; };

/** Key 是不是记在这台电脑上（localStorage）。 */
export const isKeyRemembered = (): boolean => { load(); return remembered; };

/**
 * 没填 Key 就当作关闭真实模型，同时清掉两处存下的 Key。
 * remember 为 true 时 Key 存 localStorage，否则存 sessionStorage；另一处的旧副本一并删掉。
 */
export function setRealModelConfig(next: RealModelConfig | null, { remember = false } = {}) {
  load();
  const apiKey = next?.apiKey.trim() ?? '';
  config = apiKey ? { baseURL: next!.baseURL.trim(), apiKey, model: next!.model.trim() } : null;
  remembered = !!config && remember;
  write(() => sessionStorage, CONFIG_KEY, remembered ? null : config);
  write(() => localStorage, CONFIG_KEY, remembered ? config : null);
  if (config) {
    prefs = { ...prefs, baseURL: config.baseURL, model: config.model };
    write(() => localStorage, PREFS_KEY, prefs);
  }
  listeners.forEach((l) => l());
}

export function subscribeRealModelConfig(onChange: () => void) {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}

/** 「测试连接」拿到的模型列表，按服务地址记住，下次打开对话框还能直接在下拉框里选。 */
const listKey = (baseURL: string) => baseURL.trim().replace(/\/+$/, '');
export const getModelList = (baseURL: string): string[] => { load(); return prefs.lists[listKey(baseURL)] ?? []; };
export function rememberModelList(baseURL: string, models: string[]) {
  load();
  prefs = { ...prefs, lists: { ...prefs.lists, [listKey(baseURL)]: models } };
  write(() => localStorage, PREFS_KEY, prefs);
}
