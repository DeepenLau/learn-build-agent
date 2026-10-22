import type { FunctionCall, ModelRequest, ModelResponse, ProjectScenario } from './types';

const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

// A bounded request-based fixture. It reads feedback, never the course sales records.
export function simulateSalesResponse(request: ModelRequest, scenario: ProjectScenario): ModelResponse {
  const items = Array.isArray(request.input) ? request.input : [{ role: 'user', content: request.input }];
  const question = String(record(items.find(item => record(item).role === 'user')).content ?? '');
  const month = question.match(/\b\d{4}-(?:0[1-9]|1[0-2])\b/)?.[0];
  const region = ['华东', '华南', '华北'].find(value => question.includes(value));
  if (!month || (!region && !question.includes('全部地区'))) throw new Error('simulation_scope：销售模拟只支持 YYYY-MM 加华东、华南、华北或全部地区');
  if (!request.tools?.some(tool => record(tool).name === 'query_sales')) throw new Error('simulation_scope：缺少 query_sales 描述');
  const receipts = items.map(record).filter(item => item.type === 'function_call_output');
  if (receipts.length) {
    const calls = items.map(record).filter(item => item.type === 'function_call');
    const facts: unknown[] = [], errors: unknown[] = [];
    for (const receipt of receipts) {
      if (calls.filter(call => call.call_id === receipt.call_id).length !== 1) throw new Error('simulation_feedback：回执没有唯一的原始调用');
      const result = record(JSON.parse(String(receipt.output)));
      if (result.ok === true) facts.push(result.fact);
      else if (result.ok === false && typeof result.code === 'string') errors.push({ callId: receipt.call_id, code: result.code });
      else throw new Error('simulation_feedback：无法读取工具回执');
    }
    const answer = errors.length ? '当前查询失败，请查看失败回执。' : facts.every(fact => record(fact).status === 'empty') ? '该范围没有销售记录。' : '已按工具记录核对销售额，金额单位为分。';
    if (scenario === 'tool-wrong-fact' && facts.length) facts[0] = { ...record(facts[0]), amountCents: 1 };
    let text = JSON.stringify({ answer, facts, errors });
    if (scenario === 'tool-bad-final') text = '{"answer":';
    return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
  }
  const call: FunctionCall = { type: 'function_call', name: 'query_sales', call_id: scenario === 'tool-changed-id' ? 'changed_call_73' : `sales_${month.replace('-', '_')}_${region ?? 'all'}`.replace(/华东/g, 'east').replace(/华南/g, 'south').replace(/华北/g, 'north'), arguments: JSON.stringify({ month, ...(region ? { region } : {}) }) };
  if (scenario === 'tool-unknown') call.name = 'missing_tool';
  if (scenario === 'tool-prototype') call.name = 'constructor';
  if (scenario === 'tool-bad-json') call.arguments = '{';
  if (scenario === 'tool-missing-month') call.arguments = JSON.stringify({ region });
  if (scenario === 'tool-bad-month') call.arguments = '{"month":"2026-13"}';
  if (scenario === 'tool-bad-region') call.arguments = JSON.stringify({ month, region: '其它地区' });
  if (scenario === 'tool-extra-args') call.arguments = JSON.stringify({ month, region, execute: 'write' });
  const text = '准备读取课程销售记录。';
  return { output_text: text, output: [
    { type: 'reasoning', id: 'sales-context', summary: [] },
    { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }, call,
  ] };
}
