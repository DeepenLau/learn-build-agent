import type { TraceStep } from './types';

/** 一次模型请求算一轮：它请求的工具调用挂在下面，失败后原样重发的请求并进同一轮。 */
export interface TraceRound {
  kind: 'round';
  /** 同一段对话里的第几轮，从 1 开始。 */
  n: number;
  /** 和前面任何一轮的 input 都没有重叠，是一段新的对话。 */
  fresh: boolean;
  /** 这一轮发出的全部请求：前面是失败后重试掉的，最后一个是最终结果。 */
  attempts: TraceStep[];
  /** 归一成数组的 input；字符串 input 当作一条 user 消息。 */
  items: unknown[];
  /** 与 items 对齐：这一项是不是比上一轮新加的。新对话的第一轮不标。 */
  added: boolean[];
  /** 上一轮有、这一轮没有的项数，通常是被裁剪掉了。 */
  removed: number;
  /** 这一轮模型请求的、由平台工具执行的调用。 */
  tools: TraceStep[];
}

export type TraceEntry = TraceRound | { kind: 'tool' | 'limit'; step: TraceStep };

export const finalAttempt = (round: TraceRound) => round.attempts[round.attempts.length - 1];

export function inputItems(input: unknown): unknown[] {
  if (Array.isArray(input)) return input;
  if (input == null) return [];
  return [{ role: 'user', content: input }];
}

const keyOf = (item: unknown) => JSON.stringify(item);

const requestedCalls = (step: TraceStep): number =>
  (step.response?.output ?? []).filter((o: { type?: string }) => o?.type === 'function_call').length;

/** 按多重集合比对：返回每一项是不是 base 里没有的，以及 base 里有多少项被保留下来。 */
function diff(base: string[], keys: string[]) {
  const pool = new Map<string, number>();
  for (const k of base) pool.set(k, (pool.get(k) ?? 0) + 1);
  const added = keys.map((k) => {
    const left = pool.get(k) ?? 0;
    if (left === 0) return true;
    pool.set(k, left - 1);
    return false;
  });
  return { added, kept: added.filter((a) => !a).length };
}

/** 把平铺的轨迹整理成按轮次分组的视图。 */
export function groupTrace(steps: TraceStep[]): TraceEntry[] {
  const entries: TraceEntry[] = [];
  const rounds: { round: TraceRound; keys: string[] }[] = [];
  for (const step of steps) {
    if (step.kind === 'model') {
      const items = inputItems(step.request?.input);
      const keys = items.map(keyOf);
      // 上一条是失败的请求、这次 input 一模一样：重试，并进同一轮
      const last = entries[entries.length - 1];
      const lastRound = rounds[rounds.length - 1];
      if (last && last.kind === 'round' && lastRound?.round === last && finalAttempt(last).error && keys.join('\n') === lastRound.keys.join('\n')) {
        last.attempts.push(step);
        continue;
      }
      // 往前找最近一轮和这次 input 有重叠的，作为这一轮的上一轮；子 Agent 这类插进来的对话不会打断编号
      let base: { round: TraceRound; keys: string[] } | null = null;
      let result = { added: keys.map(() => false), kept: 0 };
      for (let i = rounds.length - 1; i >= 0; i--) {
        const d = diff(rounds[i].keys, keys);
        if (d.kept > 0) { base = rounds[i]; result = d; break; }
      }
      const round: TraceRound = {
        kind: 'round',
        n: base ? base.round.n + 1 : 1,
        fresh: !base,
        attempts: [step],
        items,
        added: base ? result.added : items.map(() => false),
        removed: base ? base.keys.length - result.kept : 0,
        tools: [],
      };
      rounds.push({ round, keys });
      entries.push(round);
    } else if (step.kind === 'tool') {
      // 只挂到紧挨着的、还有没执行完的工具请求的那一轮；程序自己直接调的工具单独成行
      const last = entries[entries.length - 1];
      if (last && last.kind === 'round' && last.tools.length < requestedCalls(finalAttempt(last))) last.tools.push(step);
      else entries.push({ kind: 'tool', step });
    } else {
      entries.push({ kind: 'limit', step });
    }
  }
  return entries;
}
