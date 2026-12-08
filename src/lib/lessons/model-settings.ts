import type { RealModelConfig } from './real-model';

/**
 * 学习者填的真实模型服务地址、模型名和 Key：只放在这个模块的变量里，不写 localStorage，刷新页面就没了（见 ADR 0003）。
 * 同一页面里切换课时，设置还在，所以不用每节课重新填。
 */
let config: RealModelConfig | null = null;
const listeners = new Set<() => void>();

export const getRealModelConfig = (): RealModelConfig | null => config;

/** 没填 Key 就当作关闭真实模型。 */
export function setRealModelConfig(next: RealModelConfig | null) {
  const apiKey = next?.apiKey.trim() ?? '';
  config = apiKey ? { baseURL: next!.baseURL.trim(), apiKey, model: next!.model.trim() } : null;
  listeners.forEach((l) => l());
}

export function subscribeRealModelConfig(onChange: () => void) {
  listeners.add(onChange);
  return () => { listeners.delete(onChange); };
}

/** 「测试连接」拿到的模型列表，按服务地址记住，下次打开对话框还能直接在下拉框里选。同样只放在内存里。 */
const modelLists = new Map<string, string[]>();
const listKey = (baseURL: string) => baseURL.trim().replace(/\/+$/, '');
export const getModelList = (baseURL: string): string[] => modelLists.get(listKey(baseURL)) ?? [];
export function rememberModelList(baseURL: string, models: string[]) {
  modelLists.set(listKey(baseURL), models);
}
