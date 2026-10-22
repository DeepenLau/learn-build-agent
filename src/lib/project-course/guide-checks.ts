import type { ExecutionOptions, SandboxRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
import type { ProjectSource } from '../execution/types';
import { runStreamingChecks } from './streaming-checks';

import { runModelChecks } from './model-checks';
import { runStructuredChecks } from './structured-checks';

export interface GuideCheck { label: string; passed: boolean; evidence: string }
export async function runGuideChecks(lesson: ProjectLesson, project: ProjectSource, execute: (request: SandboxRequest, options?: ExecutionOptions) => Promise<SandboxResult>): Promise<GuideCheck[]> {
  if (lesson.check === 'model-errors') return runModelChecks(lesson, project, execute);
  if (lesson.check === 'budget' || lesson.check === 'json' || lesson.check === 'fields') return runStructuredChecks(lesson, project, execute);
  const captured = structuredClone(project);
  if (lesson.check === 'streaming' || lesson.check === 'stream-errors') return runStreamingChecks(lesson, captured, execute);
  const rows: GuideCheck[] = [];
  for (const input of ['华南 2026-02：47000 分，来源 south-02。', '华北 2026-03：0 分，来源 north-03。']) {
    const result = await execute({ project: captured, data: input });
    const requests = result.events?.filter(event => event.kind === 'model-request') ?? [];
    const response = result.events?.find(event => event.kind === 'model-response');
    const sent = requests[0]?.input as { input?: unknown; max_output_tokens?: number; instructions?: string } | undefined;
    const received = response?.output as { output_text?: string } | undefined;
    const answer = result.value as { answer?: string } | undefined;
    const passed = result.status === 'completed' && requests.length === 1 && sent?.input === input && Number.isInteger(sent.max_output_tokens) && sent.max_output_tokens! > 0 && sent.max_output_tokens! <= 512 && typeof received?.output_text === 'string' && answer?.answer === received.output_text && (lesson.check !== 'instructions' || typeof sent.instructions === 'string' && !!sent.instructions.trim());
    rows.push({ label: `请求与返回使用新输入：${input}`, passed, evidence: result.status === 'completed' ? `${requests.length} 次模型请求；核对 input、输出上限和实际 output_text${lesson.check === 'instructions' ? '、instructions' : ''}。` : `${result.status}：${result.error ?? '未完成执行'}` });
    if (result.status === 'stopped' || result.errorKind === 'infrastructure') return rows;
  }
  const empty = await execute({ project: captured, data: '   ' });
  rows.push({ label: '空输入不派发模型请求', passed: empty.status === 'failed' && empty.errorKind !== 'infrastructure' && !empty.events?.some(event => event.kind === 'model-request'), evidence: `${empty.status}：${empty.error ?? '没有错误信息'}` });
  return rows;
}
