'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { REPLAY_LANES, type ReplayFrame } from '@/lib/project-course/trace-replay';

export interface TraceReplayPanelProps {
  frames: ReplayFrame[];
  /** 本课声明了次数上限时显示计数条。 */
  limits: { modelRequests: number; toolCalls: number; steps: number } | null;
  /** 回放到某一帧时调用，工作区用它把代码面板定位到这一帧的源码行。 */
  onFocusFrame: (frame: ReplayFrame) => void;
}

const STEP_MS = 1300;
const LANE_WIDTH = 34;

/**
 * 执行轨迹回放：一帧一帧播放消息往返，代码面板跟着高亮。
 * 父组件按运行 id 给它 key，新的一次运行会从头自动播放。
 */
export function TraceReplayPanel({ frames, limits, onFocusFrame }: TraceReplayPanelProps) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const total = frames.length;
  const last = Math.max(0, total - 1);
  const isPlaying = playing && current < last;
  const frame = frames[Math.min(current, last)];
  const listRef = useRef<HTMLOListElement>(null);

  const focusRef = useRef(onFocusFrame);
  useEffect(() => {
    focusRef.current = onFocusFrame;
  });
  useEffect(() => {
    if (frame) focusRef.current(frame);
  }, [frame]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = setTimeout(() => setCurrent(index => Math.min(index + 1, last)), STEP_MS / speed);
    return () => clearTimeout(timer);
  }, [isPlaying, current, last, speed]);

  // 只滚动帧列表本身；scrollIntoView 会连带滚动控制台，把输出区也推走。
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-replay-frame="${current}"]`);
    if (!list || !row) return;
    const top = row.offsetTop - list.offsetTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = top + row.offsetHeight - list.clientHeight;
    }
  }, [current]);

  const go = (index: number) => {
    setPlaying(false);
    setCurrent(Math.max(0, Math.min(last, index)));
  };

  if (!frame) return null;
  const used = frame.used;

  return (
    <div className="flex min-h-0 flex-col gap-2" aria-label="执行轨迹回放">
      <div className="flex items-center gap-1 border-b border-border pb-2">
        <Button variant="ghost" size="icon-xs" aria-label="回到开头" onClick={() => go(0)}>
          <SkipBack aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-xs" aria-label="上一帧" onClick={() => go(current - 1)}>
          <ChevronLeft aria-hidden="true" />
        </Button>
        <Button
          size="icon-xs"
          aria-label={isPlaying ? '暂停回放' : '播放回放'}
          onClick={() => {
            if (isPlaying) return setPlaying(false);
            if (current >= last) setCurrent(0);
            setPlaying(true);
          }}
        >
          {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <Button variant="ghost" size="icon-xs" aria-label="下一帧" onClick={() => go(current + 1)}>
          <ChevronRight aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-xs" aria-label="跳到结尾" onClick={() => go(last)}>
          <SkipForward aria-hidden="true" />
        </Button>
        <input
          type="range"
          aria-label="回放进度"
          min={0}
          max={last}
          value={current}
          onChange={event => go(Number(event.target.value))}
          className="mx-2 min-w-0 flex-1 accent-[var(--primary)]"
        />
        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
          {current + 1}/{total}
        </span>
        <button
          type="button"
          onClick={() => setSpeed(value => (value === 1 ? 2 : value === 2 ? 0.5 : 1))}
          className="ml-1 rounded px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground hover:bg-muted"
          aria-label={`回放速度 ${speed} 倍，点击切换`}
        >
          {speed}×
        </button>
      </div>

      <p
        aria-live="polite"
        className={cn('min-h-9 text-xs leading-relaxed', frame.error ? 'text-destructive' : 'text-foreground')}
      >
        {frame.narration}
        {frame.focus?.file ? (
          <span className="ml-1.5 font-mono text-[11px] text-muted-foreground">
            {frame.focus.file}:{frame.focus.line}
          </span>
        ) : null}
      </p>

      {limits ? (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          <Meter label="模型请求" used={used.modelRequests} limit={limits.modelRequests} />
          <Meter label="工具尝试" used={used.toolCalls} limit={limits.toolCalls} />
          <Meter label="总步骤" used={used.modelRequests + used.toolCalls} limit={limits.steps} />
        </div>
      ) : null}

      <div className="flex items-center gap-2 pl-1 text-[11px] text-muted-foreground">
        <div className="flex shrink-0" style={{ width: LANE_WIDTH * REPLAY_LANES.length }}>
          {REPLAY_LANES.map(lane => (
            <span key={lane} className="text-center" style={{ width: LANE_WIDTH }}>
              {lane.replace('你的', '')}
            </span>
          ))}
        </div>
      </div>

      <ol ref={listRef} className="relative max-h-48 overflow-auto">
        {frames.map((item, index) => {
          if (index > current) return null;
          const active = index === current;
          return (
            <li key={index} data-replay-frame={index}>
              <button
                type="button"
                onClick={() => go(index)}
                aria-current={active ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-2 rounded-md py-1 pl-1 pr-2 text-left text-xs transition-colors',
                  active ? 'bg-[var(--line-focus-bg)]' : 'hover:bg-muted/60',
                )}
              >
                <LaneArrow frame={item} active={active} />
                <span
                  className={cn(
                    'min-w-0 truncate',
                    item.error ? 'font-medium text-destructive' : active ? 'font-medium text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** 四条泳道上的一条箭头：起点是圆点，终点是箭头；同一泳道内的事件只画一个点。 */
function LaneArrow({ frame, active }: { frame: ReplayFrame; active: boolean }) {
  const width = LANE_WIDTH * REPLAY_LANES.length;
  const center = (lane: number) => lane * LANE_WIDTH + LANE_WIDTH / 2;
  const x1 = center(frame.from);
  const x2 = center(frame.to);
  const color = frame.error ? 'var(--destructive)' : active ? 'var(--primary)' : 'var(--muted-foreground)';
  const self = frame.from === frame.to;
  const dir = x2 > x1 ? 1 : -1;
  return (
    <svg width={width} height={14} viewBox={`0 0 ${width} 14`} aria-hidden="true" className="shrink-0">
      {REPLAY_LANES.map((_, lane) => (
        <line key={lane} x1={center(lane)} x2={center(lane)} y1={0} y2={14} stroke="var(--border)" />
      ))}
      {self ? (
        <circle cx={x1} cy={7} r={3.5} fill={color} />
      ) : (
        <g className={active ? 'trace-replay-draw' : undefined} style={{ color }}>
          <circle cx={x1} cy={7} r={2.5} fill={color} />
          <line x1={x1} x2={x2 - dir * 4} y1={7} y2={7} stroke={color} strokeWidth={1.5} pathLength={1} />
          <path d={`M ${x2} 7 l ${-dir * 5} -3.5 v 7 z`} fill={color} />
        </g>
      )}
    </svg>
  );
}

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const full = used >= limit;
  return (
    <div className="flex items-center gap-1.5 text-[11px]">
      <span className="text-muted-foreground">{label}</span>
      <span className="flex gap-0.5">
        {Array.from({ length: limit }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-2 w-3.5 rounded-[2px] border transition-colors duration-300 motion-reduce:transition-none',
              index < used ? (full ? 'border-amber-500 bg-amber-500' : 'border-primary bg-primary') : 'border-border',
            )}
          />
        ))}
      </span>
      <span className={cn('font-mono tabular-nums', full && 'text-amber-700 dark:text-amber-400')}>
        {used}/{limit}
      </span>
    </div>
  );
}
