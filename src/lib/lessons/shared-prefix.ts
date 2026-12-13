/**
 * 确定性测量同一 Agent 相邻两次模型请求的相同前缀字节数（prompt cache 友好度的教学指标）。
 * 本文件同时被宿主（trace-view / harness-view）使用，并由 scripts/prepare-runtime.mjs 打包注入
 * QuickJS 沙箱，保证宿主与沙箱内的计算逻辑完全一致、不会分叉。
 */

export interface PrefixRequest {
  instructions?: unknown;
  tools?: unknown;
  input?: unknown;
}

function normalizeInput(input: unknown): unknown[] {
  if (Array.isArray(input)) return input;
  if (input == null) return [];
  return [{ role: 'user', content: input }];
}

function canonicalJson(value: unknown, seen: unknown[] = []): string {
  if (value === null) return 'null';
  const t = typeof value;
  if (t === 'boolean') return value ? 'true' : 'false';
  if (t === 'number') return Number.isFinite(value as number) ? String(value) : 'null';
  if (t === 'string') return JSON.stringify(value);
  if (t !== 'object') return 'null';

  const obj = value as Record<string, unknown>;
  if (typeof obj.toJSON === 'function') {
    return canonicalJson((obj.toJSON as () => unknown)(), seen);
  }
  if (seen.indexOf(value) >= 0) return '"[Circular]"';
  seen.push(value);
  try {
    if (Array.isArray(value)) {
      const parts: string[] = [];
      for (let i = 0; i < value.length; i++) {
        const item = value[i];
        const it = typeof item;
        parts.push(item === undefined || it === 'function' || it === 'symbol' ? 'null' : canonicalJson(item, seen));
      }
      return '[' + parts.join(',') + ']';
    }
    const keys = Object.keys(obj).sort();
    const entries: string[] = [];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const v = obj[k];
      const vt = typeof v;
      if (v === undefined || vt === 'function' || vt === 'symbol') continue;
      entries.push(JSON.stringify(k) + ':' + canonicalJson(v, seen));
    }
    return '{' + entries.join(',') + '}';
  } finally {
    seen.pop();
  }
}

/** 纯 JS 实现的 WHATWG UTF-8 编码，不依赖 TextEncoder，在 Node、浏览器与 QuickJS 中结果完全一致。 */
export function encodeUtf8(str: string): Uint8Array {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 < str.length) {
        const low = str.charCodeAt(i + 1);
        if (low >= 0xdc00 && low <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
          i++;
          bytes.push(
            0xf0 | (code >> 18),
            0x80 | ((code >> 12) & 0x3f),
            0x80 | ((code >> 6) & 0x3f),
            0x80 | (code & 0x3f),
          );
          continue;
        }
      }
      bytes.push(0xef, 0xbf, 0xbd);
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      bytes.push(0xef, 0xbf, 0xbd);
    } else {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return new Uint8Array(bytes);
}

/**
 * 按固定顺序将单次请求规范化序列化为字符串：instructions、tools、input。
 * 三段之间用 NUL (\0) 分隔，tools 和 input 的各项之间用 US (\x1f) 分隔，
 * 对象键按字典序稳定排列，避免 JSON 外层包装和闭合括号影响纯追加前缀测量。
 */
export function canonicalizeRequest(request: PrefixRequest | null | undefined): string {
  const ins = typeof request?.instructions === 'string' ? request.instructions.replace(/\0/g, '\\0') : '';
  const tools = Array.isArray(request?.tools)
    ? request.tools.map((item) => canonicalJson(item)).join('\x1f')
    : '';
  const items = normalizeInput(request?.input)
    .map((item) => canonicalJson(item))
    .join('\x1f');
  return ins + '\0' + tools + '\0' + items;
}

/** 计算两次请求规范化序列化后的 UTF-8 最长公共前缀字节数。 */
export function sharedPrefixBytes(
  prev: PrefixRequest | null | undefined,
  curr: PrefixRequest | null | undefined,
): number {
  const a = encodeUtf8(canonicalizeRequest(prev));
  const b = encodeUtf8(canonicalizeRequest(curr));
  const limit = Math.min(a.length, b.length);
  let i = 0;
  while (i < limit && a[i] === b[i]) i++;
  return i;
}

/** 按 agentId 分别比较轨迹中同一 Agent 的相邻两次模型请求，返回每步对应的相同前缀字节数。无 agentId 的步骤不参与比较。 */
export function traceSharedPrefixMap<T extends { kind?: string; agentId?: unknown; request?: unknown }>(
  steps: readonly T[],
): Map<T, number> {
  const result = new Map<T, number>();
  const prevByAgent = new Map<string, PrefixRequest | null | undefined>();
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (!step || step.kind !== 'model') continue;
    if (typeof step.agentId !== 'string' || step.agentId.length === 0) continue;
    const key = step.agentId;
    const req = step.request as PrefixRequest | null | undefined;
    if (prevByAgent.has(key)) {
      result.set(step, sharedPrefixBytes(prevByAgent.get(key), req));
    }
    prevByAgent.set(key, req);
  }
  return result;
}
