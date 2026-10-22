import type { ExecutionOptions, ProjectSource, SandboxRequest, SandboxResult } from '../execution/types';
import type { GuideCheck } from './guide-checks';
import type { ProjectLesson } from './guide';

export async function runStreamingChecks(lesson: ProjectLesson, project: ProjectSource, execute: (request: SandboxRequest, options?: ExecutionOptions) => Promise<SandboxResult>): Promise<GuideCheck[]> {
  const rows: GuideCheck[] = [];
  for (const input of ['华南：47000 分，来源 south-02。', '华北：0 分，来源 north-03。']) {
    const result = await execute({ project, data: input, scenario: 'normal', budget: { timeMs: 5000 } });
    const deltas = result.events?.filter(event => event.kind === 'text-delta') ?? [];
    const request = result.events?.find(event => event.kind === 'model-request');
    const sent = request?.input as { input?: string; stream?: boolean } | undefined;
    const response = result.events?.find(event => event.kind === 'model-response' && event.callId === request?.callId)?.output as { output_text?: string } | undefined;
    const answer = result.value as { answer?: string } | undefined;
    const text = deltas.map(event => String(event.output)).join('');
    rows.push({ label: `完整接收新输入：${input}`, passed: result.status === 'completed' && sent?.input === input && sent.stream === true && deltas.length > 1 && text === response?.output_text && answer?.answer === text, evidence: `${result.status}；收到 ${deltas.length} 个实际片段，核对最终响应与工程返回。` });
    if (result.status === 'stopped' || result.errorKind === 'infrastructure') return rows;
  }
  if (lesson.check === 'stream-errors') for (const scenario of ['stream-start-failure', 'stream-interrupted'] as const) {
    const result = await execute({ project, data: '请核对断流前已收到的销售摘要片段。', scenario, budget: { timeMs: 5000 } });
    const count = result.events?.filter(event => event.kind === 'text-delta').length ?? 0;
    const before = scenario === 'stream-start-failure';
    rows.push({ label: before ? '首片段前失败' : '断流保留部分输出', passed: result.status === 'failed' && count === (before ? 0 : 2) && !result.events?.some(event => event.kind === 'model-response' || event.kind === 'final') && (result.error ?? '').includes(before ? 'stream_start_failed' : 'stream_interrupted'), evidence: `${result.status}；${count} 个片段；${result.error ?? '无错误信息'}` });
    if (result.errorKind === 'infrastructure') return rows;
  }
  const controller = new AbortController();
  const stopped = await execute({ project, data: '观察主动停止后的片段保留。', scenario: 'normal', budget: { timeMs: 5000 } }, { signal: controller.signal, onEvent: event => { if (event.kind === 'text-delta') controller.abort(); } });
  rows.push({ label: '主动停止后没有最终响应', passed: stopped.status === 'stopped' && !!stopped.outputText && !stopped.events?.some(event => event.kind === 'model-response' || event.kind === 'final'), evidence: `${stopped.status}；保留 ${stopped.outputText?.length ?? 0} 个字符，未把片段记为完成。` });
  return rows;
}
