import { analysisRepairCheckPlan } from './analysis-repair-checks';
import {queryCacheCheckPlan} from './query-cache-checks';
import { analysisCheckPlan } from './analysis-checks';
import {mcpHttpCheckPlan} from './mcp-http-checks';
import { contextBudgetCheckPlan } from './context-budget-checks';
import { mcpCheckPlan } from './mcp-checks';
import { salesQueryCheckPlan } from './sales-query-checks';
import { loopCheckPlan } from './loop-checks';
import { contextCheckPlan } from './context-checks';
import { salesCheckPlan } from './sales-checks';
import type { BehaviorCheck, CheckPlan } from '../execution/check';
import type { ModelRequest, ModelResponse, ProjectScenario, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
import { modelFailureChecks } from './model-checks';

function modelEvidence(result: SandboxResult, input: unknown, streaming: boolean) {
  const requests = result.events?.filter(event => event.kind === 'model-request') ?? [];
  const sent = requests[0]?.input as ModelRequest | undefined;
  const response = result.events?.find(event => event.kind === 'model-response' && event.callId === requests[0]?.callId)?.output as ModelResponse | undefined;
  if (requests.length !== 1 || !sent || sent.input !== input || !Number.isInteger(sent.max_output_tokens) || sent.max_output_tokens! <= 0 || sent.max_output_tokens! > 512 || typeof response?.output_text !== 'string') return;
  if (streaming) {
    const deltas = result.events?.filter(event => event.kind === 'text-delta' && event.callId === requests[0].callId) ?? [];
    if (!sent.stream || deltas.length < 2 || deltas.map(event => String(event.output)).join('') !== response.output_text) return;
  }
  return { request: sent, response };
}
function evidence(result: SandboxResult) {
  return `${result.status}；${result.events?.filter(event => event.kind === 'model-request').length ?? 0} 次实际模型请求；${result.error ?? JSON.stringify(result.value) ?? '未返回结果'}`;
}
function sameSummary(value: unknown, expected: unknown) {
  if (!value || !expected || typeof value !== 'object' || typeof expected !== 'object' || Array.isArray(value)) return false;
  const actual = value as Record<string, unknown>, wanted = expected as Record<string, unknown>;
  return Object.keys(actual).length === 3 && ['region', 'amountCents', 'source'].every(key => actual[key] === wanted[key]);
}

export function projectCheckPlan(lesson: ProjectLesson): CheckPlan {
  if (lesson.check.startsWith('repair-')) return analysisRepairCheckPlan(lesson);
  if(lesson.check.startsWith('cache-')) return queryCacheCheckPlan(lesson);
  if (lesson.check.startsWith('analysis-')) return analysisCheckPlan(lesson);
  if (lesson.check.startsWith('mcp-http-')) return mcpHttpCheckPlan(lesson);
  if (lesson.check.startsWith('mcp-')) return mcpCheckPlan(lesson);
  if (lesson.check.startsWith('sales-')) return salesQueryCheckPlan(lesson);
  if (lesson.check.startsWith('loop-')) return loopCheckPlan(lesson);
  if (['context-fixed', 'context-window', 'context-compact', 'context-summary', 'context-summary-validation', 'context-summary-challenge'].includes(lesson.check)) return contextBudgetCheckPlan(lesson);
  if (lesson.check.startsWith('context-')) return contextCheckPlan(lesson);
  if (lesson.check.startsWith('tool-')) return salesCheckPlan(lesson);
  if (lesson.check === 'model-errors') return { version: lesson.version, checksVersion: lesson.checksVersion, budget: { timeMs: 5000 }, checks: modelFailureChecks(lesson) };
  const structured = lesson.check === 'json' || lesson.check === 'fields';
  const streaming = !['request', 'instructions'].includes(lesson.check);
  const instructions = lesson.check === 'instructions';
  const checks: BehaviorCheck[] = structured ? [
    { id: 'changed-response', label: '使用替换后的模型响应', data: '{"region":"华南","amountCents":47000,"source":"south-02"}', scenario: 'structured-alternate', expected: { region: '东北', amountCents: 72000, source: 'response-72' } },
    { id: 'zero-value', label: '零金额与新来源正常返回', data: '{"region":"华北","amountCents":0,"source":"north-zero"}', expected: { region: '华北', amountCents: 0, source: 'north-zero' } },
  ].map(rule => ({ ...rule, verify: (result, captured) => ({ passed: !!modelEvidence(result, captured.data, true) && sameSummary((result.value as { answer?: unknown } | undefined)?.answer, captured.expected), evidence: evidence(result) }) })) : [
    { id: 'changed-input', label: '使用新的地区与金额', data: '华南 2026-02：47000 分，来源 south-02。' },
    { id: 'zero-value', label: '使用零金额与新来源', data: '华北 2026-03：0 分，来源 north-03。' },
  ].map(rule => ({ ...rule, verify: (result, captured) => {
    const received = modelEvidence(result, captured.data, streaming);
    return { passed: !!received && (result.value as { answer?: unknown } | undefined)?.answer === received.response.output_text && (!instructions || typeof received.request.instructions === 'string' && !!received.request.instructions.trim()), evidence: evidence(result) };
  } }));

  if (structured) {
    const failures: { scenario: ProjectScenario; kind: string; label: string }[] = [
      { scenario: 'structured-bad-json', kind: 'parse_error', label: '坏 JSON 保留为解码失败' },
      ...(lesson.check === 'json' ? [] : [
        { scenario: 'structured-negative' as const, kind: 'schema_error', label: '拒绝负数金额' },
        { scenario: 'structured-string' as const, kind: 'schema_error', label: '拒绝字符串金额' },
        { scenario: 'structured-missing' as const, kind: 'schema_error', label: '拒绝缺少来源' },
        { scenario: 'structured-decimal' as const, kind: 'schema_error', label: '拒绝小数金额' },
        { scenario: 'structured-empty' as const, kind: 'schema_error', label: '拒绝空来源' },
        { scenario: 'structured-unsafe' as const, kind: 'schema_error', label: '拒绝不安全整数' },
      ]),
    ];
    for (const failure of failures) checks.push({ id: failure.scenario, label: failure.label, data: checks[0].data, scenario: failure.scenario, expectedStatus: 'failed', expected: failure.kind,
      verify: (result, captured) => ({ passed: !!modelEvidence(result, captured.data, true) && !!result.error?.includes(String(captured.expected)) && !result.events?.some(event => event.kind === 'final'), evidence: evidence(result) }) });
  }
  for (const [id, data, label] of [
    ['empty-input', '   ', '空输入不派发模型请求'],
    ...(['budget', 'json', 'fields'].includes(lesson.check) ? [['full-context', '数'.repeat(700), '上下文不足时不派发']] : []),
  ]) checks.push({ id, label, data, expectedStatus: 'failed', verify: result => ({ passed: !result.events?.some(event => event.kind === 'model-request'), evidence: evidence(result) }) });

  if (streaming) {
    const input = structured ? '{"region":"华东","amountCents":32000,"source":"row-01"}' : '核对中断时保留的销售摘要。';
    if (lesson.check !== 'streaming') for (const scenario of ['stream-start-failure', 'stream-interrupted'] as const) checks.push({
      id: scenario, label: scenario === 'stream-start-failure' ? '首片段前失败' : '断流保留部分输出', data: input, scenario, expectedStatus: 'failed',
      verify: (result, captured) => {
        const before = captured.scenario === 'stream-start-failure';
        const count = result.events?.filter(event => event.kind === 'text-delta').length ?? 0;
        return { passed: count === (before ? 0 : 2) && !result.events?.some(event => event.kind === 'model-response' || event.kind === 'final') && !!result.error?.includes(before ? 'stream_start_failed' : 'stream_interrupted'), evidence: `${evidence(result)}；收到 ${count} 个片段。` };
      },
    });
    checks.push({ id: 'planned-stop', label: '本项主动停止后保留片段', data: input, expectedStatus: 'stopped', stopAfterDelta: true,
      verify: result => ({ passed: !!result.outputText && !result.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), evidence: `本项按规则主动停止；${result.status}；保留 ${result.outputText?.length ?? 0} 个字符。` }) });
  }
  return { version: lesson.version, checksVersion: lesson.checksVersion, budget: { timeMs: 5000 }, checks };
}
