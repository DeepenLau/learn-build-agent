import type { TraceStep } from './types';

/**
 * 「会话文件」页签的数据：从轨迹里回放会话文件（JSONL）每次读写后的样子，按行解析，
 * 再像会话查看器那样，从叶子沿 parentId 走回开头，渲染出当前分支的对话。
 */

/** 会话文件在某一刻的完整内容。op：start 是运行前的文件，其余对应一次 fs 调用。 */
export interface SessionSnapshot {
  op: 'start' | 'read' | 'write' | 'append';
  content: string;
  /** 轨迹里那一步的序号，运行前的为 0。 */
  n: number;
}

const OPS: Record<string, SessionSnapshot['op']> = { 'fs.readFileSync': 'read', 'fs.writeFileSync': 'write', 'fs.appendFileSync': 'append' };

/**
 * 按顺序取出某个会话文件的快照。initial 是运行前的文件内容（没有这个文件就不传）。
 * 读文件不改内容，和上一份一样的读就不再算一份。
 */
export function sessionSnapshots(trace: TraceStep[], file: string, initial?: string): SessionSnapshot[] {
  const out: SessionSnapshot[] = initial == null ? [] : [{ op: 'start', content: initial, n: 0 }];
  for (const step of trace) {
    const snap = step.kind === 'tool' ? (step.file as { path?: string; content?: string } | undefined) : undefined;
    if (!snap || snap.path !== file || typeof snap.content !== 'string') continue;
    const op = OPS[String(step.name)] ?? 'write';
    const last = out[out.length - 1];
    if (op === 'read' && last && last.content === snap.content) continue;
    out.push({ op, content: snap.content, n: step.n });
  }
  return out;
}

/** 会话里的一条消息：Responses API 的一项（用户消息、助手回复、工具调用、工具结果……）。 */
export type SessionMessage = { role?: string; type?: string; content?: unknown; name?: string; arguments?: string; call_id?: string; output?: unknown; summary?: { text?: string }[] };

/**
 * 文件里的一行。kind：header 是 { type: "session" } 文件头；message 是 { type: "message", id, parentId, message }；
 * other 是能解析、但不是这两种的记录（比如直接写进去的消息本身）；broken 是 JSON.parse 会失败的行。
 */
export interface SessionLine {
  /** 第几行，从 1 开始。 */
  no: number;
  raw: string;
  kind: 'header' | 'message' | 'other' | 'broken';
  id?: string;
  parentId?: string | null;
  message?: SessionMessage;
  /** 比上一份快照新出现的行。 */
  fresh: boolean;
}

export interface ParsedSession {
  lines: SessionLine[];
  /** 这次写入把原来的内容换掉了（新内容不是在旧内容后面接着写的）。 */
  overwritten: boolean;
  /** 上一份快照有几行，overwritten 时用来说明丢了多少。 */
  previousLines: number;
}

const splitLines = (content: string) => {
  const lines = content.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
};

/**
 * 按行解析一份快照；previous 是上一份快照，用来标出新行、判断是不是整个覆盖了。
 * 不传 previous 就不标新行（运行前的文件）；传空字符串表示文件是这次新建的，每行都是新的。
 */
export function parseSession(content: string, previous?: string): ParsedSession {
  const prevLines = previous == null ? [] : splitLines(previous);
  // 旧内容是新内容的开头就是接着写的；不是，就是整个覆盖了
  const overwritten = previous != null && previous !== '' && !content.startsWith(previous);
  // 接着写时，旧的行原样保留；旧内容最后一行没写完的话，这一行被接上了，也算新的
  const keep = previous == null || content === previous ? Infinity : overwritten ? 0 : previous.endsWith('\n') ? prevLines.length : Math.max(0, prevLines.length - 1);
  const lines = splitLines(content).map((raw, i): SessionLine => {
    const base = { no: i + 1, raw, fresh: i >= keep };
    if (!raw.trim()) return { ...base, kind: 'other' };
    let entry: unknown;
    try { entry = JSON.parse(raw); } catch { return { ...base, kind: 'broken' }; }
    const e = (entry ?? {}) as { type?: unknown; id?: unknown; parentId?: unknown; message?: unknown };
    if (e.type === 'session') return { ...base, kind: 'header' };
    if (e.type === 'message' && typeof e.id === 'string' && e.message && typeof e.message === 'object') {
      return { ...base, kind: 'message', id: e.id, parentId: typeof e.parentId === 'string' ? e.parentId : null, message: e.message as SessionMessage };
    }
    return { ...base, kind: 'other' };
  });
  return { lines, overwritten, previousLines: prevLines.length };
}

/** 当前分支上的一条消息，连同从它分出去、不在当前分支上的其他子分支。 */
export interface BranchNode {
  line: SessionLine;
  /** 从这条消息分出去的其他分支，每条给出第一条消息和这条分支最后一条（切过去用的叶子）。 */
  forks: { first: SessionLine; leaf: SessionLine; size: number }[];
}

export interface SessionTree {
  /** 叶子：默认是文件里最后一条消息记录。 */
  leafId: string | null;
  /** 从开头走到叶子的消息，按对话顺序。 */
  branch: BranchNode[];
  /** 不在当前分支上的消息有几条。 */
  offBranch: number;
  /** 没有父记录的消息，除了分支的起点：parentId 指向了文件里没有的 id。 */
  orphans: SessionLine[];
}

/** 按 parentId 建树，从叶子走回开头。leafId 不传或找不到，就用最后一条消息记录。 */
export function sessionTree(lines: SessionLine[], leafId?: string | null): SessionTree {
  const messages = lines.filter((l) => l.kind === 'message');
  const byId = new Map(messages.map((l) => [l.id!, l]));
  const children = new Map<string | null, SessionLine[]>();
  for (const l of messages) {
    const parent = l.parentId != null && byId.has(l.parentId) ? l.parentId : null;
    children.set(parent, [...(children.get(parent) ?? []), l]);
  }
  const leaf = (leafId && byId.get(leafId)) || messages[messages.length - 1];
  if (!leaf) return { leafId: null, branch: [], offBranch: 0, orphans: [] };
  const path: SessionLine[] = [];
  const seen = new Set<string>();
  for (let at: SessionLine | undefined = leaf; at && !seen.has(at.id!); at = at.parentId != null ? byId.get(at.parentId) : undefined) {
    seen.add(at.id!);
    path.unshift(at);
  }
  const onPath = new Set(path.map((l) => l.id!));
  // 一棵子树里的消息数，和它最后写进文件的那条（切到这条分支时用作叶子）
  const subtree = (root: SessionLine) => {
    let size = 0, last = root;
    const stack = [root];
    const visited = new Set<string>();
    while (stack.length) {
      const l = stack.pop()!;
      if (visited.has(l.id!)) continue;
      visited.add(l.id!);
      size++;
      if (l.no > last.no) last = l;
      stack.push(...(children.get(l.id!) ?? []));
    }
    return { size, leaf: last };
  };
  const forksOf = (parent: string | null) => (children.get(parent) ?? []).filter((c) => !onPath.has(c.id!)).map((first) => ({ first, ...subtree(first) }));
  const branch = path.map((line) => ({ line, forks: forksOf(line.id!) }));
  // 根上的其他分支（另一段从头开始的对话）挂在第一条消息上
  if (branch.length) branch[0].forks.unshift(...forksOf(null).filter((f) => f.first.parentId == null));
  const orphans = messages.filter((l) => l.parentId != null && !byId.has(l.parentId));
  return { leafId: leaf.id!, branch, offBranch: messages.length - path.length, orphans };
}

/** 一行原文在界面上显示的类型标签。 */
export function lineLabel(
  line: SessionLine,
  labels?: { lineHeader: string; lineBroken: string; lineOther: string; lineEmpty: string },
): string {
  if (line.kind === 'header') return labels?.lineHeader ?? '文件头';
  if (line.kind === 'broken') return labels?.lineBroken ?? '写坏了';
  if (line.kind === 'other') return line.raw.trim() ? (labels?.lineOther ?? '不是消息记录') : (labels?.lineEmpty ?? '空行');
  return line.id ?? '';
}
