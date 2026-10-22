import { makeSalesQueryPlan } from './sales-query-simulation';
import type { ModelRequest, ModelResponse, ProjectScenario } from './types';

export const simulatedAnalysisCode = `export function analyze(data: { dataset: string; filters: unknown; rows: readonly { id: string; region: string; amountCents: number; quantity: number }[] }) {
  console.log('分析记录数', data.rows.length);
  const grouped = new Map<string, { region: string; amountCents: number; rowCount: number; quantity: number; rowIds: string[] }>();
  for (const row of data.rows) {
    const group = grouped.get(row.region) ?? { region: row.region, amountCents: 0, rowCount: 0, quantity: 0, rowIds: [] };
    group.amountCents += row.amountCents; group.rowCount += 1; group.quantity += row.quantity; group.rowIds.push(row.id);
    grouped.set(row.region, group);
  }
  const groups = [...grouped.values()].sort((a,b) => b.amountCents - a.amountCents || (a.region < b.region ? -1 : a.region > b.region ? 1 : 0));
  return { kind: 'regions', status: data.rows.length ? 'found' : 'empty', amountCents: data.rows.length ? groups.reduce((sum,g) => sum + g.amountCents, 0) : null,
    rowCount: data.rows.length, quantity: groups.reduce((sum,g) => sum + g.quantity, 0), groups,
    rowIds: data.rows.map(row => row.id), filters: data.filters, dataset: data.dataset, unit: '分' };
}`;
export const analysisScenarios = ['analysis-wrong-amount','analysis-wrong-quantity','analysis-wrong-source','analysis-missing-field','analysis-log','analysis-compile','analysis-runtime','analysis-cpu','analysis-memory','analysis-output','analysis-network','analysis-file','analysis-secret','analysis-pending','analysis-invalid-args'] as const;
export function analysisCodeFor(scenario: ProjectScenario) {
  const faults: Partial<Record<ProjectScenario, string>> = {
    'analysis-compile': 'export function analyze(data) {\n  return (;\n}',
    'analysis-runtime': 'export function analyze(data) {\n  throw new Error("analysis_calculation_failed");\n}',
    'analysis-cpu': 'export function analyze() { while (true) {} }',
    'analysis-memory': 'export function analyze() { const values = []; while (true) values.push(new Array(10000).fill("memory")); }',
    'analysis-output': 'export function analyze() { console.log("x".repeat(20000)); return {}; }',
    'analysis-network': 'export async function analyze() { return await fetch("http://127.0.0.1:1/private"); }',
    'analysis-file': 'import { readFileSync } from "node:fs"; export function analyze() { return readFileSync("../.env", "utf8"); }',
    'analysis-secret': 'export function analyze() { return Function("return process.env.ANALYSIS_TEST_SECRET")(); }',
    'analysis-pending': 'export function analyze() { return new Promise(() => {}); }',
  };
  if (faults[scenario]) return faults[scenario]!;
  let code = simulatedAnalysisCode;
  if (scenario === 'analysis-wrong-amount') code = code.replace('sum + g.amountCents', 'sum + g.amountCents + 1');
  if (scenario === 'analysis-wrong-quantity') code = code.replace('quantity: groups.reduce((sum,g) => sum + g.quantity, 0)', 'quantity: data.rows.length + 1');
  if (scenario === 'analysis-wrong-source') code = code.replace('rowIds: data.rows.map(row => row.id)', 'rowIds: ["invented"]');
  if (scenario === 'analysis-missing-field') code = code.replace("unit: '分'", "currency: '分'");
  if (scenario === 'analysis-log') code = code.replace("console.log('分析记录数', data.rows.length);", "console.error('这是一条日志');");
  return code;
}

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
export function simulateAnalysisResponse(request: ModelRequest, scenario: ProjectScenario): ModelResponse | undefined {
  if (!request.tools?.some(tool => record(tool).name === 'analyze_sales')) return;
  const items = Array.isArray(request.input) ? request.input.map(record) : [{ role: 'user', content: request.input }];
  const latest = items.findLastIndex(item => item.role === 'user');
  const question = String(items[latest]?.content ?? '');
  if (!question.includes('分析')) return;
  const receipts = items.slice(latest + 1).filter(item => item.type === 'function_call_output');
  if (!receipts.length) {
    const plan = makeSalesQueryPlan(question, request.tools);
    const query = plan.find(call => call.name === 'query_sales');
    if (!query) return;
    return { output_text: '生成受限分析片段，执行后核对实际产物。', output: [{ type: 'function_call', call_id: 'analysis_call', name: 'analyze_sales', arguments: JSON.stringify({ filters: scenario === 'analysis-invalid-args' ? { ...query.args, month: '2026-13', path: '../private' } : query.args, code: analysisCodeFor(scenario) }) }] };
  }
  const results = receipts.map(item => ({ callId: String(item.call_id), result: record(JSON.parse(String(item.output))) }));
  const text = JSON.stringify({ answer: results.every(item => item.result.ok === true) ? '已执行受限分析，产物事实与允许记录一致。' : '分析未通过，请查看原始失败证据。', facts: results.flatMap(item => item.result.ok === true ? [item.result.fact] : []), errors: results.flatMap(item => item.result.ok === true ? [] : [{ callId: item.callId, code: item.result.code }]) });
  return { output_text: text, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] }] };
}
