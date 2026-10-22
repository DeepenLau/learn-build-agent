import type { BehaviorCheck, CheckPlan } from '../execution/check';
import type { ModelRequest, ModelResponse, ProjectScenario, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';

const record = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const same = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const left = Object.keys(a).sort(), right = Object.keys(b).sort();
  return JSON.stringify(left) === JSON.stringify(right) && left.every(key => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
};
const row = (id: string, amountCents: number, region = '华南', month = '2026-10') => ({ id, amountCents, region, month, channel: 'online', product: 'A', quantity: 1 });
const data = { dataset: 'check-sales-v2', rows: [row('south-a', 12345), row('south-b', 0), row('north-other', 99000, '华北'), row('month-other', 88000, '华南', '2026-09')] };
const fact = { status: 'found', amountCents: 12345, rowIds: ['south-a', 'south-b'], filters: { month: '2026-10', region: '华南' }, dataset: data.dataset, unit: '分' };
const evidence = (result: SandboxResult) => `${result.status}；${result.events?.filter(event => event.kind === 'model-request').length ?? 0} 次模型请求；${result.events?.filter(event => event.kind === 'tool-call').length ?? 0} 次工具执行；${result.error ?? JSON.stringify(result.value)}`;

function verify(result: SandboxResult, rule: BehaviorCheck, phase: ProjectLesson['check']) {
  const events = result.events ?? [], requests = events.filter(event => event.kind === 'model-request');
  const response = events.find(event => event.kind === 'model-response' && event.callId === requests[0]?.callId)?.output as ModelResponse | undefined;
  const sent = requests[0]?.input as ModelRequest | undefined;
  const call = response?.output.find(item => item.type === 'function_call');
  const callId = call?.call_id;
  if (!sent || !call || sent.input !== rule.input || !sent.stream) return false;
  const tool = record(sent.tools?.find(tool => record(tool).name === 'query_sales'));
  const parameters = record(tool.parameters), properties = record(parameters.properties);
  const month = record(properties.month), region = record(properties.region);
  if (tool.type !== 'function' || typeof tool.description !== 'string' || !tool.description.trim() || parameters.type !== 'object' || parameters.additionalProperties !== false || !Array.isArray(parameters.required) || !parameters.required.includes('month') || month.type !== 'string' || region.type !== 'string' || !same([...(Array.isArray(region.enum) ? region.enum : [])].sort(), ['华东', '华北', '华南'].sort())) return false;
  try {
    if (typeof month.pattern !== 'string' || !new RegExp(month.pattern).test('2026-01') || new RegExp(month.pattern).test('2026-13')) return false;
  } catch { return false; }
  const deltas = events.filter(event => event.kind === 'text-delta' && event.callId === requests[0].callId);
  if (deltas.length < 2 || deltas.map(event => event.output).join('') !== response?.output_text) return false;
  if (phase === 'tool-description') return requests.length === 1 && same(record(result.value).decision, call) && !events.some(event => event.kind === 'tool-call');
  if (phase === 'tool-validation') {
    const decision = record(record(result.value).decision);
    return requests.length === 1 && same(decision.call, call) && (rule.expected ? decision.error === rule.expected : same(decision.args, JSON.parse(String(call.arguments)))) && !events.some(event => event.kind === 'tool-call');
  }
  const expected = record(rule.expected), valid = expected.ok === true;
  const tools = events.filter(event => event.kind === 'tool-call');
  if (typeof expected.code === 'string' && expected.code !== 'data_unavailable') {
    if (tools.length) return false;
  } else {
    if (tools.length !== 1 || tools[0].callId !== callId || !same(tools[0].input, { month: '2026-10', region: '华南' })) return false;
    const returned = events.find(event => event.operationId === tools[0].operationId && event.kind === (valid ? 'tool-result' : 'error'));
    if (!returned || returned.callId !== callId || valid && !same(returned.output, expected.fact)) return false;
  }
  if (phase === 'tool-execution') return requests.length === 1 && same(record(result.value).receipt, { callId, result: rule.expected });
  const feedback = (requests[1]?.input as ModelRequest | undefined)?.input;
  if (requests.length !== 2 || !Array.isArray(feedback) || !response!.output.every(item => feedback.some(actual => same(actual, item)))) return false;
  const receipts = feedback.map(record).filter(item => item.type === 'function_call_output');
  if (receipts.length !== 1 || receipts[0].call_id !== callId || !same(JSON.parse(String(receipts[0].output)), rule.expected)) return false;
  const output = record(result.value);
  return typeof output.answer === 'string' && !!output.answer.trim() && same(output.facts, valid ? [expected.fact] : []) && same(output.errors, valid ? [] : [{ callId, code: expected.code }]);
}
export function salesCheckPlan(lesson: ProjectLesson): CheckPlan {
  const early = lesson.check === 'tool-description' || lesson.check === 'tool-validation';
  const checks: BehaviorCheck[] = [
    { id: 'changed-data', label: '替换地区、金额与来源记录', scenario: 'tool-changed-id', expected: early ? undefined : { ok: true, fact } },
  ];
  if (lesson.check !== 'tool-description') {
    for (const [scenario, code, label] of [
      ['tool-unknown', 'unknown_tool', '未知工具不执行'], ['tool-prototype', 'unknown_tool', '原型名称不执行'],
      ['tool-bad-json', 'invalid_json', '坏 JSON 参数不执行'], ['tool-missing-month', 'invalid_arguments', '缺月份不执行'],
      ['tool-bad-month', 'invalid_arguments', '13 月不执行'], ['tool-bad-region', 'invalid_arguments', '范围外地区不执行'],
      ['tool-extra-args', 'invalid_arguments', '额外参数不执行'],
    ] as const) checks.push({ id: scenario, label, scenario, expected: early ? code : { ok: false, code } });
  }
  if (!early) checks.push(
    { id: 'zero', label: '有来源的零金额', data: { ...data, rows: [row('zero', 0)] }, expected: { ok: true, fact: { ...fact, amountCents: 0, rowIds: ['zero'] } } },
    { id: 'empty', label: '合法空集保留范围', data: { ...data, rows: [] }, expected: { ok: true, fact: { ...fact, status: 'empty', amountCents: null, rowIds: [] } } },
    { id: 'read-failure', label: '读取失败不伪装为空集', data: { ...data, readError: true }, expected: { ok: false, code: 'data_unavailable' } },
    { id: 'invalid-data', label: '显式坏数据不退回默认夹具', data: null, expected: { ok: false, code: 'data_unavailable' } },
  );
  const completed = checks.map(rule => ({ ...rule, input: '2026-10 华南销售额是多少？', ...(Object.hasOwn(rule, 'data') ? {} : { data }), verify: (result: SandboxResult, captured: BehaviorCheck) => ({ passed: verify(result, captured, lesson.check), evidence: evidence(result) }) }));
  const failures: BehaviorCheck[] = ['', '数'.repeat(6000)].map((input, index) => ({ id: `input-${index}`, label: index ? '预算不足时不派发' : '空输入不派发', input, data, expectedStatus: 'failed', verify: result => ({ passed: !result.events?.some(event => event.kind === 'model-request'), evidence: evidence(result) }) }));
  if (lesson.check === 'tool-feedback') for (const [scenario, code] of [['tool-wrong-fact', 'grounding_error'], ['tool-bad-final', 'parse_error']] as const) failures.push({ id: scenario, label: scenario === 'tool-wrong-fact' ? '终答改写事实时失败' : '终答坏 JSON 时失败', input: '2026-10 华南销售额是多少？', data, scenario: scenario as ProjectScenario, expectedStatus: 'failed', verify: result => ({ passed: result.events?.filter(event => event.kind === 'model-response').length === 2 && !!result.error?.includes(code), evidence: evidence(result) }) });
  return { version: lesson.version, checksVersion: lesson.checksVersion, budget: { timeMs: 5000 }, checks: [...completed, ...failures] };
}
