export const contextSummarySource = String.raw`import { z } from 'zod';
import { callSchema, factSchema, factKey, validateCall, type Fact } from './sales-query-contract';

const evidenceSchema = z.object({ turnId: z.string().min(1), question: z.string(), call: callSchema, fact: factSchema }).strict();
const summarySchema = z.object({ schema: z.literal(1), facts: z.array(factSchema).max(8), evidence: z.array(evidenceSchema).max(8), needsRequery: z.boolean(), certainty: z.enum(['historical', 'current']), omitted: z.number().int().nonnegative(), unresolved: z.array(z.string()).max(8), latestUnresolved: z.boolean().optional() }).strict();
export type Summary = z.infer<typeof summarySchema>;
type Evidence = z.infer<typeof evidenceSchema>;
export function emptySummary(): Summary { return { schema: 1, facts: [], evidence: [], needsRequery: true, certainty: 'historical', omitted: 0, unresolved: [], latestUnresolved: false }; }
const scopeKey = (fact: Fact) => JSON.stringify(['kind' in fact ? fact.kind : 'query', fact.filters]);
function checkedEvidence(value: unknown) {
  const evidence = evidenceSchema.parse(value), validated = validateCall(evidence.call);
  if ('error' in validated || JSON.stringify(validated.args) !== JSON.stringify(evidence.fact.filters)) throw new Error('summary_error：原调用条件与来源事实不一致');
  return evidence;
}
export function readSummary(value: unknown): Summary {
  const parsed = summarySchema.safeParse(value);
  if (!parsed.success) throw new Error('summary_error：摘要字段无效');
  const summary = parsed.data;
  const evidence = summary.evidence.map(checkedEvidence);
  if (summary.certainty !== 'historical' || !summary.needsRequery) throw new Error('summary_error：历史摘要不能声称当前事实已确认');
  if (new Set(evidence.map(item => scopeKey(item.fact))).size !== evidence.length || summary.facts.length !== evidence.length || summary.facts.some((fact, index) => factKey(fact) !== factKey(evidence[index].fact))) throw new Error('summary_error：摘要遗漏条件或改变金额、单位及来源，请对照原工具证据');
  return { ...summary, evidence, latestUnresolved: summary.latestUnresolved ?? summary.unresolved.length > 0 };
}
function evidenceFromTurn(turn: { id: string; items: unknown[] }) {
  const items = turn.items as Record<string, unknown>[];
  const evidence: Evidence[] = [], unresolved: string[] = [];
  for (const item of items) {
    if (item.type !== 'function_call_output') continue;
    const call = items.find(value => value.type === 'function_call' && value.call_id === item.call_id);
    if (!call) throw new Error('summary_error：孤立回执不能进入摘要');
    let receipt: { ok?: unknown; fact?: unknown; code?: unknown };
    try { receipt = JSON.parse(String(item.output)); } catch { unresolved.push('invalid_receipt'); continue; }
    if (!receipt || receipt.ok !== true) { unresolved.push(String(receipt?.code ?? 'unconfirmed')); continue; }
    evidence.push(checkedEvidence({ turnId: turn.id, question: String(items[0]?.content ?? ''), call, fact: receipt.fact }));
  }
  return { evidence, unresolved };
}
export function mergeSummary(previous: Summary, turns: { id: string; items: unknown[] }[]): Summary {
  const original = readSummary(previous), facts = new Map(original.evidence.map(item => [scopeKey(item.fact), item]));
  const unresolved = [...original.unresolved];
  let latestUnresolved = original.latestUnresolved;
  for (const turn of turns) {
    const extracted = evidenceFromTurn(turn);
    if (turn.items.some(value => value && typeof value === 'object' && 'type' in value && value.type === 'function_call_output')) latestUnresolved = extracted.unresolved.length > 0;
    for (const item of extracted.evidence) { const key = scopeKey(item.fact); facts.delete(key); facts.set(key, item); }
    unresolved.push(...extracted.unresolved);
  }
  const all = [...facts.values()], evidence = all.slice(-8);
  const candidate: Summary = { schema: 1, facts: evidence.map(item => factSchema.parse(item.fact)), evidence, needsRequery: true, certainty: 'historical', omitted: original.omitted + Math.max(0, all.length - 8), unresolved: [...new Set(unresolved)].slice(-8), latestUnresolved };
  return readSummary(candidate);
}
export function summaryItem(summary: Summary) {
  const checked = readSummary(summary);
  const latest = checked.evidence.at(-1)?.turnId;
  const queries = checked.evidence.filter(item => item.turnId === latest && item.call.name === 'query_sales').map(item => item.fact.filters);
  const scopes = new Map(queries.map(scope => [JSON.stringify(scope), scope]));
  const anchor = !checked.latestUnresolved && scopes.size === 1 ? [...scopes.values()][0] : null;
  return { type: 'message', role: 'assistant', content: JSON.stringify({ kind: 'context_summary', schema: 1, facts: checked.facts, anchor, needsRequery: true, certainty: 'historical', omitted: checked.omitted, unresolved: checked.unresolved }) };
}
export function readSummaryPrefix(prefix: unknown[]) {
  const data = contextDataItems(prefix);
  prefix = prefix.filter(item => !data.includes(item));
  if (!prefix.length) return emptySummary();
  if (prefix.length !== 1) throw new Error('summary_error：摘要数据项数量无效');
  const item = prefix[0] as { role?: string; content?: string };
  let payload: { kind?: string; summary?: unknown };
  try { payload = JSON.parse(item.content ?? ''); } catch { throw new Error('summary_error：摘要数据项无法解码'); }
  if (item.role !== 'assistant' || payload.kind !== 'context_summary_source') throw new Error('summary_error：摘要必须保留为历史数据');
  return readSummary(payload.summary);
}
// The memory module validates its entries; this module preserves and budgets its data item.
export function contextDataItems(prefix: unknown[]) {
  return prefix.filter(value => {
    const item = value as { type?: string; role?: string; content?: unknown } | null;
    if (!item || item.type !== 'message' || item.role !== 'assistant' || typeof item.content !== 'string') return false;
    try { return JSON.parse(item.content)?.kind === 'retrieved_memory'; } catch { return false; }
  });
}
`;

export const contextMemorySource = String.raw`import { z } from 'zod';
import { readSession as readLegacySession, validateTurn } from './context-session';
import { emptySummary, mergeSummary, readSummary, type Summary } from './context-summary';

const turnSchema = z.object({ id: z.string().min(1), items: z.array(z.unknown()).min(2).max(64) }).strict();
const stateSchema = z.object({ schema: z.literal(2), id: z.string().min(1), next: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), turns: z.array(turnSchema).max(8), summary: z.unknown() }).strict();
export type Session = { schema: 2; id: string; next: number; turns: z.infer<typeof turnSchema>[]; summary: Summary };
export function readSession(value: unknown, id: string): Session {
  if (value === null || value && typeof value === 'object' && 'schema' in value && value.schema === 1) {
    const legacy = readLegacySession(value, id);
    return { ...legacy, schema: 2, summary: emptySummary() };
  }
  const parsed = stateSchema.safeParse(value);
  if (!parsed.success || parsed.data.id !== id) throw new Error('context_error：会话版本、身份或字段无效');
  const state = parsed.data;
  if (new Set(state.turns.map(turn => turn.id)).size !== state.turns.length) throw new Error('context_error：会话轮次标识重复');
  for (const turn of state.turns) validateTurn(turn.items);
  return { ...state, summary: readSummary(state.summary) };
}
export function historyFor(session: Session) {
  return [{ type: 'message', role: 'assistant', content: JSON.stringify({ kind: 'context_summary_source', summary: session.summary }) }, ...session.turns.flatMap(turn => turn.items)];
}
function bytes(value: unknown) {
  let count = 0;
  for (const character of JSON.stringify(value)) { const point = character.codePointAt(0)!; count += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4; }
  return count;
}
export function appendTurn(session: Session, items: unknown[]): Session {
  validateTurn(items);
  if (session.next >= Number.MAX_SAFE_INTEGER) throw new Error('context_error：会话轮次编号已满');
  const all = [...session.turns, { id: 'turn-' + session.next, items }];
  const summary = mergeSummary(session.summary, all.slice(0, -2));
  const next: Session = { ...session, schema: 2, next: session.next + 1, turns: all.slice(-8), summary };
  while (bytes(next) > 16000 && next.turns.length > 1) {
    next.turns.shift();
    next.summary = mergeSummary(session.summary, all.slice(0, -Math.min(2, next.turns.length)));
  }
  if (bytes(next) > 16000) throw new Error('context_error：完整轮与来源摘要超过 16 KB，请备份并新建会话');
  return next;
}
`;
