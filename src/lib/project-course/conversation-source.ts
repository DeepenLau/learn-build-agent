// The report stage shares the conversation assembly already learned in S3.
export const conversationSource = String.raw`import type { Adapters } from './contracts';
import { runAgent } from './agent';
import { readSession, historyFor, appendTurn } from './context-memory';
import { contextInstructions } from './context-prompt';
import { recallMemory } from './memory-recall';
import { memoryItems, memoryInstructions } from './memory-context';

export interface QuestionOptions {
  tools?: unknown[];
  items?: unknown[];
  onTurn?: (items: unknown[]) => void;
}
export async function answerQuestion(input: string, adapters: Adapters, instructions: string, options: QuestionOptions = {}) {
  const session = readSession(await adapters.session?.load() ?? null, adapters.session?.id ?? 'temporary');
  const memory = await recallMemory({action:'recall-memory',query:input}, adapters);
  console.log('记忆召回',{status:memory.status,candidateIds:memory.entries.map(entry=>entry.id),expiredIds:memory.expiredIds,conflicts:memory.conflicts,...(memory.error?{error:memory.error}:{})});
  let completed: unknown[] | undefined;
  const answer = await runAgent(input, adapters, instructions + '\n' + contextInstructions + '\n' + memoryInstructions, {
    ...options,
    items: [...(options.items ?? []), ...memoryItems(memory), ...historyFor(session)],
    onTurn: items => { completed = items; options.onTurn?.(items); },
  });
  if (!completed) throw new Error('context_error：本次未形成完整轮');
  await adapters.session?.save(appendTurn(session, completed));
  return answer;
}
`;
