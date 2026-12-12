import type { RealModelConfig } from './real-model';

/**
 * 学习者填的真实模型设置（见 ADR 0003）：
 * - 整份设置（含 Key）默认存 sessionStorage：刷新页面还在，关掉标签页就清除，Key 不会一直留在浏览器里。
 * - 勾了「在这台电脑上记住 Key」就改存 localStorage，关掉浏览器再打开也还在，直到删除 Key 或取消勾选。
 * - 服务地址、模型名和「测试连接」拿到的模型列表不是秘密，另存一份到 localStorage，下次打开对话框直接带出来，只要重新填 Key。
 * - 顶栏的开关只决定「运行」用不用真实模型（prefs 里的 off），关掉不删 Key，再打开不用重填。
 * 存储不可用（隐私模式、被禁用）时退回只放内存。
 */
const CONFIG_KEY = 'agent-lab:real-model';
const PREFS_KEY = 'agent-lab:real-model-prefs';

type Prefs = { baseURL: string; model: string; lists: Record<string, string[]>; off: boolean };

let config: RealModelConfig | null = null;
let remembered = false;
let prefs: Prefs = { baseURL: '', model: '', lists: {}, off: false };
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

const validConfig = (saved: Record<string, unknown> | null): RealModelConfig | null =>
  saved && typeof saved.baseURL === 'string' && typeof saved.apiKey === 'string' && saved.apiKey && typeof saved.model === 'string'
    ? { baseURL: saved.baseURL, apiKey: saved.apiKey, model: saved.model }
    : null;

/**
 * 服务地址、模型名和模型列表每次都从 localStorage 现读：别的标签页可能刚存过，
 * 用内存里的旧副本整份写回去，会把那边存的模型列表冲掉。存储不可用时才用内存里的。
 */
function readPrefs(): Prefs {
  const p = read(() => localStorage, PREFS_KEY);
  if (!p) return prefs;
  const lists = p.lists && typeof p.lists === 'object'
    ? Object.fromEntries(Object.entries(p.lists as Record<string, unknown>).filter((e): e is [string, string[]] => isStrings(e[1])))
    : {};
  return { baseURL: typeof p.baseURL === 'string' ? p.baseURL : '', model: typeof p.model === 'string' ? p.model : '', lists, off: p.off === true };
}

/** 在最新存下的设置上改一部分再写回。 */
function updatePrefs(change: (current: Prefs) => Prefs) {
  prefs = change(readPrefs());
  write(() => localStorage, PREFS_KEY, prefs);
}

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  config = validConfig(read(() => sessionStorage, CONFIG_KEY));
  if (!config) {
    config = validConfig(read(() => localStorage, CONFIG_KEY));
    remembered = !!config;
  }
  prefs = readPrefs();
  // 别的标签页改了记在这台电脑上的设置：这一页跟着更新。sessionStorage 只属于本标签页，不受影响
  if (typeof window.addEventListener !== 'function') return;
  window.addEventListener('storage', (event) => {
    if (event.storageArea !== localStorage) return;
    if (event.key === PREFS_KEY || event.key === null) prefs = readPrefs();
    if ((event.key === CONFIG_KEY || event.key === null) && !validConfig(read(() => sessionStorage, CONFIG_KEY))) {
      config = validConfig(read(() => localStorage, CONFIG_KEY));
      remembered = !!config;
    }
    if (event.key === PREFS_KEY || event.key === CONFIG_KEY || event.key === null) listeners.forEach((l) => l());
  });
}

/** 「运行」要用的真实模型设置：没保存过，或者顶栏开关关着，都是 null。 */
export const getRealModelConfig = (): RealModelConfig | null => { load(); return prefs.off ? null : config; };

/** 保存下来的设置，开关关着也照样返回，对话框用它带出上次填的内容。 */
export const getSavedRealModelConfig = (): RealModelConfig | null => { load(); return config; };

/** 顶栏开关：只改用不用真实模型，不动保存的设置。 */
export function setRealModelEnabled(on: boolean) {
  load();
  updatePrefs((current) => ({ ...current, off: !on }));
  listeners.forEach((l) => l());
}

/** 上次保存的服务地址和模型名（不含 Key），删除 Key 或换了标签页也还在。 */
export const getRealModelPrefs = (): { baseURL: string; model: string } => { load(); const p = readPrefs(); return { baseURL: p.baseURL, model: p.model }; };

/** Key 是不是记在这台电脑上（localStorage）。 */
export const isKeyRemembered = (): boolean => { load(); return remembered; };

/**
 * 保存设置，同时打开开关。没填 Key 就当作删除设置，同时清掉两处存下的 Key。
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
    const { baseURL, model } = config;
    updatePrefs((current) => ({ ...current, baseURL, model, off: false }));
  }
  listeners.forEach((l) => l());
}

export function subscribeRealModelConfig(onChange: () => void) {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}

/** 「测试连接」拿到的模型列表，按服务地址记住，下次打开对话框还能直接在下拉框里选。 */
const listKey = (baseURL: string) => baseURL.trim().replace(/\/+$/, '');
export const getModelList = (baseURL: string): string[] => { load(); return readPrefs().lists[listKey(baseURL)] ?? []; };
export function rememberModelList(baseURL: string, models: string[]) {
  load();
  updatePrefs((current) => ({ ...current, lists: { ...current.lists, [listKey(baseURL)]: models } }));
}
