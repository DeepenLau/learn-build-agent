export const contextBudgetSource = String.raw`import type { ModelRequest } from './contracts';
import { contextPolicy } from './context-policy';
import { validateTurn } from './context-session';

// UTF-8 bytes are a conservative teaching estimate, not a provider tokenizer.
export function estimateTokens(value: unknown) {
  let bytes = 0;
  for (const character of JSON.stringify(value)) {
    const point = character.codePointAt(0)!;
    bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
  }
  return bytes;
}
export function buildBudgetedRequest(input: string | unknown[], instructions: string, tools: unknown[] = []): ModelRequest {
  const policy = contextPolicy;
  if (Object.values(policy).some(value => !Number.isSafeInteger(value) || value < 0) || !policy.maxOutputTokens || !policy.remainingOutputTokens) throw new Error('budget_error：预算必须是有效整数并留有输出空间');
  const items = typeof input === 'string' ? [{ role: 'user', content: input }] : input;
  if (!Array.isArray(items) || !items.length) throw new Error('input_error：请输入问题');
  const starts = items.flatMap((item, index) => item && typeof item === 'object' && 'role' in item && item.role === 'user' ? [index] : []);
  if (!starts.length) throw new Error('input_error：缺少当前问题');
  const current = items.slice(starts[starts.length - 1]);
  const prefix = items.slice(0, starts[0]);
  const previous = starts.slice(0, -1).map((start, index) => items.slice(start, starts[index + 1]));
  for (const turn of previous) validateTurn(turn);
  const cost = (history: unknown[]) => estimateTokens({ input: [...prefix, ...history, ...current], instructions, tools });
  const remaining = policy.contextWindow - policy.safetyMargin - cost([]) - 1;
  if (remaining <= 0) throw new Error('budget_error：固定指令、当前轮、工具和摘要已占满窗口');
  const output = Math.min(policy.maxOutputTokens, policy.remainingOutputTokens, remaining);
  let selected: unknown[] = [];
  for (const turn of (policy.maxHistoryTurns ? previous.slice(-policy.maxHistoryTurns) : []).reverse()) {
    const candidate = [...turn, ...selected];
    if (cost(candidate) + output + policy.safetyMargin >= policy.contextWindow) break;
    selected = candidate;
  }
  return { input: [...prefix, ...selected, ...current], instructions, tools, max_output_tokens: output };
}
`;

export const contextCompactSource = String.raw`import { factSchema } from './sales-query-contract';

export function compactItems(items: unknown[]): unknown[] {
  return items.map(value => {
    if (!value || typeof value !== 'object' || !('type' in value) || value.type !== 'function_call_output' || !('output' in value) || typeof value.output !== 'string') return value;
    let result: { ok?: unknown; fact?: unknown; code?: unknown };
    try { result = JSON.parse(value.output); } catch { return value; }
    if (!result || typeof result !== 'object') return value;
    if (result.ok === true) {
      const fact = factSchema.safeParse(result.fact);
      if (fact.success) return { ...value, output: JSON.stringify({ ok: true, fact: fact.data }) };
    }
    if (result.ok === false && typeof result.code === 'string') return { ...value, output: JSON.stringify({ ok: false, code: result.code }) };
    return value;
  });
}
`;
