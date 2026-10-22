import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const sourceFact = { status: 'found', filters: { month: '2026-09', region: '华东', channel: 'online' }, amountCents: 42001, rowIds: ['old-sep'], dataset: 'summary-old', unit: '分' };
const call = { type: 'function_call', call_id: 'old-query', name: 'query_sales', arguments: '{"month":"2026-09","region":"华东","channel":"online"}' };
const summary = { schema: 1, facts: [sourceFact], evidence: [{ turnId: 'old-0', question: '2026-09 华东线上销售额', call, fact: structuredClone(sourceFact) }], needsRequery: true, certainty: 'historical', omitted: 0, unresolved: [] };
const summaryState = { schema: 2, id: 'rolling', next: 1, turns: [], summary };
const row = (id: string, month: string, amountCents: number, channel = 'online') => ({ id, month, amountCents, channel, region: '华东', quantity: 1, product: 'A' });
const data = { dataset: 'summary-checks', rows: [row('aug-online', '2026-08', 17001), row('aug-offline', '2026-08', 900000, 'offline'), row('sep-online', '2026-09', 100), row('oct-online', '2026-10', 150), row('sep-offline', '2026-09', 8000, 'offline'), row('oct-offline', '2026-10', 5000, 'offline')] };
function request(result: SandboxResult) { return result.events?.find(event => event.kind === 'model-request')?.input as ModelRequest | undefined; }
function inputItems(result: SandboxResult) { const input = request(result)?.input; return Array.isArray(input) ? input.map(record) : []; }
function evidence(result: SandboxResult) { return `${result.status}；${result.events?.filter(event => event.kind === 'model-request').length ?? 0} 次请求；${result.error ?? JSON.stringify(result.value)}`; }
function projectedSummary(result: SandboxResult) {
  for (const item of inputItems(result)) { try { const value = JSON.parse(String(item.content)); if (value.kind === 'context_summary') return record(value); } catch {} }
  return {};
}
function paired(items: Record<string, unknown>[]) {
  let pending = new Set();
  for (const item of items) {
    if (item.role === 'user') { if (pending.size) return false; pending = new Set(); }
    else if (item.type === 'function_call') { if (pending.has(item.call_id)) return false; pending.add(item.call_id); }
    else if (item.type === 'function_call_output' && !pending.delete(item.call_id)) return false;
  }
  return !pending.size;
}
function oldTurn(index: number, padding: number, verbose = false) {
  return { id: 'old-' + index, items: [{ role: 'user', content: '2026-09 华东线上销售额 ' + 'x'.repeat(padding) }, { ...call, call_id: 'old-' + index }, { type: 'function_call_output', call_id: 'old-' + index, output: JSON.stringify({ ok: true, fact: sourceFact, ...(verbose ? { displayExplanation: '重复展示说明'.repeat(100) } : {}) }) }, { type: 'message', role: 'assistant', content: '历史回答 ' + 'y'.repeat(padding) }] };
}
export function contextBudgetCheckPlan(lesson: ProjectLesson): CheckPlan {
  const checks: BehaviorCheck[] = [];
  const rolling = ['context-summary', 'context-summary-validation', 'context-summary-challenge'].includes(lesson.check);
  checks.push({ id: 'fresh-query', label: '当前问题、固定规则与工具仍执行真实查询', input: '2026-08 华东线上销售额', data, conversation: 'fresh', verify: result => {
    const req = request(result), facts = record(result.value).facts;
    return { passed: Array.isArray(facts) && record(facts[0]).amountCents === 17001 && result.events?.filter(event => event.kind === 'tool-call').length === 1 && !!req?.instructions && req.tools?.length === 3 && typeof req.max_output_tokens === 'number' && req.max_output_tokens > 0 && paired(inputItems(result)), evidence: evidence(result) };
  } });
  checks.push({ id: 'fixed-overflow', label: '固定成本占满窗口时不派发', input: '中'.repeat(4800), conversation: 'overflow', expectedStatus: 'failed', verify: result => ({ passed: !!result.error?.includes('budget_error') && !result.events?.some(event => event.kind === 'model-request') && !result.conversation, evidence: evidence(result) }) });
  if (lesson.check === 'context-fixed') checks.push({ id: 'current-only', label: '先预留当前轮，不带旧轮', input: '介绍当前能力', conversation: 'fixed', conversationState: { schema: 1, id: 'fixed', next: 1, turns: [oldTurn(0, 0)] }, verify: result => ({ passed: inputItems(result).filter(item => item.role === 'user').length === 1 && inputItems(result).at(-1)?.content === '介绍当前能力', evidence: evidence(result) }) });
  if (lesson.check === 'context-window') {
    for (const [label, sizes, expected] of [['two', [400, 400, 400], 2], ['one', [2700, 2700], 1], ['zero', [5700], 0]] as const) {
      checks.push({ id: label, label: `保留 ${expected} 个完整历史轮`, input: '介绍当前能力', conversation: label, conversationState: { schema: 1, id: label, next: 3, turns: sizes.map((size, index) => oldTurn(index, size)) }, verify: result => ({ passed: inputItems(result).filter(item => item.role === 'user').length === expected + 1 && paired(inputItems(result)) && inputItems(result).at(-1)?.content === '介绍当前能力', evidence: evidence(result) }) });
    }
  }
  if (lesson.check === 'context-compact') checks.push({ id: 'compact', label: '精简的是下一请求，条件和来源仍在', input: '介绍当前能力', conversation: 'compact', conversationState: { schema: 1, id: 'compact', next: 1, turns: [oldTurn(0, 0, true)] }, verify: result => {
    const item = inputItems(result).find(item => item.type === 'function_call_output'); let output = {};
    try { output = JSON.parse(String(item?.output)); } catch {}
    return { passed: sameValue(output, { ok: true, fact: sourceFact }) && paired(inputItems(result)) && JSON.stringify(result.conversation?.state).includes('displayExplanation'), evidence: evidence(result) };
  } });
  if (rolling) {
    const changed = { ...data, rows: [...data.rows.filter(row => row.id !== 'aug-online'), row('aug-corrected', '2026-08', 23009)] };
    const query = (id: string, input: string, expected: number, rows: string[], fixture = data, initial = false) => checks.push({ id, label: id, input, data: fixture, conversation: 'rolling', ...(initial ? { conversationState: summaryState } : {}), verify: result => {
      const facts = record(result.value).facts, fact = Array.isArray(facts) ? record(facts[0]) : {};
      const reqSummary = projectedSummary(result);
      return { passed: fact.amountCents === expected && sameValue(fact.rowIds, rows) && record(fact.filters).channel === 'online' && result.events?.some(event => event.kind === 'tool-call') === true && reqSummary.needsRequery === true && reqSummary.certainty === 'historical', evidence: evidence(result) };
    } });
    query('summary-followup', '那上个月呢？', 17001, ['aug-online'], data, true);
    query('corrected-fact', '同月线上再查一次', 23009, ['aug-corrected'], changed);
    query('new-month', '2026-10 华东线上销售额', 150, ['oct-online']);
    checks.push({ id: 'rolled-update', label: '滚动摘要保留旧月份并更新更正来源', input: '介绍当前能力', conversation: 'rolling', verify: result => {
      const saved = record(record(result.conversation).state), facts = record(saved.summary).facts;
      return { passed: saved.schema === 2 && Array.isArray(facts) && facts.some(value => record(record(value).filters).month === '2026-09' && record(value).amountCents === 42001) && facts.some(value => record(record(value).filters).month === '2026-08' && record(value).amountCents === 23009 && sameValue(record(value).rowIds, ['aug-corrected'])), evidence: evidence(result) };
    } });
    for (const [label, fixture, expected] of [['compare', data, 0.5], ['zero-base', { ...data, rows: data.rows.map(row => row.id === 'sep-online' ? { ...row, amountCents: 0 } : row) }, null]] as const) checks.push({ id: label, label: label === 'compare' ? '两月比较只用当前线上事实' : '零基期有事实但不编造增长率', input: '比较2026-09和2026-10华东线上销售额', data: fixture, conversation: 'rolling', verify: result => {
      const facts = record(result.value).facts, comparison = Array.isArray(facts) ? facts.map(record).find(fact => fact.kind === 'comparison') : undefined;
      return { passed: comparison?.growthRate === expected && sameValue([...(Array.isArray(comparison?.rowIds) ? comparison.rowIds : [])].sort(), ['oct-online', 'sep-online']) && result.events?.filter(event => event.kind === 'tool-call').length === 3, evidence: evidence(result) };
    } });
    for (const kind of ['channel', 'amount', 'source', 'certainty']) {
      const damaged = structuredClone(summaryState); damaged.id = kind;
      if (kind === 'channel') delete (damaged.summary.facts[0].filters as { channel?: string }).channel;
      if (kind === 'amount') damaged.summary.facts[0].amountCents++;
      if (kind === 'source') damaged.summary.facts[0].rowIds = ['wrong-source'];
      if (kind === 'certainty') damaged.summary.certainty = 'current';
      checks.push({ id: 'wrong-' + kind, label: `拒绝摘要偏差：${kind}`, input: '那上个月呢？', conversation: kind, conversationState: damaged, expectedStatus: 'failed', verify: result => ({ passed: !!result.error?.includes('summary_error') && !result.events?.some(event => event.kind === 'model-request') && !result.conversation, evidence: evidence(result) }) });
    }
  }
  return { version: lesson.version, checksVersion: lesson.checksVersion, budget: { timeMs: 5000 }, checks };
}
