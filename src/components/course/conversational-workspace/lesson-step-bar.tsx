'use client';

import { Check, Maximize2, Minimize2 } from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import type { LessonStep } from '@/lib/project-course/workspace-helpers';

export interface LessonStepAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

export interface LessonStepBarProps {
  steps: { id: LessonStep; label: string }[];
  /** 学习者实际推进到的步骤，决定哪些步骤可以点回去看。 */
  reachedStep: LessonStep;
  /** 当前显示的步骤，可能是点回去查看的较早步骤。 */
  viewStep: LessonStep;
  passed: boolean;
  guidance: string;
  action?: LessonStepAction;
  secondaryAction?: { label: string; onClick: () => void };
  expanded: boolean;
  onSelectStep: (step: LessonStep) => void;
  onToggleExpanded: () => void;
}

/**
 * 分步聚焦工作区的步骤条：显示四个步骤、这一步要做什么，以及唯一的主操作。
 * "全部展开"恢复同时显示所有面板的布局。
 */
export function LessonStepBar({
  steps,
  reachedStep,
  viewStep,
  passed,
  guidance,
  action,
  secondaryAction,
  expanded,
  onSelectStep,
  onToggleExpanded,
}: LessonStepBarProps) {
  const reachedIndex = steps.findIndex(step => step.id === reachedStep);

  return (
    <div
      aria-label="本课学习步骤"
      className="flex h-11 shrink-0 items-center gap-4 border-b border-border bg-background px-4"
    >
      <ol className="flex shrink-0 items-center gap-1.5">
        {steps.map((step, index) => {
          const done = index < reachedIndex || (passed && index === reachedIndex);
          const current = step.id === viewStep;
          const reachable = index <= reachedIndex;
          return (
            <li key={step.id} className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!reachable}
                aria-current={current ? 'step' : undefined}
                onClick={() => onSelectStep(step.id)}
                className={cn(
                  'inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs transition-colors',
                  current && 'bg-primary font-semibold text-primary-foreground',
                  !current && done && 'bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)] hover:bg-[var(--primary-soft)]/80',
                  !current && !done && reachable && 'text-foreground hover:bg-muted',
                  !reachable && 'cursor-default text-muted-foreground/60',
                )}
              >
                <span className="inline-flex size-4 items-center justify-center font-mono text-[11px]">
                  {done && !current ? <Check className="size-3" aria-hidden="true" /> : index + 1}
                </span>
                {step.label}
              </button>
              {index < steps.length - 1 ? <span aria-hidden="true" className="h-px w-3 bg-border" /> : null}
            </li>
          );
        })}
      </ol>

      <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={guidance}>
        {guidance}
      </p>

      <div className="flex shrink-0 items-center gap-2">
        {secondaryAction ? (
          <Button variant="ghost" size="sm" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        ) : null}
        {action ? (
          <Button size="sm" disabled={action.disabled} onClick={action.onClick}>
            {action.label}
          </Button>
        ) : null}
        <Button
          variant="ghost"
          size="icon-sm"
          aria-pressed={expanded}
          aria-label={expanded ? '只显示当前步骤需要的面板' : '全部展开：同时显示所有面板'}
          title={expanded ? '只显示当前步骤需要的面板' : '全部展开：同时显示所有面板'}
          onClick={onToggleExpanded}
        >
          {expanded ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
        </Button>
      </div>
    </div>
  );
}
