'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Lightbulb,
  PanelLeftClose,
  Play,
  RotateCcw,
  SendHorizontal,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { computeProjectDiffSummary } from '@/lib/code-view';
import {
  getSnapshotProject,
  resolveCodeAnchor,
  type CodeAnchor,
  type IntentCriterion,
  type LessonConversation,
  type SnapshotTarget,
  type VerificationAction,
} from '@/lib/project-course/conversation';
import type {
  ConversationTurnRecord,
  LessonConversationRecord,
} from '@/lib/project-course/conversation-store';
import { isConversationalLesson, type ProjectLesson } from '@/lib/project-course/guide';
import { activeCriteriaForState, matchCriterion } from '@/lib/project-course/intent-matcher';
import { cn } from '@/lib/utils';

export interface ConversationPaneProps {
  lesson: ProjectLesson;
  record: LessonConversationRecord;
  storageError: string | null;
  activeFile: string;
  sandboxRunning: boolean;
  onCollapseLeft: () => void;
  onObserveStarter: () => void;
  onSubmitPrompt: (promptText: string) => Promise<void>;
  onResetConversation: () => Promise<void>;
  onRetryStorage: () => Promise<void>;
  onLocateAnchor: (anchor: CodeAnchor) => void;
  onSelectPatchFile: (filePath: string, snapshot: SnapshotTarget) => void;
  onVerificationAction: (action: VerificationAction) => void;
}

function formatAnchorLabel(lesson: ProjectLesson, anchor: CodeAnchor): string {
  const resolved = resolveCodeAnchor(lesson, anchor);
  if (resolved.ok) {
    return resolved.startLine === resolved.endLine
      ? `${anchor.file}:L${resolved.startLine}`
      : `${anchor.file}:L${resolved.startLine}-${resolved.endLine}`;
  }
  return anchor.file;
}

function getRecommendedPrompt(
  conversation: LessonConversation,
  phase: LessonConversationRecord['phase'],
  roundIndex: number,
  preferFull = false,
): string {
  if (conversation.mode === 'single-round') return conversation.referencePrompt;
  if (conversation.mode === 'two-round') {
    if (phase === 'round-1') return conversation.round2.referencePrompt;
    return preferFull ? conversation.round2.fullReferencePrompt : conversation.round1.partialPrompt;
  }
  const index = Math.min(roundIndex, conversation.rounds.length - 1);
  return conversation.rounds[index]?.referencePrompt ?? '';
}

function computeTurnPatchFiles(
  lesson: ProjectLesson,
  turn: ConversationTurnRecord,
  prevSnapshot: SnapshotTarget,
) {
  if (
    !isConversationalLesson(lesson) ||
    lesson.conversation.mode === 'diagnostic' ||
    !turn.snapshot ||
    turn.kind === 'feedback'
  ) {
    return [];
  }
  const fromProject = getSnapshotProject(lesson, prevSnapshot) ?? lesson.starter;
  const toProject = getSnapshotProject(lesson, turn.snapshot) ?? lesson.reference;
  if (fromProject === toProject) return [];
  return computeProjectDiffSummary(fromProject, toProject).changedFiles;
}

function turnMetaLabel(turn: ConversationTurnRecord): string {
  switch (turn.kind) {
    case 'intermediate':
      return '第 1 轮 · 已生成初版快照';
    case 'fast-forward':
      return '首轮条件齐备 · 已直达参考实现';
    case 'advance':
      return turn.snapshot === 'reference' ? '已生成本课参考实现' : '已完成本轮诊断';
    case 'diagnostic-round':
      return `第 ${(turn.roundIndex ?? 1)} 轮诊断已确认`;
    case 'feedback':
      return '待补充工程要素';
    default:
      return '';
  }
}

export function ConversationPane({
  lesson,
  record,
  storageError,
  activeFile,
  sandboxRunning,
  onCollapseLeft,
  onObserveStarter,
  onSubmitPrompt,
  onResetConversation,
  onRetryStorage,
  onLocateAnchor,
  onSelectPatchFile,
  onVerificationAction,
}: ConversationPaneProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [draftText, setDraftText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [challengeCriteriaRevealed, setChallengeCriteriaRevealed] = useState(false);
  const [preferFullHint, setPreferFullHint] = useState(false);
  const [checkedChecklist, setCheckedChecklist] = useState<Record<number, boolean>>({});

  const isConversational = isConversationalLesson(lesson);
  const conversation = isConversational ? lesson.conversation : null;
  const isCompleted = record.phase === 'completed';

  const activeCriteria = useMemo<IntentCriterion[]>(() => {
    if (!conversation || isCompleted) return [];
    return activeCriteriaForState(conversation, {
      phase: record.phase,
      roundIndex: record.roundIndex,
    });
  }, [conversation, isCompleted, record.phase, record.roundIndex]);

  const baseCriteriaIds = useMemo(() => {
    if (conversation?.mode === 'two-round' && record.phase === 'unstarted') {
      return new Set(conversation.round1.baseCriteria.map(item => item.id));
    }
    return null;
  }, [conversation, record.phase]);

  const lastFeedbackMissing = useMemo(() => {
    const last = record.turns.at(-1);
    if (last?.role === 'assistant' && last.kind === 'feedback') {
      return new Set(last.missingIds ?? []);
    }
    return new Set<string>();
  }, [record.turns]);

  const shouldShowCriteriaNames =
    !conversation ||
    conversation.promptScaffold === 'guided' ||
    challengeCriteriaRevealed ||
    record.failedAttempts > 0 ||
    hintOpen;

  const currentDiagnosticQuestion = useMemo(() => {
    if (conversation?.mode !== 'diagnostic' || isCompleted) return null;
    const index = Math.min(record.roundIndex, conversation.rounds.length - 1);
    return {
      index,
      total: conversation.rounds.length,
      text: conversation.rounds[index]?.question ?? '',
    };
  }, [conversation, isCompleted, record.roundIndex]);

  const turnPatches = useMemo(() => {
    const results: ReturnType<typeof computeTurnPatchFiles>[] = [];
    let previous: SnapshotTarget = 'starter';
    for (const turn of record.turns) {
      if (turn.role === 'assistant' && turn.kind !== 'feedback' && turn.snapshot) {
        results.push(computeTurnPatchFiles(lesson, turn, previous));
        previous = turn.snapshot;
      } else {
        results.push([]);
      }
    }
    return results;
  }, [lesson, record.turns]);

  useEffect(() => {
    if (!scrollRef.current || record.turns.length === 0) return;
    const el = scrollRef.current;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [record.turns.length]);

  async function handleSend(overrideText?: string) {
    const text = (overrideText ?? draftText).trim();
    if (!text || submitting || !isConversational || isCompleted) return;
    setSubmitting(true);
    setHintOpen(false);
    try {
      await onSubmitPrompt(text);
      setDraftText('');
      setPreferFullHint(false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleFillReferencePrompt(useFull = false) {
    if (!conversation || isCompleted) return;
    const prompt = getRecommendedPrompt(conversation, record.phase, record.roundIndex, useFull);
    setDraftText(prompt);
    setHintOpen(false);
    setChallengeCriteriaRevealed(true);
    textareaRef.current?.focus();
  }

  if (!isConversational || !conversation) {
    return (
      <section className="flex h-full min-h-0 flex-col bg-background">
        <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-6">
          <span className="text-xs font-medium text-muted-foreground">课时导学（兼容只读）</span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="收起左侧导学栏"
            onClick={onCollapseLeft}
          >
            <PanelLeftClose className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <h1 className="text-xl font-semibold tracking-[-0.03em] text-foreground">{lesson.title}</h1>
          <div className="mt-4 flex flex-col gap-3 text-sm leading-relaxed text-foreground/85">
            {lesson.blocks?.map((block, index) => (
              <p key={index}>
                {'text' in block ? block.text : null}
              </p>
            ))}
          </div>
        </div>
      </section>
    );
  }

  const modeBadge =
    conversation.mode === 'two-round'
      ? '两轮边界实验'
      : conversation.mode === 'diagnostic'
        ? '诊断观察课'
        : '单轮对话构建';

  const recommendedPreview = getRecommendedPrompt(
    conversation,
    record.phase,
    record.roundIndex,
    preferFullHint,
  );

  return (
    <section
      aria-label="导学与编码对话流"
      className="relative flex h-full min-h-0 flex-col bg-background"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-6">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--role-builder-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--role-builder)]">
            <Bot className="size-3.5" aria-hidden="true" />
            <span>{modeBadge}</span>
          </span>
          {conversation.promptScaffold === 'challenge' ? (
            <span className="rounded-[5px] border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              独立拟定挑战
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label="收起左侧导学栏"
          title="收起左侧导学栏"
          onClick={onCollapseLeft}
          className="text-muted-foreground hover:text-foreground"
        >
          <PanelLeftClose className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      <div
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-6 py-4"
      >
        {/* LessonIntro */}
        <header className="flex flex-col gap-2">
          <h1 className="text-[20px] leading-[1.32] font-semibold tracking-[-0.03em] text-foreground">
            {lesson.title}
          </h1>
          <p className="text-sm leading-[1.68] text-foreground/85">
            {conversation.intro.summary}
          </p>

          <div className="mt-1 rounded-[6px] border border-border bg-[var(--bg-canvas)] px-3 py-2.5 text-[13px] leading-[1.64] text-muted-foreground">
            <p>{conversation.intro.scaffoldNotice.text}</p>
            {conversation.intro.scaffoldNotice.anchors?.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {conversation.intro.scaffoldNotice.anchors.map((anchor, index) => (
                  <button
                    key={`${anchor.file}-${index}`}
                    type="button"
                    onClick={() => onLocateAnchor(anchor)}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-background px-1.5 py-0.5 font-mono text-xs text-foreground transition-colors hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
                  >
                    <Code2 className="size-3 text-primary" aria-hidden="true" />
                    <span>{formatAnchorLabel(lesson, anchor)}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {conversation.intro.notes?.length ? (
            <div className="mt-0.5 flex flex-col divide-y divide-border border-y border-border">
              {conversation.intro.notes.map((note, index) => (
                <details key={index} className="group py-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[13px] font-medium text-muted-foreground hover:text-foreground">
                    <span>{note.title}</span>
                    <ChevronRight
                      className="size-3.5 shrink-0 transition-transform group-open:rotate-90"
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="mt-1.5 text-[13px] leading-[1.66] text-foreground/80">
                    {note.body}
                  </p>
                </details>
              ))}
            </div>
          ) : null}
        </header>

        {/* Soft-guidance starter observation strip */}
        <section
          aria-label="观察练习起点"
          className="flex flex-col gap-2 border-y border-border py-2.5 text-[13px] leading-[1.6]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-foreground">先观察练习起点</span>
            <div className="flex items-center gap-2">
              {record.observedStarter ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--role-agent)]">
                  <CheckCircle2 className="size-3.5" aria-hidden="true" />
                  <span>已运行观察</span>
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={sandboxRunning}
                onClick={onObserveStarter}
                className="gap-1"
              >
                <Play className="size-3" aria-hidden="true" />
                <span>
                  {conversation.mode === 'diagnostic' ? '运行当前场景' : '运行练习起点'}
                </span>
              </Button>
            </div>
          </div>
          <p className="text-foreground/85">{conversation.intro.observe.prompt}</p>
          <p className="text-xs text-muted-foreground">
            预期现象：{conversation.intro.observe.expectedPhenomenon}
          </p>
          {conversation.intro.observe.anchor ? (
            <div>
              <button
                type="button"
                onClick={() => onLocateAnchor(conversation.intro.observe.anchor!)}
                className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground transition-colors hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
              >
                <Code2 className="size-3 text-primary" aria-hidden="true" />
                <span>定位起点代码：{formatAnchorLabel(lesson, conversation.intro.observe.anchor)}</span>
              </button>
            </div>
          ) : null}
        </section>

        {/* Conversation Turns */}
        {record.turns.map((turn, turnIndex) => {
          if (turn.role === 'learner') {
            return (
              <div
                key={turn.id}
                data-turn-role="learner"
                className="rounded-[7px] bg-muted px-3 py-2.5 text-sm leading-[1.64] text-foreground"
              >
                <div className="mb-1 flex items-center justify-between text-xs font-medium text-muted-foreground">
                  <span>{conversation.mode === 'diagnostic' ? '我的诊断结论' : '我的开发提示词'}</span>
                </div>
                <p className="whitespace-pre-wrap">{turn.text}</p>
              </div>
            );
          }

          const patchFiles = turnPatches[turnIndex] ?? [];
          const isFeedback = turn.kind === 'feedback';

          return (
            <article
              key={turn.id}
              data-turn-role="assistant"
              data-turn-kind={turn.kind}
              className="flex flex-col gap-2.5 pt-0.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--role-builder-soft)] px-2 py-0.5 font-semibold text-[var(--role-builder)]">
                  <Bot className="size-3.5" aria-hidden="true" />
                  <span>模拟编码助手</span>
                </span>
                <span className="text-muted-foreground">{turnMetaLabel(turn)}</span>
              </div>

              {isFeedback ? (
                <div className="flex flex-col gap-2 rounded-[6px] border border-[var(--status-amber)]/35 bg-[var(--status-amber-soft)] px-3 py-2.5 text-[13px] leading-[1.64] text-foreground">
                  <div className="flex items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 size-4 shrink-0 text-[var(--status-amber)]"
                      aria-hidden="true"
                    />
                    <p>{turn.text}</p>
                  </div>
                  {turn.showFallbackPrompt && turn.recommendedPrompt && !isCompleted ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => void handleSend(turn.recommendedPrompt)}
                        className="border-[var(--status-amber)] bg-background text-foreground hover:bg-muted"
                      >
                        <Sparkles className="size-3 text-[var(--status-amber)]" aria-hidden="true" />
                        <span>使用推荐开发提示词继续</span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <>
                  {/* 1. One-sentence confirmation */}
                  <p className="text-sm leading-[1.66] text-foreground">
                    {turn.assistantTurn?.intentSummary ?? turn.text}
                  </p>

                  {turn.fastForwardNote ? (
                    <p className="rounded-[5px] border border-[var(--role-agent)]/30 bg-[var(--role-agent-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--role-agent)]">
                      {turn.fastForwardNote}
                    </p>
                  ) : null}

                  {/* 2. Clickable changed file badges */}
                  {patchFiles.length > 0 && turn.snapshot ? (
                    <div className="flex flex-wrap gap-1.5" aria-label="本次变更文件">
                      {patchFiles.map(file => {
                        const isSelected = activeFile === file.path;
                        return (
                          <button
                            key={file.path}
                            type="button"
                            data-active={isSelected ? 'true' : undefined}
                            onClick={() => onSelectPatchFile(file.path, turn.snapshot!)}
                            className={cn(
                              'inline-flex items-center gap-2 rounded-[5px] border px-2.5 py-1 font-mono text-xs tabular-nums transition-colors',
                              isSelected
                                ? 'border-primary bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-foreground)]'
                                : 'border-border bg-[var(--code-surface)] text-foreground hover:border-primary/60',
                            )}
                          >
                            <span>{file.path}</span>
                            <span className="text-[var(--diff-add-num)]">+{file.additions}</span>
                            {file.deletions > 0 ? (
                              <span className="text-[var(--diff-del-num)]">-{file.deletions}</span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}

                  {/* 3. Line-anchored engineering callouts */}
                  {turn.assistantTurn?.callouts?.length ? (
                    <div className="flex flex-col gap-2 border-l-2 border-border pl-3">
                      {turn.assistantTurn.callouts.map((callout, idx) => (
                        <div key={idx} className="text-[13px] leading-[1.64] text-foreground/85">
                          <button
                            type="button"
                            onClick={() => onLocateAnchor(callout.anchor)}
                            className="mr-1.5 inline-flex items-center rounded-[4px] border border-border bg-muted px-1.5 py-0 font-mono text-xs text-foreground transition-colors hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
                          >
                            {formatAnchorLabel(lesson, callout.anchor)}
                          </button>
                          <span>{callout.text}</span>
                          {callout.simulationNote ? (
                            <p className="mt-1 text-xs text-muted-foreground">
                              模拟边界：{callout.simulationNote}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {/* 4. Next-step verification action */}
                  {turn.assistantTurn?.nextAction ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        disabled={sandboxRunning}
                        onClick={() => onVerificationAction(turn.assistantTurn!.nextAction)}
                        className="gap-1.5 border-primary/40 text-foreground hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
                      >
                        <span>{turn.assistantTurn.nextAction.label}</span>
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </article>
          );
        })}

        {/* Active diagnostic round prompt */}
        {currentDiagnosticQuestion ? (
          <div className="rounded-[6px] border border-[var(--role-builder)]/30 bg-[var(--role-builder-soft)]/60 px-3 py-2.5 text-[13px] leading-[1.64] text-foreground">
            <div className="mb-1 text-xs font-semibold text-[var(--role-builder)]">
              诊断问题（{currentDiagnosticQuestion.index + 1}/{currentDiagnosticQuestion.total}）
            </div>
            <p>{currentDiagnosticQuestion.text}</p>
          </div>
        ) : null}

        {/* S10 local delivery checklist */}
        {conversation.mode === 'diagnostic' && conversation.localDeliveryChecklist?.length ? (
          <section
            aria-label="本地终端交付核对清单"
            className="rounded-[6px] border border-border bg-[var(--bg-canvas)] px-3.5 py-3 text-[13px]"
          >
            <h2 className="text-xs font-semibold text-foreground">
              本地终端交付核对清单（只读自查）
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              下载工程到本地解压运行后，可按顺序逐项核对以下终端步骤。
            </p>
            <ul className="mt-2 flex flex-col gap-1.5">
              {conversation.localDeliveryChecklist.map((item, index) => (
                <li key={index}>
                  <label className="flex cursor-pointer items-start gap-2 text-xs leading-relaxed text-foreground/90">
                    <input
                      type="checkbox"
                      checked={Boolean(checkedChecklist[index])}
                      onChange={event =>
                        setCheckedChecklist(prev => ({ ...prev, [index]: event.target.checked }))
                      }
                      className="mt-0.5 accent-primary"
                    />
                    <span className={cn(checkedChecklist[index] && 'line-through text-muted-foreground')}>
                      {item}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      {/* Bottom Single-Frame Composer Dock */}
      <div className="relative shrink-0 border-t border-border bg-[var(--bg-canvas)] px-6 py-2.5">
        {storageError ? (
          <div
            role="alert"
            className="mb-2 flex items-center justify-between gap-2 rounded-[5px] border border-destructive/40 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive"
          >
            <span>{storageError}</span>
            <Button type="button" size="xs" variant="outline" onClick={() => void onRetryStorage()}>
              重试保存
            </Button>
          </div>
        ) : null}

        {/* Hint popover */}
        {hintOpen && !isCompleted ? (
          <div
            role="dialog"
            aria-label="提示思路与参考提示词"
            className="absolute right-6 bottom-[calc(100%+6px)] left-6 z-20 flex flex-col gap-2.5 rounded-[7px] border border-border bg-popover p-3.5 text-xs shadow-lg"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-foreground">本步工程要素提示</span>
              <button
                type="button"
                onClick={() => setHintOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                收起
              </button>
            </div>
            <ul className="flex flex-col gap-1.5 text-muted-foreground">
              {activeCriteria.map(item => (
                <li key={item.id} className="leading-relaxed">
                  <span className="font-medium text-foreground">{item.label}：</span>
                  {item.hint}
                </li>
              ))}
            </ul>
            {conversation.mode === 'two-round' && record.phase === 'unstarted' ? (
              <div className="flex items-center gap-2 border-t border-border pt-2">
                <button
                  type="button"
                  onClick={() => setPreferFullHint(false)}
                  className={cn(
                    'rounded-[4px] px-2 py-0.5 text-xs',
                    !preferFullHint
                      ? 'bg-[var(--role-builder-soft)] font-medium text-[var(--role-builder)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  首轮基础目标（体验初版踩坑）
                </button>
                <button
                  type="button"
                  onClick={() => setPreferFullHint(true)}
                  className={cn(
                    'rounded-[4px] px-2 py-0.5 text-xs',
                    preferFullHint
                      ? 'bg-[var(--role-agent-soft)] font-medium text-[var(--role-agent)]'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  一步写全约束（直达参考实现）
                </button>
              </div>
            ) : null}
            <div className="rounded-[5px] border border-border bg-[var(--code-surface)] px-2.5 py-2 leading-relaxed text-foreground">
              {recommendedPreview}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => handleFillReferencePrompt(preferFullHint)}
              >
                填入输入框（可修改后发送）
              </Button>
            </div>
          </div>
        ) : null}

        {/* Frameless criteria status strip */}
        {!isCompleted && activeCriteria.length > 0 ? (
          <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {shouldShowCriteriaNames ? (
              activeCriteria.map(criterion => {
                const met = draftText.trim().length > 0 && matchCriterion(draftText, criterion);
                const missed = !met && lastFeedbackMissing.has(criterion.id);
                const isBoundaryOptionalInR1 =
                  baseCriteriaIds !== null && !baseCriteriaIds.has(criterion.id);
                return (
                  <span
                    key={criterion.id}
                    data-criterion-id={criterion.id}
                    data-met={met ? 'true' : undefined}
                    data-warn={missed ? 'true' : undefined}
                    className={cn(
                      'inline-flex items-center gap-1 transition-colors',
                      met && 'font-medium text-[var(--role-agent)]',
                      missed && 'font-medium text-[var(--status-amber)]',
                    )}
                  >
                    {met ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-current opacity-60"
                      />
                    )}
                    <span>
                      {criterion.label}
                      {isBoundaryOptionalInR1 ? '（进阶守卫）' : ''}
                    </span>
                  </span>
                );
              })
            ) : (
              <span>
                本步需独立拟定 {activeCriteria.length} 项工程约束（先在右侧观察现象，或点击「提示思路」展开）
              </span>
            )}
          </div>
        ) : null}

        {/* Single-frame input dock */}
        <div className="flex flex-col gap-1.5 rounded-[7px] border border-border bg-background px-3 py-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-[var(--primary-soft)]">
          <textarea
            ref={textareaRef}
            aria-label={conversation.mode === 'diagnostic' ? '输入工程诊断结论' : '输入开发提示词'}
            rows={2}
            disabled={isCompleted || submitting}
            value={draftText}
            onChange={event => setDraftText(event.target.value)}
            onKeyDown={event => {
              if (
                event.key === 'Enter' &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                void handleSend();
              }
            }}
            placeholder={
              isCompleted
                ? '本课对话已完成，请在右侧运行并完成验收；需要重练可点下方「重走本课对话」。'
                : conversation.mode === 'diagnostic'
                  ? '结合右侧运行轨迹或评测证据，输入你的工程判断…'
                  : '用自然工程语言说明本课要改动的文件、目标行为与边界约束…'
            }
            className="max-h-24 min-h-[38px] w-full resize-none border-0 bg-transparent text-sm leading-snug text-foreground outline-none placeholder:text-muted-foreground/75 disabled:cursor-default disabled:opacity-65"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {!isCompleted ? (
                <>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => {
                      setHintOpen(prev => !prev);
                      setChallengeCriteriaRevealed(true);
                    }}
                    className="gap-1 text-muted-foreground hover:text-foreground"
                  >
                    <Lightbulb className="size-3.5" aria-hidden="true" />
                    <span>提示思路</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => handleFillReferencePrompt(false)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    填入参考提示词
                  </Button>
                </>
              ) : null}

              {record.turns.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    setDraftText('');
                    setHintOpen(false);
                    setChallengeCriteriaRevealed(false);
                    void onResetConversation();
                  }}
                  className="gap-1 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  <span>重走本课对话</span>
                </Button>
              ) : null}
            </div>

            <Button
              type="button"
              size="xs"
              disabled={isCompleted || submitting || !draftText.trim()}
              onClick={() => void handleSend()}
              className="gap-1"
            >
              <span>{submitting ? '处理中…' : '发送'}</span>
              <SendHorizontal className="size-3" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
