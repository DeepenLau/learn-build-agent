import type { ProjectSource } from '../execution/types';
import { salesComparisonProject } from './sales-query-projects';

const sessionSource = `import { z } from 'zod';
import { callSchema } from './tool-contract';

const turnSchema = z.object({ id: z.string().min(1), items: z.array(z.unknown()).min(2).max(64) }).strict();
const sessionSchema = z.object({ schema: z.literal(1), id: z.string().min(1), next: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER), turns: z.array(turnSchema).max(8) }).strict();
export type Session = z.infer<typeof sessionSchema>;
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('context_error：历史项需要对象');
  return value as Record<string, unknown>;
}
export function validateTurn(items: unknown[]) {
  const first = record(items[0]);
  if (first.role !== 'user' || typeof first.content !== 'string' || !first.content.trim()) throw new Error('context_error：每轮先保存一个用户问题');
  const seen = new Set<string>(), pending = new Set<string>();
  let answered = false;
  for (const value of items.slice(1)) {
    const item = record(value);
    if (item.role !== undefined && item.role !== 'assistant') throw new Error('context_error：历史不能新增用户、system 或 developer 指令');
    if (item.type === 'function_call') {
      answered = false;
      const call = callSchema.parse(item);
      if (seen.has(call.call_id)) throw new Error('context_error：本轮调用标识重复');
      seen.add(call.call_id); pending.add(call.call_id);
    } else if (item.type === 'function_call_output') {
      answered = false;
      if (typeof item.call_id !== 'string' || !pending.delete(item.call_id) || typeof item.output !== 'string') throw new Error('context_error：回执没有唯一的先前调用');
    } else if (item.type === 'message' && item.role === 'assistant') {
      if (typeof item.content !== 'string' && !Array.isArray(item.content)) throw new Error('context_error：回答内容无效');
      answered = true;
    } else if (item.type !== 'reasoning') throw new Error('context_error：不支持的历史项');
  }
  if (pending.size || !answered) throw new Error('context_error：只保存调用已配对并取得终答的完整轮');
}
export function readSession(value: unknown, id: string): Session {
  if (value === null) return { schema: 1, id, next: 0, turns: [] };
  const parsed = sessionSchema.safeParse(value);
  if (!parsed.success || parsed.data.id !== id) throw new Error('context_error：会话版本、身份或字段无效');
  const session = parsed.data;
  if (new Set(session.turns.map(turn => turn.id)).size !== session.turns.length) throw new Error('context_error：会话轮次标识重复');
  for (const turn of session.turns) validateTurn(turn.items);
  return session;
}
export function historyFor(session: Session) {
  return session.turns.slice(-3).flatMap(turn => turn.items);
}
export function appendTurn(session: Session, items: unknown[]): Session {
  validateTurn(items);
  return { ...session, next: session.next + 1, turns: [...session.turns.slice(-7), { id: 'turn-' + session.next, items }] };
}
`;

function contextAgent(source: string) {
  return source
    .replace('instructions: string) {', 'instructions: string, context?: { items?: unknown[]; onTurn?: (items: unknown[]) => void }) {')
    .replace("  const history: unknown[] = [{ role: 'user', content: input }];", `  const previous = context?.items ?? [];
  const history: unknown[] = [...previous, { role: 'user', content: input }];
  function finish<T>(answer: T): T { context?.onTurn?.(history.slice(previous.length)); return answer; }`)
    .replace('used.modelRequests === 0 ? input : history', 'context?.items !== undefined || used.modelRequests !== 0 ? history : input')
    .replace('    const decision = decide(response);', '    const decision = decide(response);\n    history.push(...response.output);')
    .replace('return parseGroundedAnswer(decision.text, receipts);', 'return finish(parseGroundedAnswer(decision.text, receipts));')
    .replace('return { answer: parseAnswer(decision.text) };', 'return finish({ answer: parseAnswer(decision.text) });')
    .replace('      return parseGroundedAnswer(decision.text, receipts);', '      return finish(parseGroundedAnswer(decision.text, receipts));')
    .replace("    for (const call of decision.calls) seen.add(call.call_id);\n    history.push(...response.output);", "    for (const call of decision.calls) seen.add(call.call_id);");
}
const contextPrompt = `export const contextInstructions = '连续追问先核对当前问题与本会话历史。当前明确的新条件优先；月份无法确定或多个历史范围有歧义时先询问，不猜日期、不查询。当前问题和历史都没有限定地区或渠道时，才保持全范围。需要当前事实时重新调用工具，历史答案不能冒充新查询。澄清时仍用 answer、facts、errors 格式，facts 和 errors 为空。';\n`;
const main = `import type { Adapters } from './contracts';
import { instructions } from './prompt';
import { registerSales } from './tools';
import { runAgent } from './agent';
import { readSession, historyFor, appendTurn } from './context-session';
import { contextInstructions } from './context-prompt';

export async function run(input: string, adapters: Adapters) {
  const session = readSession(await adapters.session?.load() ?? null, adapters.session?.id ?? 'temporary');
  registerSales(adapters);
  let completed: unknown[] | undefined;
  const answer = await runAgent(input, adapters, instructions + '\\n' + contextInstructions, { items: historyFor(session), onTurn: items => { completed = items; } });
  if (!completed) throw new Error('context_error：本次未形成完整轮');
  await adapters.session?.save(appendTurn(session, completed));
  return answer;
}
`;
export function withConversation(base: ProjectSource): ProjectSource {
  return { ...base, version: 'context-complete-v1', files: { ...base.files,
    'src/contracts.ts': base.files['src/contracts.ts'].replace('export interface Adapters {', 'export interface Adapters {\n  session?: { id: string; load(): Promise<unknown>; save(value: unknown): Promise<void> };'),
    'src/context-session.ts': sessionSource,
    'src/context-prompt.ts': contextPrompt,
    'src/agent.ts': contextAgent(base.files['src/agent.ts']),
    'src/main.ts': main,
  } };
}
export const contextProject = withConversation(salesComparisonProject);
export const contextLifecycleProject: ProjectSource = { ...contextProject, version: 'context-lifecycle-v1', files: { ...contextProject.files, 'src/main.ts': main.replace('items: historyFor(session)', 'items: []') } };
export const contextStarter: ProjectSource = { ...salesComparisonProject, version: 'context-start-v1', files: { ...salesComparisonProject.files, 'src/context-session.ts': sessionSource, 'src/context-prompt.ts': contextPrompt } };
export const contextPairingStarter: ProjectSource = { ...contextProject, version: 'context-pairing-start-v1', files: { ...contextProject.files,
  'src/context-session.ts': sessionSource.replace('return session.turns.slice(-3).flatMap(turn => turn.items);', "return session.turns.slice(-3).flatMap(turn => turn.items.filter(item => record(item).type !== 'function_call'));") } };
export const contextFollowupStarter: ProjectSource = { ...contextProject, version: 'context-followup-start-v1', files: { ...contextProject.files,
  'src/main.ts': main.replace('items: historyFor(session)', "items: [...historyFor(session), { role: 'user', content: input }]") } };
