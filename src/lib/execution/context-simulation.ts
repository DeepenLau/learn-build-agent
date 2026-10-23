import type { ModelRequest, ModelResponse } from './types';

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const monthPattern = /^\d{4}-(?:0[1-9]|1[0-2])$/;

// These bounded phrases belong to the simulator; real requests retain the original history and question.
export function prepareContextSimulation(request: ModelRequest): { request: ModelRequest; response?: ModelResponse } {
  if (!Array.isArray(request.input)) return { request };
  const items = request.input.map(record);
  const latest = items.findLastIndex(item => item.role === 'user');
  if (latest < 0) return { request };
  const question = String(items[latest].content ?? '');
  const current = items.slice(latest);
  if (question.trim().startsWith('{')) return { request: { ...request, input: question } };
  const region = ['华东', '华南', '华北'].find(value => question.includes(value));
  const month = question.match(/\b\d{4}-(?:0[1-9]|1[0-2])\b/)?.[0];
  if (question === '介绍当前能力' || month && !/那|同地区|同渠道/.test(question)) return { request: { ...request, input: current } };
  const channel = question.includes('线下') ? 'offline' : question.includes('线上') ? 'online' : undefined;
  if (!month && !region && !channel && !question.includes('上个月') && !question.includes('同月')) return { request: { ...request, input: current } };
  const previousStart = items.slice(0, latest).findLastIndex(item => item.role === 'user');
  const previous = items.slice(Math.max(previousStart, 0), latest);
  const anchors = previous.filter(item => item.type === 'function_call_output').flatMap(item => {
    const calls = previous.filter(call => call.type === 'function_call' && call.call_id === item.call_id && ['query_sales','analyze_sales','repair_analysis'].includes(String(call.name)));
    if (calls.length !== 1) return [];
    try {
      const result = record(JSON.parse(String(item.output)));
      const fact = record(result.fact), filters = record(fact.filters);
      if (result.ok !== true || !monthPattern.test(String(filters.month)) || filters.region !== undefined && !['华东', '华南', '华北'].includes(String(filters.region)) || filters.channel !== undefined && !['online', 'offline'].includes(String(filters.channel))) return [];
      return [{ month: String(filters.month), region: filters.region === undefined ? undefined : String(filters.region), channel: filters.channel === undefined ? undefined : String(filters.channel) }];
    } catch { return []; }
  });
  // Summary is historical data only. The simulator uses its scope to issue a fresh query.
  if (!anchors.length && !previous.some(item => item.type === 'function_call_output')) {
    for (const item of items.slice(0, latest)) {
      if (item.role !== 'assistant' || typeof item.content !== 'string') continue;
      try {
        const summary = record(JSON.parse(item.content)), scope = record(summary.anchor);
        if (summary.kind !== 'context_summary' || summary.needsRequery !== true || summary.certainty !== 'historical' || !monthPattern.test(String(scope.month))) continue;
        if (scope.region !== undefined && !['华东', '华南', '华北'].includes(String(scope.region)) || scope.channel !== undefined && !['online', 'offline'].includes(String(scope.channel))) continue;
        anchors.push({ month: String(scope.month), region: scope.region === undefined ? undefined : String(scope.region), channel: scope.channel === undefined ? undefined : String(scope.channel) });
      } catch { /* Other assistant messages are not summary data. */ }
    }
  }
  const distinct = new Map(anchors.map(anchor => [JSON.stringify(anchor), anchor]));
  if (distinct.size !== 1) {
    const text = JSON.stringify({ answer: '请先说明本次查询的年月；地区和渠道可以省略。', facts: [], errors: [] });
    return { request, response: { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] } };
  }
  const anchor = [...distinct.values()][0];
  let targetMonth = month ?? anchor.month;
  if (question.includes('上个月')) {
    const date = new Date(targetMonth + '-01T00:00:00Z'); date.setUTCMonth(date.getUTCMonth() - 1);
    targetMonth = date.toISOString().slice(0, 7);
  }
  const targetRegion = region ?? anchor.region ?? '全部地区';
  const targetChannel = channel ?? anchor.channel;
  const resolved = `${question.includes('分析') ? '分析并生成 JSON 产物：' : ''}${targetMonth} ${targetRegion}${targetChannel === 'online' ? ' 线上' : targetChannel === 'offline' ? ' 线下' : ''}销售额是多少？`;
  return { request: { ...request, input: [{ ...current[0], content: resolved }, ...current.slice(1)] } };
}
