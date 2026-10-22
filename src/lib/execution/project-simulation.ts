import type { ModelHandler, ProjectScenario } from './types';

// This echo scenario verifies request plumbing, not a language model's understanding.
export async function simulateProjectModel(request: Parameters<ModelHandler>[0], { signal }: Parameters<ModelHandler>[1], scenario: ProjectScenario = 'normal') {
  if (signal.aborted) throw new Error('已主动停止');
  if (typeof request.input !== 'string' || request.tools?.length || request.stream) throw new Error('simulation_scope：本场景只支持单次文本请求');
  let answer = `模拟回答：${request.input}${request.instructions ? `\n收到的指令：${request.instructions}` : ''}`;
  if (request.instructions?.toUpperCase().includes('JSON')) {
    // Literal JSON echo and named faults test parsing, not fact extraction or model quality.
    answer = request.input;
    const alternate = { region: '东北', amountCents: 72000, source: 'response-72' };
    const samples: Partial<Record<ProjectScenario, string>> = {
      'structured-alternate': JSON.stringify(alternate),
      'structured-bad-json': '{"amountCents":',
      'structured-negative': JSON.stringify({ ...alternate, amountCents: -1 }),
      'structured-string': JSON.stringify({ ...alternate, amountCents: '72000' }),
      'structured-missing': JSON.stringify({ region: '东北', amountCents: 72000 }),
      'structured-decimal': JSON.stringify({ ...alternate, amountCents: 1.5 }),
      'structured-empty': JSON.stringify({ ...alternate, source: '' }),
      'structured-unsafe': JSON.stringify({ ...alternate, amountCents: 9007199254740992 }),
    };
    if (scenario !== 'normal') {
      if (!Object.hasOwn(samples, scenario)) throw new Error('simulation_scope：未提供这个结构化输出场景');
      answer = samples[scenario]!;
    }
  } else if (scenario !== 'normal') throw new Error('simulation_scope：这个场景需要销售摘要 JSON 请求');
  return { output_text: answer, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: answer }] }] };
}
