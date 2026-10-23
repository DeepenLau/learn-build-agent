export const reportPreferenceSource = String.raw`import type { Adapters, ModelRequest } from './contracts';
import { buildRequest } from './memory-budget';
import { recallMemory } from './memory-recall';
import { memoryItems, memoryInstructions } from './memory-context';

export interface ReportRequestPayload {
  task: 'compose-report';
  question: string;
  facts: unknown[];
  missing?: unknown[];
  completeness?: 'complete' | 'partial';
}
export async function buildReportRequest(payload: ReportRequestPayload, adapters: Adapters, instructions: string): Promise<ModelRequest> {
  let prefix: unknown[] = [];
  if (adapters.preference) {
    const memory = await recallMemory({ action: 'recall-memory', query: ('报告 ' + payload.question).slice(0, 1000) }, adapters);
    const entries = memory.entries.filter(entry => entry.kind === 'preference');
    console.log('报告偏好召回', { status: memory.status, candidateIds: entries.map(entry => entry.id), expiredIds: memory.expiredIds, conflicts: memory.conflicts, ...(memory.error ? { error: memory.error } : {}) });
    prefix = memoryItems({ ...memory, entries });
  }
  return buildRequest([...prefix, { role: 'user', content: JSON.stringify(payload) }], instructions + '\n' + memoryInstructions);
}
`;
