'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  ChevronRight,
  Code2,
  Eye,
  FileCode2,
  Info,
} from 'lucide-react';
import { ReadOnlyCodeView, ReadOnlyDiffView, type LineRange } from '@/components/code-view';
import { CourseLink as Link } from '@/components/course/course-link';
import { Button } from '@/components/ui/button';
import { computeProjectDiffSummary } from '@/lib/code-view';
import {
  resolveCodeAnchor,
  type CodeAnchor,
} from '@/lib/project-course/conversation';
import type { LessonConversationRecord } from '@/lib/project-course/conversation-store';
import type { ProjectLesson } from '@/lib/project-course/guide';
import type { ProjectNavigationItem } from '@/lib/project-course/navigation';
import { getLessonNeighborNavigation } from '@/lib/project-course/workspace-helpers';
import { cn } from '@/lib/utils';

type MobileSegment = 'dialog' | 'code' | 'sample';

export interface MobileLessonReaderProps {
  lesson: ProjectLesson;
  navigation: readonly ProjectNavigationItem[];
  record: LessonConversationRecord;
}

function formatAnchor(lesson: ProjectLesson, anchor: CodeAnchor): string {
  const resolved = resolveCodeAnchor(lesson, anchor);
  if (resolved.ok) {
    return resolved.startLine === resolved.endLine
      ? `${anchor.file}:L${resolved.startLine}`
      : `${anchor.file}:L${resolved.startLine}-${resolved.endLine}`;
  }
  return anchor.file;
}

export function MobileLessonReader({
  lesson,
  navigation,
  record,
}: MobileLessonReaderProps) {
  const { conversation } = lesson;
  const isDiagnostic = conversation.mode === 'diagnostic';

  const diffSummary = useMemo(
    () => (isDiagnostic ? null : computeProjectDiffSummary(lesson.starter, lesson.reference)),
    [isDiagnostic, lesson.starter, lesson.reference],
  );

  const defaultFile = useMemo(() => {
    const firstPresent = diffSummary?.changedFiles.find(item =>
      Object.hasOwn(lesson.reference.files, item.path),
    );
    if (firstPresent) return firstPresent.path;
    if (diffSummary && diffSummary.changedFiles.length > 0) {
      return diffSummary.changedFiles[0].path;
    }
    return lesson.reference.entry;
  }, [diffSummary, lesson.reference.entry, lesson.reference.files]);

  const [segment, setSegment] = useState<MobileSegment>('dialog');
  const [selectedFile, setSelectedFile] = useState(defaultFile);
  const [focusLines, setFocusLines] = useState<LineRange | null>(null);
  const [showReferencePreview, setShowReferencePreview] = useState(false);

  const neighbors = useMemo(
    () => getLessonNeighborNavigation(navigation, lesson.id),
    [navigation, lesson.id],
  );

  const fileList = useMemo(() => {
    if (diffSummary && diffSummary.changedFiles.length > 0) {
      const changed = diffSummary.changedFiles.map(item => ({
        path: item.path,
        added: item.additions,
        removed: item.deletions,
      }));
      const rest = (conversation.relatedFiles ?? [])
        .filter(path => Object.hasOwn(lesson.reference.files, path) && !changed.some(c => c.path === path))
        .map(path => ({ path, added: 0, removed: 0 }));
      return [...changed, ...rest];
    }
    return Object.keys(lesson.reference.files)
      .slice(0, 6)
      .map(path => ({ path, added: 0, removed: 0 }));
  }, [diffSummary, conversation, lesson.reference.files]);

  const safeFile =
    Object.hasOwn(lesson.reference.files, selectedFile) ||
    (!isDiagnostic && Object.hasOwn(lesson.starter.files, selectedFile))
      ? selectedFile
      : defaultFile;

  function jumpToAnchor(anchor: CodeAnchor) {
    const resolved = resolveCodeAnchor(lesson, anchor);
    setSelectedFile(anchor.file);
    if (resolved.ok) {
      setFocusLines({ start: resolved.startLine, end: resolved.endLine });
    } else {
      setFocusLines(null);
    }
    setSegment('code');
  }

  function jumpToFile(path: string) {
    setSelectedFile(path);
    setFocusLines(null);
    setSegment('code');
  }

  const totalAdds = diffSummary?.totalAdditions ?? 0;
  const totalDels = diffSummary?.totalDeletions ?? 0;

  return (
    <div className="flex min-h-[calc(100dvh-48px)] flex-col bg-background">
      {/* Sticky 3-segment switcher */}
      <div
        role="tablist"
        aria-label="窄屏分段阅读切换"
        className="sticky top-[48px] z-20 flex h-[42px] items-center gap-1 border-b border-border bg-background px-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={segment === 'dialog'}
          onClick={() => setSegment('dialog')}
          className={cn(
            'flex h-7.5 flex-1 items-center justify-center rounded-[5px] border text-xs transition-colors',
            segment === 'dialog'
              ? 'border-border bg-muted font-semibold text-foreground'
              : 'border-transparent text-muted-foreground',
          )}
        >
          导学对话
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={segment === 'code'}
          onClick={() => setSegment('code')}
          className={cn(
            'flex h-7.5 flex-1 items-center justify-center gap-1 rounded-[5px] border text-xs transition-colors',
            segment === 'code'
              ? 'border-border bg-muted font-semibold text-foreground'
              : 'border-transparent text-muted-foreground',
          )}
        >
          <span>{isDiagnostic ? '源码查看' : '代码变更'}</span>
          {!isDiagnostic && (totalAdds > 0 || totalDels > 0) ? (
            <span className="font-mono text-[11px] tabular-nums">
              <span className="text-[var(--diff-add-num)]">+{totalAdds}</span>
              {totalDels > 0 ? (
                <span className="ml-0.5 text-[var(--diff-del-num)]">-{totalDels}</span>
              ) : null}
            </span>
          ) : null}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={segment === 'sample'}
          onClick={() => setSegment('sample')}
          className={cn(
            'flex h-7.5 flex-1 items-center justify-center rounded-[5px] border text-xs transition-colors',
            segment === 'sample'
              ? 'border-border bg-muted font-semibold text-foreground'
              : 'border-transparent text-muted-foreground',
          )}
        >
          示例结果
        </button>
      </div>

      {/* Persistent read-only notice strip */}
      <div
        role="note"
        className="flex items-center gap-2 border-b border-border bg-[var(--bg-canvas)] px-4 py-2 text-xs text-muted-foreground"
      >
        <Info className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>窄屏为只读阅读回看模式，不加载沙箱运行器；在桌面端可实跑助理与验收套件。</span>
      </div>

      {/* Segment 1: Guide & Conversation */}
      {segment === 'dialog' ? (
        <main className="flex flex-1 flex-col gap-4 px-4 py-4">
          <header className="flex flex-col gap-2">
            <h1 className="text-lg leading-snug font-semibold tracking-[-0.02em] text-foreground">
              {lesson.title}
            </h1>
            {conversation ? (
              <>
                <p className="text-sm leading-relaxed text-foreground/85">
                  {conversation.intro.summary}
                </p>
                <div className="rounded-[6px] border border-border bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed text-muted-foreground">
                  <p>{conversation.intro.scaffoldNotice.text}</p>
                  {conversation.intro.scaffoldNotice.anchors?.length ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {conversation.intro.scaffoldNotice.anchors.map((anchor, index) => (
                        <button
                          key={index}
                          type="button"
                          onClick={() => jumpToAnchor(anchor)}
                          className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 font-mono text-xs text-foreground"
                        >
                          <Code2 className="size-3 text-primary" aria-hidden="true" />
                          <span>{formatAnchor(lesson, anchor)}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>

                {conversation.intro.notes?.length ? (
                  <div className="divide-y divide-border border-y border-border">
                    {conversation.intro.notes.map((note, index) => (
                      <details key={index} className="py-2">
                        <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-medium text-muted-foreground">
                          <span>{note.title}</span>
                          <ChevronRight className="size-3.5" aria-hidden="true" />
                        </summary>
                        <p className="mt-1.5 text-xs leading-relaxed text-foreground/85">
                          {note.body}
                        </p>
                      </details>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </header>

          {/* Persisted turns if any */}
          {record.turns.length > 0 ? (
            <section className="flex flex-col gap-3" aria-label="本课已保存对话">
              {record.turns.map(turn => (
                <div
                  key={turn.id}
                  className={cn(
                    'rounded-[6px] p-3 text-xs leading-relaxed',
                    turn.role === 'learner'
                      ? 'bg-muted text-foreground'
                      : 'border border-border bg-background text-foreground',
                  )}
                >
                  <div className="mb-1 flex items-center gap-1.5 font-medium text-muted-foreground">
                    {turn.role === 'assistant' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-[var(--role-builder-soft)] px-1.5 py-0.5 text-[var(--role-builder)]">
                        <Bot className="size-3" aria-hidden="true" />
                        <span>模拟编码助手</span>
                      </span>
                    ) : (
                      <span>我的开发提示词</span>
                    )}
                  </div>
                  <p className="whitespace-pre-wrap">{turn.assistantTurn?.intentSummary ?? turn.text}</p>
                  {turn.assistantTurn?.callouts?.length ? (
                    <div className="mt-2 flex flex-col gap-1.5 border-l-2 border-border pl-2.5">
                      {turn.assistantTurn.callouts.map((callout, idx) => (
                        <div key={idx}>
                          <button
                            type="button"
                            onClick={() => jumpToAnchor(callout.anchor)}
                            className="mr-1.5 inline-flex items-center rounded border border-border bg-muted px-1.5 py-0 font-mono text-[11px] text-foreground"
                          >
                            {formatAnchor(lesson, callout.anchor)}
                          </button>
                          <span>{callout.text}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </section>
          ) : conversation ? (
            <section className="flex flex-col gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowReferencePreview(prev => !prev)}
                className="justify-between text-xs"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="size-3.5" aria-hidden="true" />
                  <span>{showReferencePreview ? '收起参考对话回看' : '展开参考对话回看'}</span>
                </span>
                <ChevronRight
                  className={cn('size-3.5 transition-transform', showReferencePreview && 'rotate-90')}
                  aria-hidden="true"
                />
              </Button>

              {showReferencePreview ? (
                <div className="flex flex-col gap-3 rounded-[6px] border border-border bg-[var(--bg-canvas)] p-3 text-xs leading-relaxed">
                  {conversation.mode === 'single-round' ? (
                    <>
                      <div className="rounded bg-muted p-2.5 text-foreground">
                        <div className="mb-1 text-[11px] text-muted-foreground">参考开发提示词</div>
                        <p>{conversation.referencePrompt}</p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <p className="font-medium text-foreground">
                          {conversation.assistant.intentSummary}
                        </p>
                        {conversation.assistant.callouts.map((callout, idx) => (
                          <div key={idx} className="border-l-2 border-border pl-2.5 text-foreground/85">
                            <button
                              type="button"
                              onClick={() => jumpToAnchor(callout.anchor)}
                              className="mr-1.5 inline-flex items-center rounded border border-border bg-background px-1.5 py-0 font-mono text-[11px] text-foreground"
                            >
                              {formatAnchor(lesson, callout.anchor)}
                            </button>
                            <span>{callout.text}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : conversation.mode === 'two-round' ? (
                    <>
                      <div className="rounded bg-muted p-2.5 text-foreground">
                        <div className="mb-1 text-[11px] text-muted-foreground">第 1 轮参考提示词</div>
                        <p>{conversation.round1.partialPrompt}</p>
                      </div>
                      <p className="text-foreground/85">
                        {conversation.round1.intermediateAssistant.intentSummary}
                      </p>
                      <div className="rounded bg-muted p-2.5 text-foreground">
                        <div className="mb-1 text-[11px] text-muted-foreground">第 2 轮加固提示词</div>
                        <p>{conversation.round2.referencePrompt}</p>
                      </div>
                      <div className="flex flex-col gap-2">
                        <p className="font-medium text-foreground">
                          {conversation.round2.finalAssistant.intentSummary}
                        </p>
                        {conversation.round2.finalAssistant.callouts.map((callout, idx) => (
                          <div key={idx} className="border-l-2 border-border pl-2.5 text-foreground/85">
                            <button
                              type="button"
                              onClick={() => jumpToAnchor(callout.anchor)}
                              className="mr-1.5 inline-flex items-center rounded border border-border bg-background px-1.5 py-0 font-mono text-[11px] text-foreground"
                            >
                              {formatAnchor(lesson, callout.anchor)}
                            </button>
                            <span>{callout.text}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    conversation.rounds.map((round, rIdx) => (
                      <div key={rIdx} className="flex flex-col gap-2 border-b border-border pb-2.5 last:border-b-0 last:pb-0">
                        <p className="font-medium text-foreground">{round.question}</p>
                        <div className="rounded bg-muted p-2 text-foreground">
                          {round.referencePrompt}
                        </div>
                        <p className="text-foreground/85">{round.assistant.intentSummary}</p>
                        {round.assistant.callouts.map((callout, idx) => (
                          <div key={idx} className="border-l-2 border-border pl-2.5 text-foreground/85">
                            <button
                              type="button"
                              onClick={() => jumpToAnchor(callout.anchor)}
                              className="mr-1.5 inline-flex items-center rounded border border-border bg-background px-1.5 py-0 font-mono text-[11px] text-foreground"
                            >
                              {formatAnchor(lesson, callout.anchor)}
                            </button>
                            <span>{callout.text}</span>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              ) : null}
            </section>
          ) : null}
        </main>
      ) : null}

      {/* Segment 2: Read-only Code/Diff */}
      {segment === 'code' ? (
        <main className="flex flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border bg-[var(--bg-canvas)] px-3 py-2">
            {fileList.map(file => {
              const active = file.path === safeFile;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => jumpToFile(file.path)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-1 font-mono text-xs',
                    active
                      ? 'border-primary bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-foreground)]'
                      : 'border-border bg-background text-muted-foreground',
                  )}
                >
                  <FileCode2 className="size-3" aria-hidden="true" />
                  <span>{file.path}</span>
                  {file.added > 0 ? (
                    <span className="text-[11px] text-[var(--diff-add-num)]">+{file.added}</span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex-1">
            {isDiagnostic ? (
              <ReadOnlyCodeView
                code={lesson.reference.files[safeFile] ?? ''}
                filePath={safeFile}
                focusLines={focusLines}
              />
            ) : (
              <ReadOnlyDiffView
                oldCode={lesson.starter.files[safeFile]}
                newCode={lesson.reference.files[safeFile]}
                filePath={safeFile}
                focusLines={focusLines ? { ...focusLines, side: 'new' } : null}
                reveal={false}
              />
            )}
          </div>
        </main>
      ) : null}

      {/* Segment 3: Sample Output */}
      {segment === 'sample' ? (
        <main className="flex flex-1 flex-col gap-4 px-4 py-4 text-xs">
          <section className="rounded-[6px] border border-border bg-[var(--bg-canvas)] p-3">
            <h2 className="font-semibold text-foreground">参考工程示例输出</h2>
            <p className="mt-1 text-muted-foreground">
              默认输入：{lesson.input}（以下为静态参考样例，未在手机端执行沙箱）。
            </p>
            {lesson.suggestedInputs?.length ? (
              <div className="mt-2.5 border-t border-border pt-2.5">
                <p className="font-medium text-foreground">桌面端可试输入</p>
                <ul className="mt-1.5 flex flex-col gap-1 text-muted-foreground">
                  {lesson.suggestedInputs.map((item, index) => {
                    const isCommand = typeof item.input !== 'string';
                    const formattedInput = typeof item.input === 'string' ? item.input : JSON.stringify(item.input);
                    return (
                      <li key={`${item.label}-${index}`} className="break-all">
                        <span className="font-medium text-foreground/90">{item.label}</span>
                        {isCommand ? '（命令）' : ''}：
                        <code className="font-mono text-[11px] text-foreground/85">
                          {formattedInput}
                        </code>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
            <pre className="mt-2.5 overflow-x-auto rounded border border-border bg-[var(--code-surface)] p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-words">
              {typeof lesson.sampleOutput === 'string'
                ? lesson.sampleOutput
                : JSON.stringify(lesson.sampleOutput, null, 2)}
            </pre>
          </section>

          {conversation?.mode === 'diagnostic' && conversation.localDeliveryChecklist?.length ? (
            <section className="rounded-[6px] border border-border bg-[var(--bg-canvas)] p-3">
              <h2 className="font-semibold text-foreground">本地终端交付核对清单</h2>
              <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-foreground/85">
                {conversation.localDeliveryChecklist.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}

          <nav
            aria-label="上下课导航"
            className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-3"
          >
            {neighbors.prev ? (
              <Link
                href={`/project/${neighbors.prev.id}`}
                className="inline-flex items-center gap-1 rounded-[5px] border border-border px-2.5 py-1.5 text-xs text-foreground no-underline"
              >
                <ArrowLeft className="size-3.5" aria-hidden="true" />
                <span className="max-w-[130px] truncate">{neighbors.prev.title}</span>
              </Link>
            ) : (
              <span />
            )}
            {neighbors.next ? (
              <Link
                href={`/project/${neighbors.next.id}`}
                className="inline-flex items-center gap-1 rounded-[5px] bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground no-underline"
              >
                <span className="max-w-[130px] truncate">{neighbors.next.title}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            ) : null}
          </nav>
        </main>
      ) : null}
    </div>
  );
}
