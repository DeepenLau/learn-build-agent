export const providers = {
  openai: { label: 'OpenAI', baseURL: 'https://api.openai.com/v1', defaultModel: 'gpt-6-luna' },
  deepseek: { label: 'DeepSeek', baseURL: 'https://api.deepseek.com', defaultModel: 'deepseek-flash' },
} as const;
export type Provider = keyof typeof providers;
export type ModelTarget = { lessonId: string; projectId?: never } | { projectId: 'business-assistant'; lessonId?: never };
export interface ModelConfig { provider: Provider; apiKey: string; model: string }
export const modelErrors = {
  configuration: '模型配置不完整，请填写供应商、密钥和模型名。',
  invalid_request: '请求格式或大小不符合本课要求。',
  unsupported: '本课仅支持文本与函数工具；不支持该参数或能力。',
  budget: '模型请求或输出预算已用完，请缩短请求或重新运行。',
  authentication: '密钥无效或已失效，请重新配置。',
  permission: '当前账户没有此模型的访问权限。',
  balance: '供应商账户余额不足，请检查账户。',
  model: '模型不存在或当前账户无法使用，请检查模型名。',
  rate_limit: '供应商限流，请检查等待建议与当前执行策略。',
  timeout: '模型请求超时，已停止等待。',
  network: '无法连接模型服务，请检查网络与当前执行策略。',
  upstream: '模型服务暂时不可用，请检查当前执行策略。',
  incomplete: '模型输出未完成，可能达到输出 Token 上限。',
  stream_interrupted: '流式连接提前结束，已保留收到的内容。',
  response_format: '模型返回格式不符合本课要求。',
  stopped: '模型请求已停止，已保留收到的内容。',
} as const;
export type ModelErrorCode = keyof typeof modelErrors;
export interface ModelErrorTiming { retryAfterMs?: number; remainingMs?: number }
function milliseconds(value: unknown) { return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? Math.ceil(value) : undefined; }
export class ModelError extends Error {
  public retryAfterMs?: number;
  public remainingMs?: number;
  constructor(public code: ModelErrorCode, timing: ModelErrorTiming = {}) {
    const retryAfterMs = milliseconds(timing.retryAfterMs), remainingMs = milliseconds(timing.remainingMs);
    const advice = code !== 'rate_limit' ? '' : retryAfterMs === undefined ? ' 供应商未给出等待时长；本次不自动重试。' : remainingMs !== undefined && retryAfterMs >= remainingMs ? ` 建议等待 ${retryAfterMs} ms，已达到本次剩余时间；本次运行结束。` : ` 建议至少等待 ${retryAfterMs} ms；是否重试由当前工程的执行策略决定。`;
    super(`${code}：${modelErrors[code]}${advice}`); this.name = 'ModelError';
    this.retryAfterMs = retryAfterMs; this.remainingMs = remainingMs;
  }
}
export function modelErrorTiming(error: unknown): ModelErrorTiming {
  return error instanceof ModelError ? { retryAfterMs: error.retryAfterMs, remainingMs: error.remainingMs } : {};
}
// Only known codes cross the Worker boundary; arbitrary exception messages never do.
export function modelErrorCode(error: unknown): ModelErrorCode {
  return error instanceof ModelError ? error.code : 'upstream';
}
export function isModelErrorCode(code: unknown): code is ModelErrorCode { return typeof code === 'string' && Object.hasOwn(modelErrors, code); }
export function apiKeyValid(apiKey: string): boolean { return /^[\x21-\x7e]{8,512}$/.test(apiKey); }
export function modelNameValid(model: string): boolean { return /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,99}$/.test(model); }
export function configValid(config: ModelConfig): boolean { return Object.hasOwn(providers, config.provider) && apiKeyValid(config.apiKey) && modelNameValid(config.model); }
