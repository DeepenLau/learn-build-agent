import type { Exercise } from '../course/types';
import type { CheckResult, SandboxRequest, SandboxResult } from './types';

export type CheckStatus = 'checking' | 'passed' | 'failed' | 'stopped' | 'error';
export interface CheckRow extends CheckResult { state: 'pending' | 'passed' | 'failed' | 'stopped' | 'error'; source?: { line: number; column: number } }
export interface CheckReport {
  code: string;
  exerciseVersion: string;
  checksVersion: string;
  mode: 'simulated';
  status: CheckStatus;
  rows: CheckRow[];
  message?: string;
}
interface CheckOptions {
  execute?: (request: SandboxRequest) => Promise<SandboxResult>;
  isCancelled?: () => boolean;
  onProgress?: (report: CheckReport) => void;
}

/** Runs each fixture separately; printed messages and guest-declared statuses never grant a pass. */
export async function runExerciseChecks(exercise: Exercise, code: string, options: CheckOptions = {}): Promise<CheckReport> {
  const frozen = structuredClone(exercise);
  const report: CheckReport = { code, exerciseVersion: frozen.version, checksVersion: frozen.checksVersion, mode: 'simulated', status: 'checking', rows: frozen.checks.map(rule => ({ id: rule.id, label: rule.label, expected: rule.expected, passed: false, state: 'pending' })) };
  const progress = () => options.onProgress?.(structuredClone(report));
  if (!frozen.checks.length) return { ...report, status: 'error', message: '本课尚未配置检查规则，不能判定通过。', rows: [{ id: 'missing-checks', label: '课时检查规则不可用', passed: false, state: 'error', error: '未配置检查规则，不能判定通过。' }] };
  const execute = options.execute ?? (await import('./sandbox')).executeSandbox;
  progress();
  for (const [index, rule] of frozen.checks.entries()) {
    if (options.isCancelled?.()) return { ...report, status: 'stopped', message: '已停止检查；未完成的规则不算通过。' };
    try {
      const result = await execute({ code, data: rule.data === undefined ? frozen.data : rule.data, budget: frozen.budget, simulation: rule.simulation ?? frozen.simulation, mode: 'simulated' });
      const row = report.rows[index];
      row.actual = result.value;
      row.error = result.error;
      row.source = result.source;
      if (result.errorKind === 'infrastructure') {
        row.state = 'error';
        return { ...report, status: 'error', message: '检查执行器不可用，请重试；未完成的规则不算通过。' };
      }
      if (options.isCancelled?.() || result.status === 'stopped') {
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
      row.passed = result.status === 'completed' && sameValue(result.value, rule.expected) && unmet.length === 0;
      row.state = row.passed ? 'passed' : 'failed';
      progress();
    } catch {
      report.rows[index].state = 'error';
      report.rows[index].error = '检查执行器未能完成，请重试。';
      return { ...report, status: 'error', message: '检查异常，无法判定；已有结果保留。' };
    }
  }
  return { ...report, status: report.rows.every(row => row.passed) ? 'passed' : 'failed' };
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
