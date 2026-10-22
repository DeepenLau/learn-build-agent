import type { ModelRequest, ModelResponse, ProjectScenario, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
import type { GuideCheck } from './guide-checks';

function received(result: SandboxResult, input: string) {
  const requests = result.events?.filter(event => event.kind === 'model-request') ?? [];
  const request = requests[0]?.input as ModelRequest | undefined;
  const response = result.events?.find(event => event.kind === 'model-response' && event.callId === requests[0]?.callId)?.output as ModelResponse | undefined;
  return requests.length === 1 && request?.input === input && Number.isInteger(request.max_output_tokens) && request.max_output_tokens! > 0 && request.max_output_tokens! <= 512 && response;
}
function sameSummary(value: unknown, expected: { region: string; amountCents: number; source: string }) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).length === 3 && fields.region === expected.region && fields.amountCents === expected.amountCents && fields.source === expected.source;
}
function interrupted(result: SandboxResult) { return result.status === 'stopped' || result.errorKind === 'infrastructure'; }
function evidence(result: SandboxResult) { return result.status === 'completed' ? `实际返回：${JSON.stringify(result.value)}` : `${result.status}：${result.error ?? '未取得完成结果'}`; }

export async function runStructuredChecks(lesson: ProjectLesson, project: ProjectSource, execute: (request: SandboxRequest) => Promise<SandboxResult>): Promise<GuideCheck[]> {
  const captured = structuredClone(project), rows: GuideCheck[] = [];
  try {
    if (lesson.check === 'budget') {
      for (const input of ['华南：47000 分，来源 south-02。', '华北：0 分，来源 north-03。']) {
        const result = await execute({ project: captured, budget: { timeMs: 5000 }, data: input });
        const response = received(result, input);
        rows.push({ label: '正常输入保留实际模型返回与输出上限', passed: result.status === 'completed' && !!response && (result.value as { answer?: unknown } | undefined)?.answer === response.output_text, evidence: evidence(result) });
        if (interrupted(result)) return rows;
      }
    } else {
      const cases = [
        { input: '{"region":"华南","amountCents":47000,"source":"south-02"}', scenario: 'structured-alternate', expected: { region: '东北', amountCents: 72000, source: 'response-72' } },
        { input: '{"region":"华北","amountCents":0,"source":"north-zero"}', scenario: 'normal', expected: { region: '华北', amountCents: 0, source: 'north-zero' } },
      ] as const;
      for (const item of cases) {
        const result = await execute({ project: captured, budget: { timeMs: 5000 }, data: item.input, scenario: item.scenario });
        rows.push({ label: item.scenario === 'normal' ? '零金额与新来源正常返回' : '解析替换后的模型响应，未直接复制输入', passed: result.status === 'completed' && !!received(result, item.input) && sameSummary((result.value as { answer?: unknown } | undefined)?.answer, item.expected), evidence: evidence(result) });
        if (interrupted(result)) return rows;
      }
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
      for (const item of failures) {
        const input = cases[0].input;
        const result = await execute({ project: captured, budget: { timeMs: 5000 }, data: input, scenario: item.scenario });
        rows.push({ label: item.label, passed: result.status === 'failed' && result.errorKind !== 'infrastructure' && !!received(result, input) && !!result.error?.includes(item.kind) && !result.events?.some(event => event.kind === 'final'), evidence: evidence(result) });
        if (interrupted(result)) return rows;
      }
    }
    for (const [input, label] of [['   ', '空输入在调用前结束'], ['数'.repeat(700), '上下文不足时不派发']] as const) {
      const result = await execute({ project: captured, budget: { timeMs: 5000 }, data: input });
      rows.push({ label, passed: result.status === 'failed' && result.errorKind !== 'infrastructure' && !result.events?.some(event => event.kind === 'model-request'), evidence: evidence(result) });
      if (interrupted(result)) return rows;
    }
  } catch { rows.push({ label: '检查未完成', passed: false, evidence: '执行器未返回结果，请重新运行；未执行的项目不算通过。' }); }
  return rows;
}
