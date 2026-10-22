import type { FunctionCall, ModelRequest, ModelResponse, ProjectScenario } from './types';

const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const scope = (value: Record<string, unknown>) => JSON.stringify([value.month, value.region ?? null]);

// This fixture derives pending scopes from the request and paired receipts, never from course records or a response queue.
export function simulateSalesResponse(request: ModelRequest, scenario: ProjectScenario): ModelResponse {
  const items = (Array.isArray(request.input) ? request.input : [{ role: 'user', content: request.input }]).map(record);
  const question = String(items.find(item => item.role === 'user')?.content ?? '');
  if (question === '介绍当前能力') {
    const text = JSON.stringify({ answer: '可以查询指定月份和地区的课程销售记录；本次没有查询数据。', facts: [], errors: [] });
    return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
  }
  if (scenario === 'loop-empty') return { output_text: '   ', output: [{ type: 'reasoning', id: 'empty-decision', summary: [] }] };
  const month = question.match(/\b\d{4}-(?:0[1-9]|1[0-2])\b/)?.[0];
  const regions = ['华东', '华南', '华北'].filter(value => question.includes(value));
  if (!month || (!regions.length && !question.includes('全部地区'))) throw new Error('simulation_scope：销售模拟只支持一个 YYYY-MM 加华东、华南、华北或全部地区');
  if (!request.tools?.some(tool => record(tool).name === 'query_sales')) throw new Error('simulation_scope：缺少 query_sales 描述');
  const targets = question.includes('全部地区') ? [{ month }] : regions.map(region => ({ month, region }));
  const receipts = items.filter(item => item.type === 'function_call_output');
  const calls = items.filter(item => item.type === 'function_call');
  if (calls.length !== receipts.length || new Set(calls.map(call => call.call_id)).size !== calls.length || new Set(receipts.map(receipt => receipt.call_id)).size !== receipts.length) throw new Error('simulation_feedback：调用与回执未完整且唯一地配对');
  const facts: unknown[] = [], errors: unknown[] = [], completed = new Set<string>();
  for (const receipt of receipts) {
    const call = calls.find(call => call.call_id === receipt.call_id);
    if (!call) throw new Error('simulation_feedback：回执没有原始调用');
    const result = record(JSON.parse(String(receipt.output)));
    if (result.ok === true) facts.push(result.fact);
    else if (result.ok === false && typeof result.code === 'string') errors.push({ callId: receipt.call_id, code: result.code });
    else throw new Error('simulation_feedback：无法读取工具回执');
    try { completed.add(scope(record(JSON.parse(String(call.arguments))))); } catch { /* The single-call invalid-JSON lesson ends with its paired failure receipt. */ }
  }
  let pending = targets.filter(target => !completed.has(scope(target)));
  if (receipts.length && scenario.startsWith('tool-')) pending = [];
  if (scenario === 'loop-no-final') pending = targets.slice(0, 1);
  if (!pending.length) {
    const answer = errors.length ? facts.length ? '部分查询失败，已取得的事实保留。' : '当前查询失败，请查看失败回执。' : facts.every(fact => record(fact).status === 'empty') ? '该范围没有销售记录。' : '已按工具记录核对销售额，金额单位为分。';
    if (scenario === 'tool-wrong-fact' && facts.length) facts[0] = { ...record(facts[0]), amountCents: 1 };
    const text = scenario === 'tool-bad-final' ? '{"answer":' : JSON.stringify({ answer, facts, errors });
    return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
  }
  if (scenario === 'loop-many-tools' && !receipts.length) pending = Array.from({ length: 5 }, () => targets[0]);
  if (scenario === 'loop-reversed') pending.reverse();
  if (scenario === 'loop-sequential' || scenario === 'loop-reused-id') pending = pending.slice(0, 1);
  const nextCalls: FunctionCall[] = pending.map((target, index) => {
    const region = 'region' in target ? target.region : undefined;
    const call: FunctionCall = { type: 'function_call', name: 'query_sales', call_id: scenario === 'tool-changed-id' && targets.length === 1 ? 'changed_call_73' : `sales_${month.replace('-', '_')}_${region ?? 'all'}`.replace(/华东/g, 'east').replace(/华南/g, 'south').replace(/华北/g, 'north'), arguments: JSON.stringify(target) };
    if (scenario === 'loop-many-tools') call.call_id += `_item_${index}`;
    if (scenario === 'loop-no-final') call.call_id += `_repeat_${calls.length}`;
    if (scenario === 'tool-unknown') call.name = 'missing_tool';
    if (scenario === 'tool-prototype') call.name = 'constructor';
    if (scenario === 'tool-bad-json') call.arguments = '{';
    if (scenario === 'tool-missing-month') call.arguments = JSON.stringify({ region });
    if (scenario === 'tool-bad-month') call.arguments = '{"month":"2026-13"}';
    if (scenario === 'tool-bad-region') call.arguments = JSON.stringify({ month, region: '其它地区' });
    if (scenario === 'tool-extra-args') call.arguments = JSON.stringify({ month, region, execute: 'write' });
    return call;
  });
  if (scenario === 'loop-duplicate-id') { if (nextCalls.length === 1) nextCalls.push({ ...nextCalls[0] }); nextCalls[1].call_id = nextCalls[0].call_id; }
  if (scenario === 'loop-reused-id' && calls.length) nextCalls[0].call_id = String(calls[0].call_id);
  const text = '准备读取课程销售记录。';
  return { output_text: text, output: [
    { type: 'reasoning', id: `sales-context-${calls.length}`, summary: [] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }, ...nextCalls,
  ] };
}
