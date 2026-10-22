import type { ProjectScenario, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import type { GuideCheck } from './guide-checks';
import type { ProjectLesson } from './guide';

export const modelFailureCases: { scenario: ProjectScenario; code: string; label: string; advice?: string }[] = [
  { scenario: 'model-authentication', code: 'authentication', label: '认证失败后结束' },
  { scenario: 'model-permission', code: 'permission', label: '权限不足后结束' },
  { scenario: 'model-balance', code: 'balance', label: '余额不足后结束' },
  { scenario: 'model-rate-limit-wait', code: 'rate_limit', label: '短等待只给出手动建议', advice: '100 ms；本次不自动重试' },
  { scenario: 'model-rate-limit-exhausted', code: 'rate_limit', label: '等待等于余量时结束', advice: '5000 ms，已达到本次剩余时间' },
  { scenario: 'model-rate-limit-long', code: 'rate_limit', label: '等待超过余量时结束', advice: '6000 ms，已达到本次剩余时间' },
  { scenario: 'model-rate-limit-unknown', code: 'rate_limit', label: '未知等待时长不猜测', advice: '未给出等待时长' },
  { scenario: 'model-timeout', code: 'timeout', label: '请求超时后结束' },
  { scenario: 'model-network', code: 'network', label: '连接失败后结束' },
  { scenario: 'model-response-format', code: 'response_format', label: '响应格式错误后结束' },
];
export async function runModelChecks(lesson: ProjectLesson, project: ProjectSource, execute: (request: SandboxRequest) => Promise<SandboxResult>): Promise<GuideCheck[]> {
  const captured = structuredClone(project), rows: GuideCheck[] = [];
  for (const item of modelFailureCases) {
    const result = await execute({ project: captured, data: lesson.input, mode: 'simulated', scenario: item.scenario, budget: { timeMs: 5000 } });
    const calls = result.events?.filter(event => event.kind === 'model-request') ?? [];
    rows.push({ label: item.label, passed: result.status === 'failed' && result.errorKind !== 'infrastructure' && calls.length === 1 && !!result.source?.file && !!result.error?.includes(item.code) && (!item.advice || result.error.includes(item.advice)) && !result.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), evidence: `${result.status}；${calls.length} 次模型请求；${result.error ?? '未返回失败原因'}` });
    if (result.status === 'stopped' || result.errorKind === 'infrastructure') break;
  }
  return rows;
}
