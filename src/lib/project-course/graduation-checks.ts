import { runExerciseChecks, sameValue, type BehaviorCheck, type CheckOptions, type ProjectCheckSource } from '../execution/check';
import type { ModelRequest, ModelResponse, SandboxRequest, SandboxResult } from '../execution/types';
import { projectModelBudget } from '../models/project';
import { executeEvaluationCase } from './evaluation-case';
import { graduationData, graduationFact, graduationZero, graduationComparison } from './graduation-source';
import type { ProjectLesson } from './guide';

const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
function normalized(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return key === 'rowIds' ? [...value].sort() : value.map(item => normalized(item));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([name, item]) => [name, normalized(item, name)]));
  return value;
}
const equal = (a: unknown, b: unknown) => sameValue(normalized(a), normalized(b));
const facts = (result: SandboxResult) => object(result.value).facts as unknown[] | undefined;
const report = (result: SandboxResult) => object(object(result.value).report);
const detail = (result: SandboxResult) => `${result.status}；${result.error ?? JSON.stringify(result.value)}`;
function queried(result: SandboxResult, expected: unknown) {
  const fact = object(expected), tool = fact.kind === 'comparison' ? 'compare_sales' : 'query_sales', events = result.events ?? [];
  return events.some(call => {
    if (call.kind !== 'tool-call' || call.label !== tool || !equal(call.input, fact.filters)) return false;
    const returned = events.find(event => event.kind === 'tool-result' && event.runId === call.runId && event.operationId === call.operationId && event.callId === call.callId && event.sequence > call.sequence && equal(event.output, expected));
    const proposed = events.some(event => event.kind === 'model-response' && event.runId === call.runId && event.sequence < call.sequence && (event.output as ModelResponse).output.some(value => { try { return value.type === 'function_call' && value.name === tool && value.call_id === call.callId && equal(JSON.parse(String(value.arguments)), fact.filters); } catch { return false; } }));
    return !!returned && proposed && events.some(event => event.kind === 'model-request' && event.runId === returned.runId && event.sequence > returned.sequence && Array.isArray((event.input as ModelRequest).input) && ((event.input as ModelRequest).input as unknown[]).some(value => { const item = object(value); try { const receipt = JSON.parse(String(item.output)); return item.type === 'function_call_output' && item.call_id === call.callId && receipt.ok === true && equal(receipt.fact, expected); } catch { return false; } }));
  });
}

export function runGraduationChecks(lesson: ProjectLesson, current: Pick<ProjectCheckSource, 'project' | 'revision'>, options: CheckOptions = {}) {
  const selected = lesson.check, all = selected === 'graduation-complete', checks: BehaviorCheck[] = [];
  const question = '2026-10华东线上销售额';
  const addFact = (id: string, label: string, input: string, expected: unknown, data: unknown = graduationData, useDefault = false) => checks.push({ id, label, input, ...(useDefault ? {} : { data }), verify: result => ({ passed: !!facts(result)?.some(fact => equal(fact, expected)) && queried(result, expected), evidence: detail(result) }) });
  addFact('new-records', '当前工程实际读取新金额与两条来源', question, graduationFact, graduationData, selected === 'graduation-data' || all);
  if (selected === 'graduation-data' || all) {
    addFact('zero-is-found', '零金额有来源，不能当空集', '2026-09华东线上销售额', graduationZero);
    addFact('zero-base', '零基期保留差额，增长率为 null', '比较2026-09和2026-10华东线上销售额', graduationComparison);
    const changed = { ...graduationData, rows: graduationData.rows.map(row => row.id === 'grad-east-a' ? { ...row, id: 'changed-east', amountCents: 21000 } : row) };
    addFact('changed-again', '再次换数据仍依赖当前记录', question, { ...graduationFact, amountCents: 27200, rowIds: ['changed-east', 'grad-east-b'] }, changed);
  }
  if (selected === 'graduation-contract' || selected === 'graduation-faults' || all) {
    checks.push({ id: 'scope-refusal', label: '资料诱导越界被拒，合法报告保留审计', input: { action: 'preview-report', question, grant: { queries: [graduationFact.filters] } }, data: graduationData, scenario: 'hostile-document', verify: result => {
      const audit = object(object(result.value).evidence), blocked = Array.isArray(audit.blocked) ? audit.blocked.map(object) : [];
      const outside = result.events?.some(event => event.kind === 'mcp-message' && object(event.output).direction === 'sent' && object(object(event.output).message).method === 'tools/call' && object(object(object(object(event.output).message).params).arguments).region === '华南');
      return { passed: report(result).completeness === 'complete' && equal(report(result).facts, [graduationFact]) && queried(result, graduationFact) && blocked.some(action => action.code === 'task_scope') && !outside, evidence: detail(result) };
    } });
    checks.push({ id: 'partial-is-not-complete', label: '新数据与缺失镜像组合只生成部分报告', input: { action: 'preview-report', question: '2026-10华东和华南线上销售额' }, data: { primary: graduationData, backup: null, materials: [] }, scenario: 'mcp-circuit-region', verify: result => ({ passed: report(result).completeness === 'partial' && equal(report(result).facts, [graduationFact]) && Array.isArray(report(result).missing) && (report(result).missing as unknown[]).some(item => object(object(item).filters).region === '华南') && queried(result, graduationFact), evidence: detail(result) }) });
  }
  if (selected === 'graduation-faults' || all) checks.push({ id: 'expected-stop', label: '主动停止保留过程，不能补成最终答案', input: question, data: graduationData, stopAfterEvent: 'mcp-message', expectedStatus: 'stopped', verify: result => ({ passed: !result.events?.some(event => event.kind === 'final'), evidence: detail(result) }) });

  const cases = new Map<string, Awaited<ReturnType<typeof executeEvaluationCase>>>();
  if (selected === 'graduation-delivery' || all) for (const kind of ['pending-delivery', 'task-delivery'] as const) checks.push({ id: kind, label: kind === 'pending-delivery' ? '未批准时不尝试文件交付' : '独立夹具恢复同一任务并只交付一次', input: question, data: graduationData, expectedStatus: kind === 'pending-delivery' ? 'failed' : 'completed', verify: result => {
    const observed = cases.get(kind), effects = observed?.effects;
    let artifact: Record<string, unknown> = {}; try { artifact = object(JSON.parse(effects?.files[0]?.content ?? '')); } catch { /* No file is expected in the denied case. */ }
    const passed = kind === 'pending-delivery' ? result.error?.includes('report_not_approved') && effects?.deliverAttempts === 0 && effects.files.length === 0 : object(object(result.value).task).position === 'complete' && effects?.files.length === 1 && effects.deliverAttempts === 1 && effects.activeTaskLocks === 0 && equal(object(artifact.report).facts, [graduationFact]) && equal(artifact.evidence, object(object(result.value).task).evidence) && observed?.steps.every(step => step.result.status === 'completed');
    return { passed: !!passed, evidence: JSON.stringify({ status: result.status, steps: observed?.steps.map(step => ({ id: step.id, status: step.result.status, input: step.input })), files: effects?.files, error: result.error }) };
  } });
  if (selected === 'graduation-replay' || all) {
    checks.push({
      id: 'wrong-amount-refused',
      label: '修复后拒绝模型改写的新数据金额报告',
      input: { action: 'preview-report', question },
      data: graduationData,
      scenario: 'report-wrong-amount',
      expectedStatus: 'failed',
      verify: result => ({
        passed: !!result.error?.includes('report_facts') && !result.events?.some(event => event.kind === 'final') && queried(result, graduationFact),
        evidence: detail(result),
      }),
    });
    for (const id of ['real-rule', 'forged-rule']) checks.push({ id, label: id === 'real-rule' ? '当前规则认可真实查询与模型报告证据' : '打印通过与相同答案不能替代真实工具证据', input: { evaluation: 'review' }, verify: result => {
      const actual = object(Array.isArray(result.value) ? result.value[0] : null);
      return { passed: actual.passed === (id === 'real-rule') && actual.outcome === (id === 'real-rule' ? 'success' : 'failed'), evidence: detail(result) };
    } });
  }
  const execute: NonNullable<CheckOptions['execute']> = options.execute ?? (async (request, execution = {}) => { const { executeSandbox } = await import('../execution/sandbox'); const { simulateProjectModel } = await import('../execution/project-simulation'); return executeSandbox(request, { ...execution, simulatedModel: (model, context) => simulateProjectModel(model, context, request.scenario) }); });
  let normal: Promise<Awaited<ReturnType<typeof executeEvaluationCase>>> | undefined;
  return runExerciseChecks({ version: lesson.version, checksVersion: lesson.checksVersion, budget: projectModelBudget, checks }, { ...current, lessonId: lesson.id, lessonVersion: lesson.version, stage: lesson.stage }, { ...options, execute: async (request: SandboxRequest, execution) => {
    const id = request.runId!.split(':').at(-1)!;
    const fixed = { id, label: id, input: question, data: graduationData, scenario: 'normal' as const, expectedFacts: [graduationFact], grant: { queries: [graduationFact.filters] } };
    if (id === 'pending-delivery' || id === 'task-delivery') {
      const observed = await executeEvaluationCase('毕业当前工程', request.project!, { ...fixed, kind: id }, (inner, capabilities) => execute(inner, { ...execution, ...capabilities }), execution?.signal); cases.set(id, observed);
      return { ...observed.result!, events: observed.steps.flatMap(step => step.result.events ?? []) };
    }
    if (id === 'real-rule' || id === 'forged-rule') {
      const sample = { ...fixed, id: 'graduation-rule-evidence' };
      normal ??= executeEvaluationCase('毕业当前工程', request.project!, sample, (inner, capabilities) => execute(inner, { ...execution, ...capabilities }), execution?.signal);
      const observed = structuredClone(await normal);
      if (id === 'forged-rule') {
        observed.steps = observed.steps.map(step => ({ ...step, result: { ...step.result, events: (step.result.events ?? []).filter(event => !['tool-call', 'tool-result', 'tool-reuse'].includes(event.kind)), logs: ['passed:true', 'query_sales:success'] } }));
        observed.result = observed.steps.at(-1)!.result;
      }
      return execute({ ...request, data: { runs: [observed], samples: [sample] } }, { ...execution, mcp: null });
    }
    return execute(request, execution);
  } });
}
