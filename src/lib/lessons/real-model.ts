/**
 * 真实调用：Worker 替课时代码向模型服务发请求。
 * 服务地址和 Key 都由学习者在「真实模型」里填写。Key 只在这里拼进请求头，不进入 QuickJS 沙箱，
 * 课时代码读不到，也改不了请求发往哪里（见 ADR 0003）。
 */

/** 学习者填写的真实模型服务：任何兼容 OpenAI Responses 接口的服务都可以。请求里的 model 会换成这里的模型名。 */
export interface RealModelConfig { baseURL: string; apiKey: string; model: string }

export const DEFAULT_BASE_URL = 'https://api.openai.com/v1';

/** 常用服务的地址和模型名，对话框里可以一键填入。 */
export const BASE_URL_PRESETS = [
  { label: 'OpenAI', baseURL: 'https://api.openai.com/v1', model: 'gpt-4.1-mini' },
  { label: 'DeepSeek', baseURL: 'https://api.deepseek.com', model: 'deepseek-flash' },
];

/** 一次运行默认最多请求几次真实模型，防止循环写错时一直扣费。步骤多的课在课时数据里用 realCap 放宽。 */
export const REAL_CALL_CAP = 6;

/** 用真实模型「运行」的时限：至少 60 秒，并按每次请求 4 秒随 realCap 放宽，请求多的课不会在跑完前被停掉。 */
export const realRunMs = (cap: number = REAL_CALL_CAP) => Math.max(60_000, cap * 4_000);

const MAX_BODY = 256 * 1024;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

import { formatMessage } from '@/i18n/format';

/** Optional localized message overrides for `resolveEndpoint` and `testConnection`. */
export interface RealModelMessages {
  errNoApiKey: string;
  errInvalidUrl: string;
  errNoCredentialsInUrl: string;
  errNoQueryOrHash: string;
  errHttpsRequired: string;
  testOk: string;
  testAuthFailed: string;
  testNoModelsEndpoint: string;
  testServerError: string;
  testTimeout: string;
  errNoResponsesEndpoint: string;
  errHtmlResponse: string;
  errAborted: string;
  errOpenAiCors: string;
  errNetworkCors: string;
  errNetworkFailed: string;
}

const DEFAULT_REAL_MODEL_MESSAGES: RealModelMessages = {
  errNoApiKey: '请填写 API Key。',
  errInvalidUrl: '服务地址不是有效的网址：{raw}',
  errNoCredentialsInUrl: '服务地址里不要带用户名或密码，Key 填在 API Key 一栏。',
  errNoQueryOrHash: '服务地址不要带 ? 或 # 后面的参数。',
  errHttpsRequired: '服务地址要以 https:// 开头（本机服务可以用 http://localhost）。',
  testOk: '连接成功，Key 有效。',
  testAuthFailed: 'Key 无效或没有权限：{detail}',
  testNoModelsEndpoint: '这个服务没有 /models 接口，没法提前检查 Key，可以直接运行试试。',
  testServerError: '服务返回了错误：{detail}',
  testTimeout: '{sec} 秒内没有响应，请检查服务地址和网络。',
  errNoResponsesEndpoint: '服务地址下没有 /responses 接口，请检查服务地址。',
  errHtmlResponse: '服务返回的是网页，不是接口的报错，请检查服务地址。',
  errAborted: '请求已取消',
  errOpenAiCors: '常见原因是 Key 无效（OpenAI 对无效 Key 的报错不带跨域头，浏览器看不到具体原因），也可能是网络连不上 OpenAI',
  errNetworkCors: '可能是网络连不上这个服务，或者它不允许浏览器直接请求（没有返回跨域头）',
  errNetworkFailed: '网络请求失败：{reason}。{hint}。',
};

/** 检查学习者填的 baseURL，去掉末尾的斜杠。要求 https；本机服务（如本地模型）可以用 http。 */
function resolveBase(baseURL: string, m: RealModelMessages = DEFAULT_REAL_MODEL_MESSAGES): { base: string; host: string } | { error: string } {
  const raw = baseURL.trim() || DEFAULT_BASE_URL;
  let url: URL;
  try { url = new URL(raw); } catch { return { error: formatMessage(m.errInvalidUrl, { raw }) }; }
  if (url.username || url.password) return { error: m.errNoCredentialsInUrl };
  if (url.search || url.hash) return { error: m.errNoQueryOrHash };
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname))) {
    return { error: m.errHttpsRequired };
  }
  return { base: `${url.origin}${url.pathname.replace(/\/+$/, '')}`, host: url.host };
}

/** 学习者填的 baseURL 换成 /responses 地址。 */
export function resolveEndpoint(baseURL: string, m: RealModelMessages = DEFAULT_REAL_MODEL_MESSAGES): { url: string; host: string } | { error: string } {
  const r = resolveBase(baseURL, m);
  return 'error' in r ? r : { url: `${r.base}/responses`, host: r.host };
}

/**
 * 「测试连接」：请求 服务地址/models，检查地址能不能连上、Key 有没有效，顺便列出可用的模型名。
 * 不调用模型，不消耗 token；服务支不支持 Responses 接口，要真正运行后才知道。
 */
export async function testConnection(
  config: Pick<RealModelConfig, 'baseURL' | 'apiKey'>,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 15_000,
  m: RealModelMessages = DEFAULT_REAL_MODEL_MESSAGES,
): Promise<{ ok: boolean; message: string; models?: string[] }> {
  const r = resolveBase(config.baseURL, m);
  if ('error' in r) return { ok: false, message: r.error };
  if (!config.apiKey.trim()) return { ok: false, message: m.errNoApiKey };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${r.base}/models`, { headers: { Authorization: `Bearer ${config.apiKey.trim()}` }, signal: controller.signal });
    if (res.ok) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const body: any = await res.json().catch(() => null);
      const models = Array.isArray(body?.data) ? body.data.map((item: { id?: unknown }) => item?.id).filter((id: unknown): id is string => typeof id === 'string') : [];
      return { ok: true, message: m.testOk, models };
    }
    const { message } = await httpFailure(res, m);
    if (res.status === 401 || res.status === 403) return { ok: false, message: formatMessage(m.testAuthFailed, { detail: message }) };
    if (res.status === 404) return { ok: false, message: m.testNoModelsEndpoint };
    return { ok: false, message: formatMessage(m.testServerError, { detail: message }) };
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, message: formatMessage(m.testTimeout, { sec: timeoutMs / 1000 }) };
    return { ok: false, message: thrownFailure(error, r.host, m).message };
  } finally {
    clearTimeout(timer);
  }
}

/** 官方 SDK 会在响应上补一个 output_text，把所有文字输出拼起来；直接请求 HTTP 接口时要自己补。 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function withOutputText(response: any) {
  if (!response || typeof response !== 'object' || typeof response.output_text === 'string') return response;
  const parts: string[] = [];
  for (const item of Array.isArray(response.output) ? response.output : []) {
    if (item?.type !== 'message' || !Array.isArray(item.content)) continue;
    for (const c of item.content) if (c?.type === 'output_text' && typeof c.text === 'string') parts.push(c.text);
  }
  return { ...response, output_text: parts.join('') };
}

/** 读出服务端返回的 SSE 事件，每个 data 段是一个 JSON 事件。 */
export async function* readEvents(body: ReadableStream<Uint8Array>, signal?: AbortSignal): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const onAbort = () => { void reader.cancel().catch(() => {}); };
  if (signal) {
    if (signal.aborted) onAbort();
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  const parse = (block: string) => {
    const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).replace(/^ /, '')).join('\n');
    return data && data !== '[DONE]' ? JSON.parse(data) : undefined;
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer = (buffer + decoder.decode(value, { stream: true })).replace(/\r\n/g, '\n');
      let end;
      while ((end = buffer.indexOf('\n\n')) >= 0) {
        const event = parse(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (event !== undefined) yield event;
      }
    }
    if (!signal?.aborted) {
      const last = parse((buffer + decoder.decode()).trim());
      if (last !== undefined) yield last;
    }
  } finally {
    signal?.removeEventListener('abort', onAbort);
    reader.releaseLock();
  }
}

/** 交回沙箱的结果都是 JSON 字符串，失败时带上沙箱里要抛出的错误。 */
type Failure = { ok: false; name: string; message: string; status?: number };
const failure = (message: string, extra: Partial<Failure> = {}): Failure => ({ ok: false, name: 'Error', message, ...extra });

async function httpFailure(res: Response, m: RealModelMessages = DEFAULT_REAL_MODEL_MESSAGES): Promise<Failure> {
  let detail = '';
  try {
    const text = await res.text();
    try { detail = JSON.parse(text)?.error?.message ?? text; } catch { detail = text; }
    // 地址填错时常拿到一整页 HTML，原样显示没法读
    if (/^\s*</.test(detail)) detail = res.status === 404 ? m.errNoResponsesEndpoint : m.errHtmlResponse;
  } catch { /* 读不到响应体就只报状态码 */ }
  return failure(`${res.status} ${String(detail).slice(0, 300) || res.statusText}`.trim(), { name: 'APIError', status: res.status });
}

function thrownFailure(error: unknown, host?: string, m: RealModelMessages = DEFAULT_REAL_MODEL_MESSAGES): Failure {
  if (error instanceof DOMException && error.name === 'AbortError') return failure(m.errAborted, { name: 'AbortError' });
  const reason = error instanceof Error ? error.message : String(error);
  // 浏览器拿不到响应时只报 Failed to fetch：网络不通，或者服务端的响应没带跨域头。
  // OpenAI 对无效 Key 返回的 401 就不带跨域头
  const hint = host === 'api.openai.com' ? m.errOpenAiCors : m.errNetworkCors;
  return failure(formatMessage(m.errNetworkFailed, { reason, hint }), { name: 'APIConnectionError' });
}

interface Call { controller: AbortController; ready: Promise<Response | Failure>; events?: AsyncGenerator<unknown> }

/**
 * 沙箱和网络之间的一层：start 发出请求并返回编号，result 取非流式结果，next 取流式的下一个事件，abort 取消。
 * 请求只发往学习者填的服务地址，沙箱只交出请求体。所有方法都不抛异常，错误以 { ok: false } 的 JSON 交回沙箱。
 */
export function createModelBridge(config: Pick<RealModelConfig, 'baseURL' | 'apiKey'>, fetchImpl: typeof fetch = fetch) {
  const calls = new Map<number, Call>();
  let nextId = 1;

  const start = (payload: string): number => {
    const id = nextId++;
    const controller = new AbortController();
    const ready = (async (): Promise<Response | Failure> => {
      const endpoint = resolveEndpoint(config.baseURL);
      if ('error' in endpoint) return failure(endpoint.error);
      const key = config.apiKey.trim();
      if (!key) return failure('还没有填 API Key。');
      let body: string;
      try { body = JSON.stringify(JSON.parse(payload)); } catch { return failure('请求体不是合法的 JSON'); }
      if (body.length > MAX_BODY) return failure(`请求体太大（${Math.round(body.length / 1024)} KB），真实运行最多发送 ${MAX_BODY / 1024} KB。`);
      try {
        const res = await fetchImpl(endpoint.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body,
          signal: controller.signal,
        });
        return res.ok ? res : await httpFailure(res);
      } catch (error) {
        return thrownFailure(error, endpoint.host);
      }
    })();
    calls.set(id, { controller, ready });
    return id;
  };

  const result = async (id: number): Promise<string> => {
    const call = calls.get(id);
    if (!call) return JSON.stringify(failure('找不到这次请求'));
    try {
      const res = await call.ready;
      if (!(res instanceof Response)) return JSON.stringify(res);
      return JSON.stringify({ ok: true, response: withOutputText(await res.json()) });
    } catch (error) {
      return JSON.stringify(thrownFailure(error));
    } finally {
      calls.delete(id);
    }
  };

  const next = async (id: number): Promise<string> => {
    const call = calls.get(id);
    if (!call) return JSON.stringify({ ok: true, done: true });
    // 取消以后不再交出事件，即使已经缓冲了一些
    if (call.controller.signal.aborted) {
      calls.delete(id);
      void call.events?.return(undefined);
      return JSON.stringify(failure('请求已取消', { name: 'AbortError' }));
    }
    try {
      if (!call.events) {
        const res = await call.ready;
        if (!(res instanceof Response)) { calls.delete(id); return JSON.stringify(res); }
        if (!res.body) { calls.delete(id); return JSON.stringify(failure('服务端没有返回事件流')); }
        call.events = readEvents(res.body, call.controller.signal);
      }
      const step = await call.events.next();
      if (call.controller.signal.aborted) {
        calls.delete(id);
        return JSON.stringify(failure('请求已取消', { name: 'AbortError' }));
      }
      if (step.done) { calls.delete(id); return JSON.stringify({ ok: true, done: true }); }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const event = step.value as any;
      if (event && typeof event === 'object' && event.response) event.response = withOutputText(event.response);
      return JSON.stringify({ ok: true, done: false, event });
    } catch (error) {
      calls.delete(id);
      return JSON.stringify(thrownFailure(error));
    }
  };

  const abort = (id: number) => { calls.get(id)?.controller.abort(); };
  const closeAll = () => { for (const call of calls.values()) call.controller.abort(); calls.clear(); };

  return { start, result, next, abort, closeAll };
}

export type ModelBridge = ReturnType<typeof createModelBridge>;
