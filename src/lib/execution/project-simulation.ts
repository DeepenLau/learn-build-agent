import type { ModelHandler } from './types';

// This echo scenario verifies request plumbing, not a language model's understanding.
export const simulateProjectModel: ModelHandler = async (request, { signal }) => {
  if (signal.aborted) throw new Error('已主动停止');
  if (typeof request.input !== 'string' || request.tools?.length || request.stream) throw new Error('simulation_scope：本场景只支持单次文本请求');
  const answer = `模拟回答：${request.input}${request.instructions ? `\n收到的指令：${request.instructions}` : ''}`;
  return { output_text: answer, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: answer }] }] };
};
