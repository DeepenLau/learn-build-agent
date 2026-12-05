import type { Exercise, ExerciseCheck } from '../course/types';
import type { ConversationSnapshot, CheckResult, ExecutionBudget, ExecutionOptions, ExecutionStatus, ProjectScenario, ProjectSource, SandboxRequest, SandboxResult, SourceLocation, TraceEvent } from './types';

export type CheckStatus = 'checking' | 'passed' | 'failed' | 'stopped' | 'error';
export interface CheckRow extends CheckResult { state: 'pending' | 'passed' | 'failed' | 'stopped' | 'error'; source?: SourceLocation; evidence?: string; resultStatus?: ExecutionStatus; events?: TraceEvent[]; runId?: string }
export interface ProjectCheckSource { lessonId: string; lessonVersion: string; stage: string; revision: number; project: ProjectSource }
export interface BehaviorCheck extends Omit<ExerciseCheck, 'expected'> { conversation?: string; conversationState?: unknown; input?: unknown; expected?: unknown; expectedStatus?: ExecutionStatus; scenario?: ProjectScenario; stopAfterDelta?: boolean; stopAfterEvent?: TraceEvent['kind']; verify?: (result: SandboxResult, rule: BehaviorCheck) => { passed: boolean; evidence: string } }
export type CheckPlan = Pick<Exercise, 'version' | 'checksVersion'> & Partial<Pick<Exercise, 'data' | 'simulation'>> & { budget?: Partial<ExecutionBudget>; checks: BehaviorCheck[] };
export interface CheckReport {
  code: string;
  snapshot?: ProjectCheckSource & { id: string };
  exerciseVersion: string;
  checksVersion: string;
  mode: 'simulated';
  status: CheckStatus;
  rows: CheckRow[];
  message?: string;
}
export interface CheckOptions {
  execute?: (request: SandboxRequest, options?: ExecutionOptions) => Promise<SandboxResult>;
  signal?: AbortSignal;
  isCancelled?: () => boolean;
  onProgress?: (report: CheckReport) => void;
}

/** Runs each fixture separately; printed messages and guest-declared statuses never grant a pass. */
export async function runExerciseChecks(exercise: CheckPlan, source: string | ProjectCheckSource, options: CheckOptions = {}): Promise<CheckReport> {
  const defaultHasData = Object.hasOwn(exercise, 'data');
  const frozen = { ...structuredClone({ version: exercise.version, checksVersion: exercise.checksVersion, data: exercise.data, budget: exercise.budget, simulation: exercise.simulation }), checks: exercise.checks.map(({ verify, ...rule }) => ({ ...structuredClone(rule), verify })) };
  const cancelled = () => options.signal?.aborted || options.isCancelled?.();
  const code = typeof source === 'string' ? source : '';
  const snapshot = typeof source === 'string' ? undefined : { id: crypto.randomUUID(), lessonId: source.lessonId, lessonVersion: source.lessonVersion, stage: source.stage, revision: source.revision, project: { id: source.project.id, version: source.project.version, entry: source.project.entry, files: structuredClone(source.project.files) } };
  const report: CheckReport = { code, ...(snapshot ? { snapshot } : {}), exerciseVersion: frozen.version, checksVersion: frozen.checksVersion, mode: 'simulated', status: 'checking', rows: frozen.checks.map(rule => ({ id: rule.id, label: rule.label, expected: rule.expected, passed: false, state: 'pending' })) };
  const progress = () => options.onProgress?.(structuredClone(report));
  if (!frozen.checks.length || new Set(frozen.checks.map(rule => rule.id)).size !== frozen.checks.length) return { ...report, status: 'error', message: '本课尚未配置检查规则，不能判定通过。', rows: [{ id: 'missing-checks', label: '课时检查规则不可用', passed: false, state: 'error', error: '未配置检查规则，不能判定通过。' }] };
  const execute = options.execute ?? (async (request: SandboxRequest, execution: ExecutionOptions = {}) => {
    const { executeSandbox } = await import('./sandbox');
    const { simulateProjectModel } = await import('./project-simulation');
    return executeSandbox(request, { ...execution, ...(request.project ? { simulatedModel: (input, context) => simulateProjectModel(input, context, request.scenario) } : {}) });
  });
  const conversations = new Map<string, ConversationSnapshot>();
  progress();
  for (const [index, rule] of frozen.checks.entries()) {
    if (cancelled()) return { ...report, status: 'stopped', message: '已停止检查；未完成的规则不算通过。' };
    try {
      const controller = new AbortController();
      const signal = options.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
      const runId = snapshot ? `${snapshot.id}:${rule.id}` : undefined;
      const previous = rule.conversation ? conversations.get(rule.conversation) : undefined;
      const conversation = rule.conversation ? { id: rule.conversation, revision: previous?.revision ?? 0, state: Object.hasOwn(rule, 'conversationState') ? rule.conversationState : previous?.state ?? null } : undefined;
      const result = await execute({ ...(snapshot ? { project: snapshot.project, ...(Object.hasOwn(rule, 'input') ? { input: rule.input } : {}) } : { code }), ...(Object.hasOwn(rule, 'data') || defaultHasData ? { data: Object.hasOwn(rule, 'data') ? rule.data : frozen.data } : {}), budget: frozen.budget, scenario: rule.scenario, conversation, simulation: rule.simulation ?? frozen.simulation, mode: 'simulated', runId }, { signal, onEvent: event => { if (rule.stopAfterEvent === event.kind || rule.stopAfterDelta && event.kind === 'text-delta') controller.abort(); } });
      if (conversation && result.status === 'completed' && result.conversation?.id === conversation.id && result.conversation.revision === conversation.revision) conversations.set(conversation.id, structuredClone({ ...result.conversation, revision: conversation.revision + 1 }));
      const row = report.rows[index];
      row.actual = result.value;
      row.error = result.error;
      row.source = result.source;
      row.runId = runId ?? result.events?.[0]?.runId; row.resultStatus = result.status;
      // 调用链只给运行面板的轨迹回放用；验收证据按原有格式保存，重新载入后保持一致。
      row.events = (result.events ?? []).map(event => {
        const copy = structuredClone(event);
        delete copy.stack;
        return copy;
      });
      row.evidence = `${result.status}：${result.error ?? JSON.stringify(result.value) ?? '没有返回值'}`;
      if (cancelled()) { row.state = 'stopped'; return { ...report, status: 'stopped', message: '已停止检查；未完成的规则不算通过。' }; }
      if (result.errorKind === 'infrastructure') {
        row.state = 'error';
        return { ...report, status: 'error', message: '检查执行器不可用，请重试；未完成的规则不算通过。' };
      }
      if (result.status === 'stopped' && rule.expectedStatus !== 'stopped') {
        row.state = 'stopped';
        return { ...report, status: 'stopped', message: '已停止检查；未完成的规则不算通过。' };
      }
      const unmet = (rule.events ?? []).filter(requirement => {
        const matches = (result.events ?? []).filter(event => event.kind === requirement.kind && (requirement.label === undefined || event.label === requirement.label) && matchesFields(event.input, requirement.input) && matchesFields(event.output, requirement.output) && (!requirement.inputItems || requirement.inputItems.every(item => {
          const input = event.input as { input?: unknown } | undefined;
          return Array.isArray(input?.input) && input.input.some(actual => matchesFields(actual, item));
        })) && (!requirement.inputTools || requirement.inputTools.every(tool => {
          const input = event.input as { tools?: unknown } | undefined;
          return Array.isArray(input?.tools) && input.tools.some(actual => matchesFields(normalizeSchemaSets(actual), normalizeSchemaSets(tool)));
        })));
        return matches.length < (requirement.min ?? 1) || matches.length > (requirement.max ?? Infinity);
      });
      if (unmet.length && !row.error) row.error = `未观察到要求的行为：${unmet.map(event => `${event.kind}${event.label ? `（${event.label}）` : ''}，匹配次数应为 ${event.min ?? 1}～${event.max ?? '不限'}`).join('；')}`;
      row.source ??= result.events?.find(event => unmet.some(requirement => requirement.kind === event.kind) && event.source)?.source;
      const assertion = rule.verify?.(result, rule);
      if (assertion) row.evidence = assertion.evidence;
      row.passed = result.status === (rule.expectedStatus ?? 'completed') && (assertion ? assertion.passed : sameValue(result.value, rule.expected)) && unmet.length === 0;
      row.state = row.passed ? 'passed' : 'failed';
      if (!row.passed) row.source ??= result.events?.find(event => event.kind === 'model-request' && event.source)?.source;
      progress();
    } catch {
      if (cancelled()) { report.rows[index].state = 'stopped'; return { ...report, status: 'stopped', message: '已停止检查；未完成的规则不算通过。' }; }
      report.rows[index].state = 'error';
      report.rows[index].error = '检查执行器未能完成，请重试。';
      return { ...report, status: 'error', message: '检查异常，无法判定；已有结果保留。' };
    }
  }
  return { ...report, status: cancelled() ? 'stopped' : report.rows.every(row => row.state === 'passed' && row.passed) ? 'passed' : 'failed' };
}

// JSON Schema required/enum are sets; other arrays (including trace inputs) remain ordered.
function normalizeSchemaSets(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) {
    const items = value.map(item => normalizeSchemaSets(item));
    return key === 'required' || key === 'enum' ? items.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))) : items;
  }
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([name, child]) => [name, normalizeSchemaSets(child, name)]));
}

export async function checkExercise(exercise: Exercise, code: string, execute?: CheckOptions['execute']): Promise<CheckResult[]> {
  return (await runExerciseChecks(exercise, code, { execute })).rows;
}

/** Object field order is irrelevant; array order and every returned field still matter. */
export function sameValue(actual: unknown, expected: unknown): boolean {
  if (Object.is(actual, expected)) return true;
  if (actual === null || expected === null || typeof actual !== 'object' || typeof expected !== 'object') return false;
  if (Array.isArray(actual) !== Array.isArray(expected)) return false;
  const a = actual as Record<string, unknown>, b = expected as Record<string, unknown>;
  return Object.keys(a).length === Object.keys(b).length && Object.keys(b).every(key => Object.hasOwn(a, key) && sameValue(a[key], b[key]));
}

// Rules select known request/response fields; arrays retain exact order and length.
function matchesFields(actual: unknown, expected: unknown): boolean {
  if (expected === undefined) return true;
  if (!expected || typeof expected !== 'object' || Array.isArray(expected)) return sameValue(actual, expected);
  if (!actual || typeof actual !== 'object' || Array.isArray(actual)) return false;
  return Object.entries(expected).every(([key, value]) => Object.hasOwn(actual, key) && (
    key === 'output' && (expected as { type?: string }).type === 'function_call_output'
      ? sameToolOutput((actual as Record<string, unknown>)[key], value)
      : matchesFields((actual as Record<string, unknown>)[key], value)
  ));
}

function sameToolOutput(actual: unknown, expected: unknown): boolean {
  if (typeof actual === 'string' && typeof expected === 'string') {
    try { return sameValue(JSON.parse(actual), JSON.parse(expected)); } catch { /* Plain text is still compared literally. */ }
  }
  return sameValue(actual, expected);
}
