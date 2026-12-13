'use client';

import { useState } from 'react';
import {
  BookOpenIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleDotIcon,
  CircleIcon,
  CompassIcon,
  GaugeIcon,
  GitMergeIcon,
  HammerIcon,
  LayersIcon,
  RadioIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import type { HarnessPlanItem, HarnessSnapshot } from '@/lib/lessons/harness-view';

// 「Harness」页签：按轮次展示学员代码实际写进 harness.state 的状态，以及平台实测的相同前缀字节数。
// 不伪造任何学员代码没有写入的字段。

export function HarnessPanel({
  snapshots,
  running,
  hasRun,
}: {
  snapshots: HarnessSnapshot[];
  running: boolean;
  hasRun: boolean;
}) {
  const { messages, t } = useI18n();
  const hm = messages.harness;
  // pick：回看第几份快照；null 跟着最新的走
  const [pick, setPick] = useState<number | null>(null);
  const [rawOpen, setRawOpen] = useState(false);

  const anyContent = snapshots.some((s) => s.hasContent);

  if (snapshots.length === 0 || !anyContent) {
    return (
      <div className="min-h-0 flex-1 overflow-auto px-3.5 py-3 text-[13px] text-muted-foreground">
        {running ? hm.runningWaiting : hasRun ? hm.emptyAfterRun : hm.emptyBeforeRun}
      </div>
    );
  }

  const at = pick != null && pick < snapshots.length ? pick : snapshots.length - 1;
  const view = snapshots[at];
  const rawKeys = Object.keys(view.state);
  const hasPrefixSeries = snapshots.some((s) => s.sharedPrefixBytes !== undefined);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col text-[13px]">
      <div className="flex flex-none flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b px-3.5 py-2">
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label={hm.roundsAria}>
          {snapshots.map((s, i) => (
            <button
              key={`${s.round}:${s.n}`}
              type="button"
              aria-pressed={i === at}
              title={t(hm.roundTitle, { n: s.round })}
              onClick={() => setPick(i === snapshots.length - 1 ? null : i)}
              className={cn(
                'cursor-pointer rounded-full border px-2 font-mono text-[11px] leading-[18px] transition-colors hover:bg-muted',
                i === at && 'border-primary bg-primary text-primary-foreground hover:bg-primary',
              )}
            >
              #{s.round}
            </button>
          ))}
        </div>
        {pick != null && pick < snapshots.length - 1 ? (
          <button
            type="button"
            className="cursor-pointer text-xs text-primary hover:underline"
            onClick={() => setPick(null)}
          >
            {hm.backToLatest}
          </button>
        ) : running ? (
          <span className="flex items-center gap-1 text-xs text-role-agent">
            <RadioIcon className="size-3 motion-safe:animate-pulse" />
            {hm.live}
          </span>
        ) : null}
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-auto px-3.5 py-3">
        {!view.hasContent && !hasPrefixSeries ? (
          <p className="text-muted-foreground">{hm.emptyAfterRun}</p>
        ) : (
          <div className="flex min-w-0 flex-col gap-3">
            {(view.mode !== undefined || view.sharedPrefixBytes !== undefined) && (
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                {view.mode !== undefined && <ModePill mode={view.mode} label={hm.modeLabel} />}
                {view.sharedPrefixBytes !== undefined && (
                  <div className="inline-flex max-w-full min-w-0 flex-wrap items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-xs">
                    <GaugeIcon className="size-3.5 flex-none text-muted-foreground" />
                    <span className="text-muted-foreground">{hm.prefixLabel}</span>
                    <span dir="ltr" className="font-mono font-medium text-foreground tabular-nums">
                      {t(hm.prefixBytes, { bytes: view.sharedPrefixBytes })}
                    </span>
                  </div>
                )}
              </div>
            )}

            {hasPrefixSeries && (
              <PrefixSeriesSection
                snapshots={snapshots}
                activeIndex={at}
                onSelect={(i) => setPick(i === snapshots.length - 1 ? null : i)}
              />
            )}

            {view.plan !== undefined && <PlanSection items={view.plan} />}

            {view.skills !== undefined && (
              <section className="min-w-0 rounded-md border bg-background">
                <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                  <BookOpenIcon className="size-3.5 flex-none" />
                  <span>{hm.skillsLabel}</span>
                  <span className="ms-auto font-mono tabular-nums">{view.skills.length}</span>
                </div>
                {view.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 px-3 py-2">
                    {view.skills.map((skill) => (
                      <span
                        key={skill}
                        dir="ltr"
                        className="rounded-sm bg-muted px-2 py-0.5 font-mono text-xs text-foreground break-all"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {view.overlays !== undefined && (
              <section className="min-w-0 rounded-md border bg-background">
                <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                  <LayersIcon className="size-3.5 flex-none" />
                  <span>{hm.overlaysLabel}</span>
                  <span className="ms-auto font-mono tabular-nums">{view.overlays.length}</span>
                </div>
                <ul className="m-0 flex list-none flex-col divide-y p-0">
                  {view.overlays.map((ov) => (
                    <li key={ov.id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 px-3 py-2">
                      <span dir="ltr" className="font-mono text-xs font-medium text-foreground break-all">
                        {ov.id}
                      </span>
                      {ov.status && (
                        <span className="rounded-sm bg-muted px-1.5 py-px font-mono text-[11px] text-muted-foreground">
                          {ov.status}
                        </span>
                      )}
                      {ov.files && ov.files.length > 0 && (
                        <span dir="ltr" className="w-full font-mono text-[11.5px] break-all text-muted-foreground">
                          {ov.files.join(', ')}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {view.merge !== undefined && (
              <section className="min-w-0 rounded-md border bg-background">
                <div className="flex items-center gap-1.5 border-b bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                  <GitMergeIcon className="size-3.5 flex-none" />
                  <span>{hm.mergeLabel}</span>
                  {view.merge.status && (
                    <span
                      className={cn(
                        'ms-auto font-mono text-[11px]',
                        view.merge.conflicts && view.merge.conflicts.length > 0
                          ? 'text-destructive'
                          : view.merge.applied && view.merge.applied.length > 0
                            ? 'text-role-agent'
                            : 'text-foreground',
                      )}
                    >
                      {view.merge.status}
                    </span>
                  )}
                </div>
                {((view.merge.applied && view.merge.applied.length > 0) ||
                  (view.merge.conflicts && view.merge.conflicts.length > 0)) && (
                  <div className="flex min-w-0 flex-col gap-1.5 px-3 py-2 text-xs">
                    {view.merge.applied && view.merge.applied.length > 0 && (
                      <div className="min-w-0 break-all text-role-agent">
                        {t(hm.mergeApplied, { count: view.merge.applied.length })}:{' '}
                        <span dir="ltr" className="font-mono">
                          {view.merge.applied.join(', ')}
                        </span>
                      </div>
                    )}
                    {view.merge.conflicts && view.merge.conflicts.length > 0 && (
                      <div className="min-w-0 break-all text-destructive">
                        {t(hm.mergeConflicts, { count: view.merge.conflicts.length })}:{' '}
                        <span dir="ltr" className="font-mono">
                          {view.merge.conflicts.join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {rawKeys.length > 0 && (
              <Collapsible open={rawOpen} onOpenChange={setRawOpen}>
                <CollapsibleTrigger className="flex cursor-pointer items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
                  <ChevronRightIcon
                    className={cn('size-3.5 flex-none transition-transform', rawOpen && 'rotate-90')}
                  />
                  <span>{rawOpen ? hm.rawStateHide : hm.rawStateToggle}</span>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <pre
                    dir="ltr"
                    className="mt-1.5 m-0 max-w-full overflow-x-auto rounded-md border bg-code-surface px-2.5 py-2 text-left font-mono text-[11.5px] leading-relaxed text-foreground"
                  >
                    {JSON.stringify(view.state, null, 2)}
                  </pre>
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PrefixSeriesSection({
  snapshots,
  activeIndex,
  onSelect,
}: {
  snapshots: HarnessSnapshot[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const { messages, t } = useI18n();
  const hm = messages.harness;
  const rows = snapshots.map((snapshot, idx) => {
    const bytes = snapshot.sharedPrefixBytes;
    let prevMeasured: number | undefined;
    for (let j = idx - 1; j >= 0; j--) {
      if (snapshots[j].sharedPrefixBytes !== undefined) {
        prevMeasured = snapshots[j].sharedPrefixBytes;
        break;
      }
    }
    const delta =
      bytes !== undefined && prevMeasured !== undefined ? bytes - prevMeasured : undefined;
    return { snapshot, idx, bytes, delta };
  });

  return (
    <section
      data-testid="harness-prefix-series"
      className="min-w-0 overflow-hidden rounded-md border bg-background"
    >
      <div className="flex min-w-0 items-center gap-1.5 border-b bg-muted/40 px-3 py-1.5 text-xs font-medium text-muted-foreground">
        <GaugeIcon className="size-3.5 flex-none" />
        <span className="min-w-0 truncate">{hm.prefixPerRequestLabel}</span>
      </div>
      <ul className="m-0 flex list-none flex-col divide-y p-0">
        {rows.map(({ snapshot: s, idx, bytes, delta }) => {
          const active = idx === activeIndex;
          return (
            <li key={`${s.round}:${s.n}`} className="min-w-0">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(idx)}
                className={cn(
                  'flex w-full min-w-0 cursor-pointer flex-wrap items-center gap-x-2 gap-y-0.5 px-3 py-1.5 text-left text-xs transition-colors hover:bg-muted/50',
                  active && 'bg-muted/60 font-medium',
                )}
              >
                <span dir="ltr" className="font-mono text-[11.5px] text-muted-foreground tabular-nums">
                  #{s.round}
                </span>
                {bytes === undefined ? (
                  <span className="text-muted-foreground">{hm.prefixFirstRound}</span>
                ) : (
                  <span dir="ltr" className="font-mono text-foreground tabular-nums">
                    {t(hm.prefixBytes, { bytes })}
                  </span>
                )}
                {delta !== undefined && (
                  <span
                    dir="ltr"
                    className={cn(
                      'ms-auto font-mono text-[11px] tabular-nums',
                      delta > 0 && 'text-role-agent',
                      delta < 0 && 'text-destructive',
                      delta === 0 && 'text-muted-foreground',
                    )}
                  >
                    {delta > 0 ? '+' : delta < 0 ? '-' : ''}
                    {t(hm.prefixBytes, { bytes: Math.abs(delta) })}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ModePill({ mode, label }: { mode: string; label: string }) {
  const lower = mode.toLowerCase();
  const isPlan = lower === 'plan';
  const isBuild = lower === 'build';
  const Icon = isPlan ? CompassIcon : isBuild ? HammerIcon : SlidersHorizontalIcon;
  return (
    <div
      className={cn(
        'inline-flex min-w-0 items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs',
        isPlan && 'border-primary/40 bg-primary-soft text-primary-soft-foreground',
        isBuild && 'border-role-agent/40 bg-role-agent-soft text-role-agent',
        !isPlan && !isBuild && 'border-border bg-muted/60 text-foreground',
      )}
    >
      <Icon className="size-3.5 flex-none" />
      <span className="opacity-80">{label}</span>
      <span dir="ltr" className="font-mono font-medium">
        {mode}
      </span>
    </div>
  );
}

function PlanSection({ items }: { items: HarnessPlanItem[] }) {
  const { messages, t } = useI18n();
  const hm = messages.harness;
  const done = items.filter((it) => it.status === 'completed').length;
  const statusLabel = (status: string) => {
    if (status === 'completed') return hm.statusCompleted;
    if (status === 'in_progress') return hm.statusInProgress;
    if (status === 'pending') return hm.statusPending;
    return status;
  };
  return (
    <section className="min-w-0 rounded-md border bg-background">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-1.5 text-xs">
        <span className="font-medium text-muted-foreground">{hm.planLabel}</span>
        {items.length > 0 && (
          <span
            className={cn(
              'font-mono text-[11.5px] tabular-nums',
              done === items.length ? 'font-medium text-role-agent' : 'text-muted-foreground',
            )}
          >
            {t(hm.planProgress, { done, total: items.length })}
          </span>
        )}
      </div>
      {items.length === 0 ? (
        <p className="m-0 px-3 py-2 text-xs text-muted-foreground">{hm.planEmpty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y p-0">
          {items.map((item, idx) => {
            const completed = item.status === 'completed';
            const active = item.status === 'in_progress';
            return (
              <li
                key={item.id ?? `${idx}:${item.step}`}
                className={cn(
                  'flex min-w-0 items-start gap-2 px-3 py-2',
                  active && 'bg-status-amber-soft/50',
                )}
              >
                <span className="mt-0.5 flex-none">
                  {completed ? (
                    <CheckCircle2Icon className="size-3.5 text-role-agent" />
                  ) : active ? (
                    <CircleDotIcon className="size-3.5 text-status-amber" />
                  ) : (
                    <CircleIcon className="size-3.5 text-muted-foreground" />
                  )}
                </span>
                <span
                  className={cn(
                    'min-w-0 flex-1 break-words',
                    completed && 'text-muted-foreground line-through',
                    active && 'font-medium text-foreground',
                  )}
                >
                  {item.step}
                </span>
                <span
                  className={cn(
                    'flex-none rounded-sm px-1.5 py-px text-[11px] whitespace-nowrap',
                    completed && 'bg-role-agent-soft text-role-agent',
                    active && 'bg-status-amber-soft text-status-amber',
                    !completed && !active && 'bg-muted text-muted-foreground',
                  )}
                >
                  {statusLabel(item.status)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
