import type { ProjectScenario } from '../execution/types';
import type { BehaviorCheck } from '../execution/check';
import type { ProjectLesson } from './guide';

export const modelFailureCases: { scenario: ProjectScenario; code: string; label: string; advice?: string }[] = [
  { scenario: 'model-authentication', code: 'authentication', label: '认证失败后结束' },
  { scenario: 'model-permission', code: 'permission', label: '权限不足后结束' },
  { scenario: 'model-balance', code: 'balance', label: '余额不足后结束' },
  { scenario: 'model-rate-limit-wait', code: 'rate_limit', label: '短等待只给出手动建议', advice: '100 ms' },
  { scenario: 'model-rate-limit-exhausted', code: 'rate_limit', label: '等待等于余量时结束', advice: '5000 ms，已达到本次剩余时间' },
  { scenario: 'model-rate-limit-long', code: 'rate_limit', label: '等待超过余量时结束', advice: '6000 ms，已达到本次剩余时间' },
  { scenario: 'model-rate-limit-unknown', code: 'rate_limit', label: '未知等待时长不猜测', advice: '未给出等待时长' },
  { scenario: 'model-timeout', code: 'timeout', label: '请求超时后结束' },
  { scenario: 'model-network', code: 'network', label: '连接失败后结束' },
  { scenario: 'model-response-format', code: 'response_format', label: '响应格式错误后结束' },
];
export function modelFailureChecks(lesson: ProjectLesson): BehaviorCheck[] {
  return modelFailureCases.map(item => ({
    id: item.scenario, label: item.label, data: lesson.input, scenario: item.scenario, expectedStatus: 'failed',
    verify: result => {
      const calls = result.events?.filter(event => event.kind === 'model-request') ?? [];
      return { passed: calls.length === 1 && !!result.source?.file && !!result.error?.includes(item.code) && (!item.advice || result.error.includes(item.advice)) && !result.events?.some(event => event.kind === 'model-response' || event.kind === 'final' || event.kind === 'wait-start'), evidence: `${result.status}；${calls.length} 次模型请求；${result.error ?? '未返回失败原因'}` };
    },
  }));
}
