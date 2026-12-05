import type { ExecutionStatus, SourceLocation, TraceEvent } from '../execution/types';

// 轨迹回放：把一次运行的事件整理成一帧一帧的消息往返，供工作区按顺序播放。
// 只依赖事件本身，不针对某一课写规则。

export const REPLAY_LANES = ['用户', '你的代码', '模型', '工具'] as const;
export type ReplayLane = 0 | 1 | 2 | 3;

export interface ReplayFrame {
  /** 对应的原始事件；合并的流式片段取第一段，补出的开头和失败帧没有。 */
  eventId?: string;
  kind: TraceEvent['kind'] | 'ask' | 'stream' | 'stopped';
  from: ReplayLane;
  to: ReplayLane;
  label: string;
  narration: string;
  error?: boolean;
  /** 回放到这一帧时，代码面板要高亮的位置。 */
  focus?: SourceLocation;
  /** 这一帧的完整调用链，由内到外。 */
  stack: SourceLocation[];
  detail?: unknown;
  /** 截至这一帧（含）的累计次数。 */
  used: { modelRequests: number; toolCalls: number };
}

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};

function stackOf(event: TraceEvent): SourceLocation[] {
  if (event.stack?.length) return event.stack;
  return event.source ? [event.source] : [];
}

/**
 * 本课值得看的文件：对话里列出的相关文件，加上练习起点和参考实现之间改动过的文件。
 * 回放时代码高亮优先落在这些文件里。
 */
export function replayFocusFiles(
  starterFiles: Record<string, string>,
  referenceFiles: Record<string, string>,
  relatedFiles: readonly string[] = [],
): string[] {
  const changed = Object.keys({ ...starterFiles, ...referenceFiles }).filter(
    file => starterFiles[file] !== referenceFiles[file],
  );
  return [...new Set([...relatedFiles, ...changed])];
}

/**
 * 从调用链里挑出要高亮的那一帧：由内到外找第一帧落在本课文件里的。
 * 最内层通常是 adapters.model / adapters.tool 的薄封装，跳过它才能看到循环里是哪一行在调用。
 * 一帧都不在本课文件里时，退回最内层。
 */
export function chooseFocus(stack: SourceLocation[], focusFiles: readonly string[]): SourceLocation | undefined {
  return stack.find(frame => frame.file && focusFiles.includes(frame.file)) ?? stack[0];
}

function describeQuery(args: unknown): string {
  const values = Object.values(record(args)).filter(value => typeof value === 'string' || typeof value === 'number');
  return values.length ? values.join(' ') : '';
}

function parseArgs(text: unknown): unknown {
  if (typeof text !== 'string') return text;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function requestSize(input: unknown): number {
  const body = record(input).input;
  return Array.isArray(body) ? body.length : 1;
}

function summarizeToolOutput(output: unknown): string {
  const value = record(output);
  if (value.ok === false && typeof value.code === 'string') return `失败 · ${value.code}`;
  const fact = record(value.fact ?? value);
  if (fact.status === 'empty') return '没有记录';
  if (typeof fact.amountCents === 'number') return `${fact.amountCents} 分`;
  if (typeof output === 'string') return output.length > 24 ? `${output.slice(0, 24)}…` : output;
  return '返回结果';
}

export interface BuildReplayInput {
  input: string;
  events: TraceEvent[];
  status?: ExecutionStatus;
  error?: string;
  errorSource?: SourceLocation;
  /** 见 replayFocusFiles。 */
  focusFiles?: readonly string[];
}

export function buildReplayFrames({ input, events, status, error, errorSource, focusFiles = [] }: BuildReplayInput): ReplayFrame[] {
  const frames: ReplayFrame[] = [];
  const used = { modelRequests: 0, toolCalls: 0 };
  const push = (frame: Omit<ReplayFrame, 'used' | 'focus' | 'stack'>, stack: SourceLocation[] = []) =>
    frames.push({ ...frame, stack, focus: chooseFocus(stack, focusFiles), used: { ...used } });

  push({
    kind: 'ask',
    from: 0,
    to: 1,
    label: input || '开始运行',
    narration: input ? `用户输入“${input}”，工程的入口函数开始执行。` : '工程的入口函数开始执行。',
  });

  for (let index = 0; index < events.length; index++) {
    const event = events[index];
    const stack = stackOf(event);
    switch (event.kind) {
      case 'model-request': {
        used.modelRequests++;
        const size = requestSize(event.input);
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 2,
            label: `第 ${used.modelRequests} 次模型请求 · ${size} 条消息`,
            narration:
              used.modelRequests === 1
                ? '代码发出第一次模型请求，带上系统指令、用户问题和可用工具的描述。'
                : `第 ${used.modelRequests} 次模型请求，带上了 ${size} 条消息，包括之前的调用和工具回执。`,
            detail: event.input,
          },
          stack,
        );
        break;
      }
      case 'text-delta': {
        let text = '';
        let count = 0;
        const firstId = event.id;
        while (index < events.length && events[index].kind === 'text-delta') {
          const output = events[index].output;
          if (typeof output === 'string') text += output;
          count++;
          index++;
        }
        index--;
        push(
          {
            eventId: firstId,
            kind: 'stream',
            from: 2,
            to: 2,
            label: `流式输出 ${count} 段`,
            narration: '模型一边生成一边把文字传回来，这些片段会拼成这次回复。',
            detail: text,
          },
          stack,
        );
        break;
      }
      case 'model-response': {
        const output = record(event.output).output;
        const calls = (Array.isArray(output) ? output : []).map(record).filter(item => item.type === 'function_call');
        const targets = calls.map(call => describeQuery(parseArgs(call.arguments))).filter(Boolean);
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 2,
            to: 1,
            label: calls.length ? `要调用 ${calls.length} 个工具` : '给出回答',
            narration: calls.length
              ? `模型要先调用 ${calls.length} 次工具${targets.length ? `（${targets.join('、')}）` : ''}，拿到数据再回答。`
              : '模型这次直接给出回答，没有调用工具。',
            detail: event.output,
          },
          stack,
        );
        break;
      }
      case 'tool-call': {
        used.toolCalls++;
        const target = describeQuery(event.input);
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 3,
            label: `${event.label}(${target})`,
            narration: `代码执行工具 ${event.label}${event.callId ? `，调用标识 ${event.callId}` : ''}。`,
            detail: event.input,
          },
          stack,
        );
        break;
      }
      case 'tool-result':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 3,
            to: 1,
            label: summarizeToolOutput(event.output),
            narration: '工具返回了结果。代码把它和调用标识配成一对，下一次模型请求会带上它。',
            detail: event.output,
          },
          stack,
        );
        break;
      case 'tool-reuse':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 1,
            label: event.label,
            narration: '这次没有重新执行工具，直接复用了之前的结果。',
            detail: event.output,
          },
          stack,
        );
        break;
      case 'mcp-message': {
        const sent = record(event.output).direction === 'sent';
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: sent ? 1 : 3,
            to: sent ? 3 : 1,
            label: event.label,
            narration: sent ? '代码向 MCP 服务发出一条消息。' : 'MCP 服务回了一条消息。',
            detail: event.output,
          },
          stack,
        );
        break;
      }
      case 'analysis-start':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 3,
            label: event.label,
            narration: '代码把分析交给受限执行环境，它有自己的时间和资源上限。',
            detail: event.output,
          },
          stack,
        );
        break;
      case 'analysis-result':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 3,
            to: 1,
            label: event.label,
            narration: '受限分析结束，结果回到代码里。',
            detail: event.output,
          },
          stack,
        );
        break;
      case 'wait-start':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 1,
            label: `等待 ${record(event.input).ms ?? ''} ms`,
            narration: '代码先等一会儿再继续，常见于失败后的重试间隔。',
            detail: event.input,
          },
          stack,
        );
        break;
      case 'final':
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: 1,
            to: 0,
            label: '返回结果',
            narration: '入口函数返回，结果交给用户。',
            detail: event.output,
          },
          stack,
        );
        break;
      case 'error': {
        const fromModel = event.label.startsWith('模型');
        const fromTool = !fromModel && event.callId !== undefined;
        push(
          {
            eventId: event.id,
            kind: event.kind,
            from: fromModel ? 2 : fromTool ? 3 : 1,
            to: 1,
            label: event.label,
            narration: `这一步失败了：${event.error ?? event.label}`,
            error: true,
            detail: event.error,
          },
          stack,
        );
        break;
      }
      default:
        // log、wait-end、analysis-log、mcp-state 留在列表视图里看，回放时跳过。
        break;
    }
  }

  if (status && status !== 'completed') {
    const code = error?.split('：')[0];
    push(
      {
        kind: 'stopped',
        from: 1,
        to: 0,
        label: code || (status === 'stopped' ? '已停止' : '运行失败'),
        narration: error ? `运行在这里停下：${error}` : '运行没有正常结束。',
        error: true,
        detail: error,
      },
      errorSource ? [errorSource] : [],
    );
    // 报错位置直接来自异常本身，比按调用链挑出来的层更准确。
    const last = frames[frames.length - 1];
    if (errorSource) last.focus = errorSource;
  }
  return frames;
}

/** 读出工程里 src/limits.ts 声明的次数上限，没有这个文件的课时返回 null。 */
export function readLoopLimits(files: Record<string, string>): { modelRequests: number; toolCalls: number; steps: number } | null {
  const match = files['src/limits.ts']?.match(/modelRequests:\s*(\d+),\s*toolCalls:\s*(\d+),\s*steps:\s*(\d+)/);
  return match ? { modelRequests: Number(match[1]), toolCalls: Number(match[2]), steps: Number(match[3]) } : null;
}
