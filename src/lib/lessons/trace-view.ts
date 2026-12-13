import { sharedPrefixBytes, traceSharedPrefixMap } from './shared-prefix';
import type { TraceStep } from './types';

export { sharedPrefixBytes };

/** 一个子 Agent 的执行轨迹：按它自己的轮次编号，并可递归嵌套更深层的子 Agent。 */
export interface TraceAgentRun {
  agentId: string;
  parentCallId?: string;
  role?: string;
  entries: TraceEntry[];
  groups: (TraceCallGroup | null)[];
}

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
  /** 执行这一轮请求的工具时记下的步骤：平台工具的执行、文件读写、命令等，按发生顺序。 */
  tools: TraceStep[];
  /** 这一轮所属的 Agent 标识（Harness 课程带子 Agent 的轨迹会写入）。 */
  agentId?: string;
  /** 这一轮所属的子 Agent 角色名（例如 explorer）。 */
  agentRole?: string;
  /** 挂在本轮各工具调用下的子 Agent 运行记录：callId -> 按启动顺序排列的子 Agent。 */
  childrenByCall?: Record<string, TraceAgentRun[]>;
  /** 与同一 agentId 上一次模型请求的相同前缀字节数；该 Agent 第 1 轮为 undefined。 */
  sharedPrefixBytes?: number;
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

const textOf = (item: { content?: unknown }) =>
  typeof item.content === 'string' ? item.content : Array.isArray(item.content) ? item.content.map((c: { text?: string }) => c?.text ?? '').join('') : '';

/**
 * 粗略估算一次请求有多少 token：消息文字、工具参数、工具结果和 instructions 的字符数除以 4。
 * 和模拟模型判断上下文上限的算法一样，所以和 400 报错里的数字对得上。
 */
export function estimateTokens(request: { input?: unknown; instructions?: unknown } | undefined): number {
  const chars = inputItems(request?.input).reduce((sum: number, raw) => {
    if (typeof raw === 'string') return sum + raw.length;
    const item = (raw ?? {}) as { content?: unknown; output?: unknown; arguments?: unknown };
    return sum + textOf(item).length + (typeof item.output === 'string' ? item.output.length : 0) + (typeof item.arguments === 'string' ? item.arguments.length : 0);
  }, 0) + (typeof request?.instructions === 'string' ? request.instructions.length : 0);
  return Math.ceil(chars / 4);
}

/** 一轮 input 里的一项，轨迹面板只用到这几个字段。 */
export type InputItem = { role?: string; type?: string; content?: unknown; name?: string; arguments?: string; output?: unknown; summary?: { text?: string }[] };
const isUserMessage = (it: InputItem) => it?.role === 'user';

/**
 * 一轮 input 里要单独画出来的部分。新开的一轮：末尾连着的用户消息是这次说的话，前面的是带进来的之前的对话
 * （读回的会话、压缩后的上下文），系统消息不算。接着上一轮的：只画新增的用户消息（插话）。
 */
export function splitInput(round: TraceRound): { history: InputItem[]; users: InputItem[] } {
  const items = round.items as InputItem[];
  if (!round.fresh) return { history: [], users: items.filter((it, k) => round.added[k] && isUserMessage(it)) };
  let tail = items.length;
  while (tail > 0 && isUserMessage(items[tail - 1])) tail--;
  const history = items.slice(0, tail).filter((it) => it?.role !== 'system' && it?.role !== 'developer');
  return { history, users: items.slice(tail) };
}

/** 单个 Agent（或无 agentId 的平铺轨迹）按轮次分组。 */
function groupFlat(
  steps: TraceStep[],
  meta?: { agentId?: string; agentRole?: string },
  prefixByStep?: Map<TraceStep, number>,
): TraceEntry[] {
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
      const stepAgentId = typeof step.agentId === 'string' && step.agentId.length > 0 ? step.agentId : undefined;
      const spb = stepAgentId ? prefixByStep?.get(step) : undefined;
      const stepRole = stepAgentId
        ? (typeof step.agentRole === 'string' && step.agentRole ? step.agentRole : meta?.agentRole)
        : undefined;
      const round: TraceRound = {
        kind: 'round',
        n: base ? base.round.n + 1 : 1,
        fresh: !base,
        attempts: [step],
        items,
        added: base ? result.added : items.map(() => false),
        removed: base ? base.keys.length - result.kept : 0,
        tools: [],
        ...(stepAgentId ? { agentId: stepAgentId } : {}),
        ...(stepRole ? { agentRole: stepRole } : {}),
        ...(spb !== undefined ? { sharedPrefixBytes: spb } : {}),
      };
      rounds.push({ round, keys });
      entries.push(round);
    } else if (step.kind === 'tool') {
      // outside：平台的循环记下的、不在任何一次工具调用里的步骤（比如 onMessage 写会话文件），单独成行
      if (step.outside) { entries.push({ kind: 'tool', step }); continue; }
      // 挂到最近的、请求了工具的那一轮（跳过中间单独成行的 outside 步骤）：执行工具时发生的文件读写、命令等都算这一轮的。
      // 程序自己直接调的工具（前面没有请求工具的那一轮）单独成行
      let j = entries.length - 1;
      while (j >= 0) {
        const e = entries[j];
        if (e.kind !== 'tool' || !e.step.outside) break;
        j--;
      }
      const last = entries[j];
      if (last && last.kind === 'round' && requestedCalls(finalAttempt(last)) > 0) last.tools.push(step);
      else entries.push({ kind: 'tool', step });
    } else {
      entries.push({ kind: 'limit', step });
    }
  }
  return entries;
}

/** 把平铺的轨迹整理成按轮次（以及子 Agent）分组的视图。无 agentId 时行为完全不变。 */
export function groupTrace(steps: TraceStep[]): TraceEntry[] {
  const hasScoped = steps.some((s) => typeof s.agentId === 'string' && s.agentId.length > 0);
  if (!hasScoped) return groupFlat(steps);
  const prefixByStep = traceSharedPrefixMap(steps);

  type Bucket = {
    agentId: string;
    parentCallId?: string;
    role?: string;
    indexed: { idx: number; step: TraceStep }[];
  };
  const agentOrder: string[] = [];
  const buckets = new Map<string, Bucket>();
  const unscoped: { idx: number; step: TraceStep }[] = [];

  steps.forEach((step, idx) => {
    const id = typeof step.agentId === 'string' && step.agentId ? step.agentId : '';
    if (!id) {
      unscoped.push({ idx, step });
      return;
    }
    let b = buckets.get(id);
    if (!b) {
      b = { agentId: id, indexed: [] };
      buckets.set(id, b);
      agentOrder.push(id);
    }
    if (!b.parentCallId && typeof step.parentCallId === 'string' && step.parentCallId) {
      b.parentCallId = step.parentCallId;
    }
    if (!b.role && typeof step.agentRole === 'string' && step.agentRole) {
      b.role = step.agentRole;
    }
    b.indexed.push({ idx, step });
  });

  if (unscoped.length > 0 && agentOrder.length > 0) {
    const primaryId = agentOrder.find((id) => !buckets.get(id)!.parentCallId) ?? agentOrder[0];
    const primary = buckets.get(primaryId)!;
    primary.indexed.push(...unscoped);
    primary.indexed.sort((a, b) => a.idx - b.idx);
  }

  const runs = new Map<string, TraceAgentRun>();
  const callOwner = new Map<string, { agentId: string; round: TraceRound }>();

  for (const id of agentOrder) {
    const b = buckets.get(id)!;
    const entries = groupFlat(
      b.indexed.map((x) => x.step),
      { agentId: id, agentRole: b.role },
      prefixByStep,
    );
    const run: TraceAgentRun = {
      agentId: id,
      ...(b.parentCallId ? { parentCallId: b.parentCallId } : {}),
      ...(b.role ? { role: b.role } : {}),
      entries,
      groups: [],
    };
    runs.set(id, run);
    for (const entry of entries) {
      if (entry.kind !== 'round') continue;
      const out = (finalAttempt(entry).response?.output ?? []) as { type?: string; call_id?: string }[];
      for (const item of out) {
        if (item?.type === 'function_call' && item.call_id) {
          callOwner.set(item.call_id, { agentId: id, round: entry });
        }
      }
    }
  }

  const parentOf = new Map<string, string>();
  const isAncestor = (candidate: string, node: string): boolean => {
    let cur: string | undefined = node;
    while (cur) {
      if (cur === candidate) return true;
      cur = parentOf.get(cur);
    }
    return false;
  };

  for (const id of agentOrder) {
    const run = runs.get(id)!;
    if (!run.parentCallId) continue;
    const owner = callOwner.get(run.parentCallId);
    if (!owner || isAncestor(id, owner.agentId)) continue;
    parentOf.set(id, owner.agentId);
    if (!owner.round.childrenByCall) owner.round.childrenByCall = {};
    (owner.round.childrenByCall[run.parentCallId] ??= []).push(run);
  }

  for (const id of agentOrder) {
    const run = runs.get(id)!;
    run.groups = run.entries.map((e, i) => (e.kind === 'round' ? roundCalls(run.entries, i) : null));
  }

  return agentOrder.filter((id) => !parentOf.has(id)).flatMap((id) => runs.get(id)!.entries);
}

/** 一轮里模型请求的一次工具调用，连同它执行时的步骤和交回模型的结果。 */
export interface TraceCall {
  callId: string;
  name: string;
  /** 解析后的参数；解析不了就是原始字符串。 */
  args: unknown;
  /** 执行这次调用时记下的步骤。几个调用分不清各自的步骤时为空，步骤放在 TraceCallGroup.loose 里。 */
  ops: TraceStep[];
  /** 交回模型的工具结果；没找到（运行停在这里、或者循环没把结果放回 input）时为 undefined。 */
  output?: string;
  /** 结果出现在第几轮的 input 里。 */
  seenIn?: number;
  status: 'ok' | 'error' | 'missing';
  /** 这次工具调用期间派生的子 Agent 运行记录，按启动顺序排列。 */
  children?: TraceAgentRun[];
}

export interface TraceCallGroup {
  calls: TraceCall[];
  /** 分不清属于哪次调用的步骤。 */
  loose: TraceStep[];
}

const isErrorOutput = (output: string) => {
  if (/^\s*Error\b/.test(output)) return true;
  try {
    const value = JSON.parse(output);
    return !!value && typeof value === 'object' && 'error' in value;
  } catch { return false; }
};

/**
 * 把一轮请求的工具调用和结果对上：结果按 call_id 到后面几轮的 input 里找。
 * 执行步骤优先按记下的 callId 归到调用下面；只有一次调用时全归它；
 * 步骤数和调用数一样时按顺序一一对应；否则放进 loose，不硬猜。
 */
export function roundCalls(entries: TraceEntry[], index: number): TraceCallGroup {
  const round = entries[index];
  if (!round || round.kind !== 'round') return { calls: [], loose: [] };
  const output = (finalAttempt(round).response?.output ?? []) as { type?: string; call_id?: string; name?: string; arguments?: string }[];
  const fns = output.filter((o) => o?.type === 'function_call');
  const later = entries
    .slice(index + 1)
    .filter((e): e is TraceRound => e.kind === 'round' && (!round.agentId || e.agentId === round.agentId));
  const calls: TraceCall[] = fns.map((fn) => {
    let args: unknown = fn.arguments ?? '';
    try { args = JSON.parse(fn.arguments || '{}'); } catch { /* 留原始字符串 */ }
    const next = later.find((r) => r.items.some((it) => (it as { type?: string; call_id?: string })?.type === 'function_call_output' && (it as { call_id?: string }).call_id === fn.call_id));
    const item = next?.items.find((it) => (it as { type?: string; call_id?: string })?.type === 'function_call_output' && (it as { call_id?: string }).call_id === fn.call_id) as { output?: unknown } | undefined;
    const text = item == null ? undefined : typeof item.output === 'string' ? item.output : JSON.stringify(item.output);
    const children = fn.call_id ? round.childrenByCall?.[fn.call_id] : undefined;
    return {
      callId: fn.call_id ?? '', name: fn.name ?? '', args, ops: [], output: text, seenIn: next?.n,
      status: text == null ? 'missing' : isErrorOutput(text) ? 'error' : 'ok',
      ...(children?.length ? { children } : {}),
    };
  });
  const loose: TraceStep[] = [];
  const tagged = round.tools.filter((t) => t.callId);
  if (tagged.length) {
    for (const t of round.tools) {
      const c = calls.find((x) => x.callId === t.callId);
      if (c) c.ops.push(t); else loose.push(t);
    }
  } else if (calls.length === 1) {
    calls[0].ops.push(...round.tools);
  } else if (calls.length > 1 && round.tools.length === calls.length) {
    round.tools.forEach((t, i) => calls[i].ops.push(t));
  } else {
    loose.push(...round.tools);
  }
  return { calls, loose };
}

/** 递归统计轨迹里一共运行了多少个嵌套子 Agent。 */
export function countSubAgents(groups: (TraceCallGroup | null)[]): number {
  let total = 0;
  for (const g of groups) {
    if (!g) continue;
    for (const c of g.calls) {
      if (!c.children?.length) continue;
      for (const child of c.children) {
        total += 1 + countSubAgents(child.groups);
      }
    }
  }
  return total;
}
