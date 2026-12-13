import { traceSharedPrefixMap } from './shared-prefix';
import type { TraceStep } from './types';

/**
 * 「Harness」页签的数据层：从轨迹里取出每轮上报的 harness.state 快照，
 * 只解析学员代码实际写入的字段（mode、plan、loadedSkills/skills、overlays、merge）
 * 以及平台实测的 sharedPrefixBytes，不伪造任何未写入的默认值。
 */

export interface HarnessPlanItem {
  id?: string;
  step: string;
  status: string;
}

export interface HarnessOverlayEntry {
  id: string;
  files?: string[];
  status?: string;
}

export interface HarnessMergeStatus {
  applied?: string[];
  conflicts?: string[];
  status?: string;
}

export interface HarnessSnapshot {
  /** 第几轮模型请求（从 1 开始）。 */
  round: number;
  /** 对应轨迹里的 step.n。 */
  n: number;
  /** 学员代码写入 harness.state 的原始快照。 */
  state: Record<string, unknown>;
  /** 当前模式（例如 plan / build），仅当 state.mode 是非空字符串时存在。 */
  mode?: string;
  /** 任务清单，仅当 state.plan 是数组时存在。 */
  plan?: HarnessPlanItem[];
  /** 已加载的技能名列表，仅当 state.loadedSkills 或 state.skills 是数组时存在。 */
  skills?: string[];
  /** 隔离工作区状态，仅当 state.overlays 存在时解析。 */
  overlays?: HarnessOverlayEntry[];
  /** 三方合并状态，仅当 state.merge 或 state.mergeStatus 存在时解析。 */
  merge?: HarnessMergeStatus;
  /** 平台测量的相邻请求相同前缀字节数（第 4 章起写入 step.sharedPrefixBytes）。 */
  sharedPrefixBytes?: number;
  /** 本快照是否包含任何可展示的学员状态或前缀数据。 */
  hasContent: boolean;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function parsePlan(raw: unknown): HarnessPlanItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items: HarnessPlanItem[] = [];
  for (const entry of raw) {
    if (!isPlainObject(entry)) continue;
    const text = [entry.step, entry.title, entry.text, entry.content].find(
      (x): x is string => typeof x === 'string' && x.trim().length > 0,
    );
    if (!text) continue;
    const item: HarnessPlanItem = {
      step: text,
      status: typeof entry.status === 'string' ? entry.status : 'pending',
    };
    if (typeof entry.id === 'string' && entry.id.trim()) item.id = entry.id;
    items.push(item);
  }
  return items;
}

function parseSkills(state: Record<string, unknown>): string[] | undefined {
  const raw = Array.isArray(state.loadedSkills)
    ? state.loadedSkills
    : Array.isArray(state.skills)
      ? state.skills
      : null;
  if (!raw) return undefined;
  const names: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) names.push(item);
    else if (isPlainObject(item) && typeof item.name === 'string' && item.name.trim()) names.push(item.name);
  }
  return names;
}

function parseOverlays(raw: unknown): HarnessOverlayEntry[] | undefined {
  if (Array.isArray(raw)) {
    const out: HarnessOverlayEntry[] = [];
    for (const item of raw) {
      if (!isPlainObject(item) || typeof item.id !== 'string') continue;
      const entry: HarnessOverlayEntry = { id: item.id };
      if (Array.isArray(item.files)) entry.files = item.files.filter((f): f is string => typeof f === 'string');
      if (typeof item.status === 'string') entry.status = item.status;
      out.push(entry);
    }
    return out;
  }
  if (isPlainObject(raw)) {
    return Object.entries(raw).map(([id, val]) => {
      const entry: HarnessOverlayEntry = { id };
      if (Array.isArray(val)) entry.files = val.filter((f): f is string => typeof f === 'string');
      else if (isPlainObject(val)) {
        if (Array.isArray(val.files)) entry.files = val.files.filter((f): f is string => typeof f === 'string');
        if (typeof val.status === 'string') entry.status = val.status;
      } else if (typeof val === 'string') {
        entry.status = val;
      }
      return entry;
    });
  }
  return undefined;
}

function parseMerge(state: Record<string, unknown>): HarnessMergeStatus | undefined {
  const raw = state.merge !== undefined ? state.merge : state.mergeStatus;
  if (typeof raw === 'string' && raw.trim()) return { status: raw };
  if (!isPlainObject(raw)) return undefined;
  const out: HarnessMergeStatus = {};
  if (Array.isArray(raw.applied)) out.applied = raw.applied.filter((f): f is string => typeof f === 'string');
  if (Array.isArray(raw.conflicts)) {
    const paths: string[] = [];
    for (const item of raw.conflicts) {
      if (typeof item === 'string' && item.trim()) paths.push(item);
      else if (isPlainObject(item) && typeof item.path === 'string' && item.path.trim()) paths.push(item.path);
    }
    out.conflicts = paths;
  }
  if (typeof raw.status === 'string') out.status = raw.status;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** 按轮次提取轨迹里记录的 Harness 状态快照。只保留根 Agent 轮次中学员写入过的状态或平台实测的前缀字节数。 */
export function harnessSnapshots(trace: TraceStep[]): HarnessSnapshot[] {
  const prefixByStep = traceSharedPrefixMap(trace);
  const hasScoped = trace.some((s) => s.kind === 'model' && typeof s.agentId === 'string' && s.agentId.length > 0);
  const hasUnroledRoot =
    hasScoped &&
    trace.some(
      (s) =>
        s.kind === 'model' &&
        typeof s.agentId === 'string' &&
        s.agentId.length > 0 &&
        !s.parentCallId &&
        !s.parentAgentId &&
        !s.agentRole,
    );
  const out: HarnessSnapshot[] = [];
  let round = 0;
  for (const step of trace) {
    if (step.kind !== 'model') continue;
    if (hasScoped) {
      if (typeof step.agentId !== 'string' || step.agentId.length === 0) continue;
      if (step.parentCallId || step.parentAgentId || (hasUnroledRoot && step.agentRole)) continue;
    } else if (step.parentCallId || step.parentAgentId) {
      continue;
    }
    round++;
    const hasState = isPlainObject(step.harnessState);
    const stepPrefix =
      typeof step.sharedPrefixBytes === 'number'
        ? step.sharedPrefixBytes
        : prefixByStep.get(step);
    if (!hasState && stepPrefix === undefined) continue;
    const state = hasState ? (step.harnessState as Record<string, unknown>) : {};
    const mode = typeof state.mode === 'string' && state.mode.trim() ? state.mode : undefined;
    const plan = parsePlan(state.plan);
    const skills = parseSkills(state);
    const overlays = parseOverlays(state.overlays);
    const merge = parseMerge(state);
    const statePrefix = typeof state.sharedPrefixBytes === 'number' ? state.sharedPrefixBytes : undefined;
    const sharedPrefixBytes = stepPrefix ?? statePrefix;
    const hasContent =
      mode !== undefined ||
      plan !== undefined ||
      skills !== undefined ||
      overlays !== undefined ||
      merge !== undefined ||
      sharedPrefixBytes !== undefined ||
      Object.keys(state).length > 0;
    out.push({
      round,
      n: step.n,
      state,
      ...(mode !== undefined ? { mode } : {}),
      ...(plan !== undefined ? { plan } : {}),
      ...(skills !== undefined ? { skills } : {}),
      ...(overlays !== undefined ? { overlays } : {}),
      ...(merge !== undefined ? { merge } : {}),
      ...(sharedPrefixBytes !== undefined ? { sharedPrefixBytes } : {}),
      hasContent,
    });
  }
  return out;
}

/** 计算页签角标文字：有清单时显示已完成数/总数，否则按模式、合并状态或隔离工作区数显示。 */
export function harnessTabBadge(
  snapshots: HarnessSnapshot[],
): { text: string; tone?: 'good' | 'bad' } | null {
  const latest = snapshots[snapshots.length - 1];
  if (!latest) return null;
  if (latest.plan && latest.plan.length > 0) {
    const done = latest.plan.filter((item) => item.status === 'completed').length;
    return {
      text: `${done}/${latest.plan.length}`,
      ...(done === latest.plan.length ? { tone: 'good' as const } : {}),
    };
  }
  if (latest.mode) return { text: latest.mode };
  if (latest.merge) {
    const hasConflicts = (latest.merge.conflicts?.length ?? 0) > 0;
    if (latest.merge.status) {
      return {
        text: latest.merge.status,
        tone: hasConflicts || latest.merge.status === 'conflict' || latest.merge.status === 'test-failed' ? 'bad' : 'good',
      };
    }
    if (hasConflicts) return { text: String(latest.merge.conflicts!.length), tone: 'bad' };
    if (latest.merge.applied?.length) return { text: String(latest.merge.applied.length), tone: 'good' };
  }
  if (latest.overlays && latest.overlays.length > 0) {
    const allGood = latest.overlays.every((o) => o.status === 'passed' || o.status === 'merged');
    return {
      text: String(latest.overlays.length),
      ...(allGood ? { tone: 'good' as const } : {}),
    };
  }
  if (latest.sharedPrefixBytes !== undefined) {
    return { text: `${latest.sharedPrefixBytes} B` };
  }
  return null;
}
