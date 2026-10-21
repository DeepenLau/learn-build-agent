import type { ModelRequest, ModelResponse } from './types';

const reply = (output_text: string): ModelResponse => ({ output_text, output: [] });
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

/** A deliberately narrow teaching simulation, not a natural-language model. */
export function simulateIntro(request: ModelRequest): ModelResponse {
  const items = Array.isArray(request.input) ? request.input : [{ role: 'user', content: request.input }];
  const lastUser = items.findLastIndex(item => object(item) && item.role === 'user');
  const question = items[lastUser];
  const match = object(question) && typeof question.content === 'string'
    ? /^(\d{4}-(?:0[1-9]|1[0-2]))\s*(华东|华南|华北)销售额是多少[？?]?$/.exec(question.content.trim())
    : null;
  if (!match) return reply('请按示例提问：2026-10 华东销售额是多少？教学模拟支持修改月份，以及华东、华南、华北三个地区。');
  const [, month, region] = match;
  const feedback = items.slice(lastUser + 1).findLast(item => object(item) && item.type === 'function_call_output');
  if (object(feedback)) {
    const call = items.slice(lastUser + 1).find(item => object(item) && item.type === 'function_call' && item.call_id === feedback.call_id && item.name === 'query_sales');
    if (!call || typeof feedback.output !== 'string') throw new Error('invalid_tool_feedback');
    const result: unknown = JSON.parse(feedback.output);
    if (!object(result) || !Number.isSafeInteger(result.amountCents) || !Array.isArray(result.rowIds) || !result.rowIds.every(id => typeof id === 'string') || result.unit !== '分' || !object(result.filters) || result.filters.month !== month || result.filters.region !== region) {
      throw new Error('invalid_tool_feedback');
    }
    if (!result.rowIds.length) return reply(`课程模拟数据中没有 ${month} ${region}的匹配记录，无法据此判断实际销售额。`);
    return reply(`${month} ${region}销售额为 ${Number(result.amountCents) / 100} 元，依据课程模拟数据中的 ${result.rowIds.join('、')}。`);
  }
  if (!request.tools?.some(tool => object(tool) && tool.type === 'function' && tool.name === 'query_sales')) {
    return reply('当前没有可用的销售查询工具。');
  }
  return { output_text: '', output: [{ type: 'function_call', call_id: 'intro-sales', name: 'query_sales', arguments: JSON.stringify({ month, region }) }] };
}
