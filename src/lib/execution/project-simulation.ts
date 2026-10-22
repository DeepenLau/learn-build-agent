import type { ModelHandler, ProjectScenario } from './types';

// This echo scenario verifies request plumbing, not a language model's understanding.
export async function simulateProjectModel(request: Parameters<ModelHandler>[0], context: Parameters<ModelHandler>[1], scenario: ProjectScenario = 'normal') {
  const { signal, onDelta } = context;
  if (!['normal', 'stream-start-failure', 'stream-interrupted'].includes(scenario)) throw new Error('simulation_scope：未知模拟场景');
  if (signal.aborted) throw new Error('已主动停止');
  if (typeof request.input !== 'string' || request.tools?.length) throw new Error('simulation_scope：本场景只支持文本请求');
  const answer = `模拟回答：${request.input}${request.instructions ? `\n收到的指令：${request.instructions}` : ''}`;
  if (request.stream) {
    const characters = Array.from(answer);
    const chunkSize = Math.max(1, Math.min(12, Math.ceil(characters.length / 4)));
    for (let offset = 0; offset < characters.length; offset += chunkSize) {
      await new Promise<void>((resolve, reject) => {
        const stop = () => { clearTimeout(timer); reject(new Error('已主动停止')); };
        const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve(); }, 120);
        signal.addEventListener('abort', stop, { once: true });
        if (signal.aborted) stop();
      });
      if (scenario === 'stream-start-failure' || scenario === 'stream-interrupted' && offset >= chunkSize * 2) throw new Error('stream_disconnected：模拟传输断开');
      onDelta(characters.slice(offset, offset + chunkSize).join(''));
    }
  }
  return { output_text: answer, output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: answer }] }] };
}
