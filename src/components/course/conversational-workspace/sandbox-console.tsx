'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Circle,
  CircleAlert,
  CornerDownLeft,
  Database,
  FileCode2,
  FlaskConical,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  ShieldCheck,
  Square,
  Terminal,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ProjectRunOutput } from '@/components/course/project-console';
import { useProjectConversations } from '@/components/course/project-context-provider';
import { ProjectEvaluationPanel } from '@/components/course/project-evaluation-panel';
import { ProjectExport } from '@/components/course/project-export';
import { ProjectPreferences } from '@/components/course/project-preferences';
import { ProjectReportControls } from '@/components/course/project-report-controls';
import { ProjectTasks, type TaskControlsIO } from '@/components/course/project-tasks';
import { ProjectConversations } from '@/components/course/project-conversations';
import { Button } from '@/components/ui/button';
import { TraceReplayPanel } from '@/components/course/conversational-workspace/trace-replay-panel';
import { buildReplayFrames, readLoopLimits, replayFocusFiles, type ReplayFrame } from '@/lib/project-course/trace-replay';
import type { CheckReport, CheckRow } from '@/lib/execution/check';
import { startExecution } from '@/lib/execution/client';
import type {
  ProjectScenario,
  ProjectSource,
  SandboxResult,
  SourceLocation,
  TraceEvent,
} from '@/lib/execution/types';
import { runProjectEvaluation } from '@/lib/project-course/evaluation-engine';
import type { ProjectLesson } from '@/lib/project-course/guide';
import type { LessonProgressStatus } from '@/lib/project-course/progress-v2';
import { createBrowserRecordStorage } from '@/lib/project-course/record-storage';
import { browserReportStore } from '@/lib/project-course/report-browser';
import { browserTaskStore } from '@/lib/project-course/task-browser';
import {
  buildEvaluationBaselines,
  clearBrowserEvaluationRecords,
  clearBrowserLedgerCategory,
  twoMonthReplayEvaluationPlan,
  type ConsoleTabId,
  type LedgerSubTabId,
  type WorkspaceCapabilities,
} from '@/lib/project-course/workspace-helpers';
import { cn } from '@/lib/utils';

export type EvalPlanMode = 'default' | 'two-month-replay';

export interface SandboxConsoleProps {
  lesson: ProjectLesson;
  capabilities: WorkspaceCapabilities;
  mountedProject: ProjectSource;
  mountedSnapshotLabel: string;
  isDiagnostic: boolean;
  conversationCompleted: boolean;
  lessonStatus: LessonProgressStatus;
  modelMode: 'simulated' | 'real';
  activeTab: ConsoleTabId;
  onChangeTab: (tab: ConsoleTabId) => void;
  ledgerTab: LedgerSubTabId;
  onChangeLedgerTab: (tab: LedgerSubTabId) => void;
  expanded: boolean;
  onToggleExpand: () => void;
  businessInput: string;
  onChangeBusinessInput: (value: string) => void;
  scenario: ProjectScenario;
  onChangeScenario: (value: ProjectScenario) => void;
  mirrorDisabled: boolean;
  onChangeMirrorDisabled: (disabled: boolean) => void;
  running: boolean;
  result: SandboxResult | null;
  events: TraceEvent[];
  runMeta: {
    id: string;
    snapshotVersion: string;
    snapshotLabel: string;
    input: string;
    isCommand?: boolean;
    scenario: ProjectScenario;
    mirrorDisabled: boolean;
    mode: 'simulated' | 'real';
  } | null;
  sessionNotice: string;
  activeTraceEventId: string | null;
  onRunSandbox: (override?: {
    input?: unknown;
    scenario?: ProjectScenario;
    mirrorDisabled?: boolean;
  }) => Promise<SandboxResult | undefined>;
  onStopSandbox: () => void;
  onLocateTraceEvent: (event: TraceEvent) => void;
  onLocateSource: (source: SourceLocation) => void;
  /** 轨迹回放播到某一帧时调用，用来同步代码面板。 */
  onFocusReplayFrame: (frame: ReplayFrame) => void;
  checks: CheckReport | null;
  checksTargetLabel: string;
  checking: boolean;
  onRunChecks: () => Promise<void>;
  onStopChecks: () => void;
  onLocateCheckRow: (row: CheckRow) => void;
  evalBaselineId: string;
  onChangeEvalBaselineId: (id: string) => void;
  evalPlanMode: EvalPlanMode;
  onChangeEvalPlanMode: (mode: EvalPlanMode) => void;
  evaluating: boolean;
  onEvaluatingChange: (busy: boolean) => void;
}

const LEDGER_LABELS: Record<LedgerSubTabId, string> = {
  reports: '报告审批',
  tasks: '持久任务',
  sessions: '连续会话',
  preferences: '长期偏好',
};

const reportIO = {
  list: () => browserReportStore().list(),
  review: (...args: Parameters<ReturnType<typeof browserReportStore>['review']>) =>
    browserReportStore().review(...args),
};

export function SandboxConsole({
  lesson,
  capabilities,
  mountedProject,
  mountedSnapshotLabel,
  isDiagnostic,
  conversationCompleted,
  lessonStatus,
  modelMode,
  activeTab,
  onChangeTab,
  ledgerTab,
  onChangeLedgerTab,
  expanded,
  onToggleExpand,
  businessInput,
  onChangeBusinessInput,
  scenario,
  onChangeScenario,
  mirrorDisabled,
  onChangeMirrorDisabled,
  running,
  result,
  events,
  runMeta,
  sessionNotice,
  activeTraceEventId,
  onRunSandbox,
  onStopSandbox,
  onLocateTraceEvent,
  onLocateSource,
  onFocusReplayFrame,
  checks,
  checksTargetLabel,
  checking,
  onRunChecks,
  onStopChecks,
  onLocateCheckRow,
  evalBaselineId,
  onChangeEvalBaselineId,
  evalPlanMode,
  onChangeEvalPlanMode,
  evaluating,
  onEvaluatingChange,
}: SandboxConsoleProps) {
  const conversations = useProjectConversations();
  const [ledgerVersion, setLedgerVersion] = useState(0);
  const [ledgerNotice, setLedgerNotice] = useState('');
  const [evalVersion, setEvalVersion] = useState(0);
  const [evalNotice, setEvalNotice] = useState('');
  const [traceView, setTraceView] = useState<'replay' | 'list'>('replay');

  const replayFocus = useMemo(
    () => replayFocusFiles(lesson.starter.files, lesson.reference.files, lesson.conversation?.relatedFiles),
    [lesson],
  );
  const replayLimits = useMemo(() => readLoopLimits(lesson.reference.files), [lesson]);
  const replayFrames = useMemo(
    () =>
      result && !running && runMeta && !runMeta.isCommand
        ? buildReplayFrames({
            input: runMeta.input,
            events,
            status: result.status,
            error: result.error,
            errorSource: result.source,
            focusFiles: replayFocus,
          })
        : [],
    [result, running, runMeta, events, replayFocus],
  );
  const canReplay = replayFrames.length > 2;

  const taskIO = useMemo<TaskControlsIO>(
    () => ({
      list: () => browserTaskStore().list(mountedProject.id),
      reports: reportIO,
    }),
    [mountedProject.id],
  );

  const baselines = useMemo(() => buildEvaluationBaselines(lesson), [lesson]);
  const selectedBaseline =
    baselines.find(item => item.id === evalBaselineId) ?? baselines[0];

  const checkPassedCount = checks?.rows.filter(row => row.state === 'passed').length ?? 0;
  const checkTotalCount = checks?.rows.length ?? 0;
  const allChecksGreen = checks?.status === 'passed' && checkTotalCount > 0;

  const isStaleRun =
    Boolean(runMeta) &&
    (runMeta!.snapshotVersion !== mountedProject.version ||
      (!runMeta!.isCommand && runMeta!.input !== businessInput) ||
      (runMeta!.mode === 'simulated' && runMeta!.scenario !== scenario) ||
      runMeta!.mirrorDisabled !== mirrorDisabled);

  const safeLedgerTab: LedgerSubTabId = capabilities.ledgerTabs.includes(ledgerTab)
    ? ledgerTab
    : (capabilities.ledgerTabs[0] ?? 'sessions');

  async function handleClearLedger() {
    setLedgerNotice('');
    await clearBrowserLedgerCategory(safeLedgerTab);
    if (safeLedgerTab === 'sessions') {
      // Force reload fresh session list in ContextStore by creating/reloading cleanly
      window.location.reload();
      return;
    }
    setLedgerVersion(version => version + 1);
    setLedgerNotice(`已清空本浏览器的「${LEDGER_LABELS[safeLedgerTab]}」测试记录，不影响学习进度与历史备份。`);
  }

  async function handleClearEvaluations() {
    setEvalNotice('');
    const cleared = await clearBrowserEvaluationRecords();
    if (!cleared) {
      setEvalNotice('未能清空本浏览器的「工程评测」测试记录，请稍后重试。');
      return;
    }
    setEvalVersion(version => version + 1);
    setEvalNotice('已清空本浏览器的「工程评测」测试记录，不影响学习进度与历史备份。');
  }

  // Primary CTA discipline: once lesson is passed, top rail `下一课` is the sole solid primary button.
  const emphasizeRunButton = lessonStatus !== 'passed' && !conversationCompleted;
  const emphasizeCheckButton = lessonStatus !== 'passed' && conversationCompleted;

  return (
    <section
      id="project-checks"
      aria-label="业务助理沙箱控制台"
      className="flex h-full min-h-0 flex-col bg-background"
    >
      {/* 40px single-tier console tab bar */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-4">
        <div role="tablist" aria-label="控制台页签" className="flex h-full items-center gap-1">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'runtime'}
            onClick={() => onChangeTab('runtime')}
            className={cn(
              'inline-flex h-full items-center gap-1.5 border-b-2 px-2.5 text-xs transition-colors',
              activeTab === 'runtime'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <Terminal className="size-3.5" aria-hidden="true" />
            <span>运行与轨迹</span>
            {events.length > 0 ? (
              <span className="rounded-full bg-muted px-1.5 font-mono text-[11px] tabular-nums text-muted-foreground">
                {events.length}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'checks'}
            onClick={() => onChangeTab('checks')}
            className={cn(
              'inline-flex h-full items-center gap-1.5 border-b-2 px-2.5 text-xs transition-colors',
              activeTab === 'checks'
                ? 'border-primary font-semibold text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            <span>验收套件</span>
            {checkTotalCount > 0 ? (
              <span
                data-pass={allChecksGreen ? 'true' : undefined}
                className={cn(
                  'rounded-full px-1.5 font-mono text-[11px] tabular-nums',
                  allChecksGreen
                    ? 'bg-[var(--role-agent-soft)] font-semibold text-[var(--role-agent)]'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {checkPassedCount}/{checkTotalCount}
              </span>
            ) : null}
          </button>

          {capabilities.showLedgerTab ? (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ledger'}
              onClick={() => onChangeTab('ledger')}
              className={cn(
                'inline-flex h-full items-center gap-1.5 border-b-2 px-2.5 text-xs transition-colors',
                activeTab === 'ledger'
                  ? 'border-primary font-semibold text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <Database className="size-3.5" aria-hidden="true" />
              <span>业务账本</span>
            </button>
          ) : null}

          {capabilities.showEvalTab ? (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'eval'}
              onClick={() => onChangeTab('eval')}
              className={cn(
                'inline-flex h-full items-center gap-1.5 border-b-2 px-2.5 text-xs transition-colors',
                activeTab === 'eval'
                  ? 'border-primary font-semibold text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground',
              )}
            >
              <FlaskConical className="size-3.5" aria-hidden="true" />
              <span>工程评测</span>
            </button>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-[5px] bg-[var(--role-agent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--role-agent)] md:inline-flex">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            <span>业务助理 Agent</span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={expanded ? '还原控制台高度' : '展开控制台高度'}
            title={expanded ? '还原控制台高度' : '展开控制台（70%）'}
            onClick={onToggleExpand}
            className="text-muted-foreground hover:text-foreground"
          >
            {expanded ? (
              <Minimize2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="size-3.5" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      {/* Tab 1: Runtime & Trace */}
      {activeTab === 'runtime' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-col gap-1.5 border-b border-border bg-[var(--bg-canvas)] px-4 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex min-w-[200px] flex-1 items-center">
                <input
                  type="text"
                  aria-label="业务助理输入"
                  value={businessInput}
                  onChange={event => onChangeBusinessInput(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing && !running && !checking && !evaluating) {
                      void onRunSandbox();
                    }
                  }}
                  placeholder="输入业务问题，驱动右侧沙箱真实运行…"
                  className="h-8 w-full rounded-[5px] border border-border bg-background pr-16 pl-2.5 text-xs text-foreground outline-none focus:border-primary"
                />
                {businessInput !== lesson.input ? (
                  <button
                    type="button"
                    onClick={() => onChangeBusinessInput(lesson.input)}
                    className="absolute right-2 rounded px-1.5 py-0.5 text-[11px] text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    恢复默认
                  </button>
                ) : null}
              </div>

              {capabilities.showScenarioSelector && modelMode === 'simulated' ? (
                <label className="inline-flex items-center">
                  <span className="sr-only">模拟故障场景</span>
                  <select
                    aria-label="模拟故障场景"
                    data-fault-active={scenario !== 'normal' ? 'true' : undefined}
                    value={scenario}
                    disabled={running || checking || evaluating}
                    onChange={event => onChangeScenario(event.target.value as ProjectScenario)}
                    className={cn(
                      'h-8 max-w-[210px] rounded-[5px] border px-2.5 text-xs outline-none transition-colors',
                      scenario !== 'normal'
                        ? 'border-[var(--status-amber)] bg-[var(--status-amber-soft)] font-medium text-[var(--status-amber)]'
                        : 'border-border bg-background text-foreground',
                    )}
                  >
                    {capabilities.scenarioOptions.map(option => (
                      <option key={option.id} value={option.id}>
                        场景：{option.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              {capabilities.mirrorControl ? (
                <div
                  role="group"
                  aria-label="本地镜像数据源开关"
                  className={cn(
                    'inline-flex h-8 items-center rounded-[5px] border p-0.5 text-xs',
                    mirrorDisabled
                      ? 'border-[var(--status-amber)] bg-[var(--status-amber-soft)]'
                      : 'border-border bg-background',
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={!mirrorDisabled}
                    disabled={running || checking || evaluating}
                    onClick={() => onChangeMirrorDisabled(false)}
                    className={cn(
                      'h-6.5 rounded-[4px] px-2 text-xs transition-colors',
                      !mirrorDisabled
                        ? 'bg-muted font-medium text-foreground'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    本地镜像：默认开启
                  </button>
                  <button
                    type="button"
                    aria-pressed={mirrorDisabled}
                    disabled={running || checking || evaluating}
                    onClick={() => onChangeMirrorDisabled(true)}
                    className={cn(
                      'h-6.5 rounded-[4px] px-2 text-xs transition-colors',
                      mirrorDisabled
                        ? 'bg-[var(--status-amber)] font-semibold text-white dark:text-[#1c1305]'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    关闭镜像（backup: null）
                  </button>
                </div>
              ) : null}

              {running ? (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={onStopSandbox}
                  className="h-8 gap-1.5 px-3 text-xs"
                >
                  <Square className="size-3" aria-hidden="true" />
                  <span>停止运行</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant={emphasizeRunButton ? 'default' : 'outline'}
                  disabled={checking || evaluating}
                  onClick={() => void onRunSandbox()}
                  className="h-8 gap-1.5 px-3 text-xs"
                >
                  <Play className="size-3" aria-hidden="true" />
                  <span>运行助理</span>
                </Button>
              )}
            </div>

            {lesson.suggestedInputs?.length ? (
              <div
                aria-label="试试这些输入"
                className="flex flex-wrap items-center gap-1.5"
              >
                <span className="shrink-0 text-[11px] font-medium text-muted-foreground">
                  试试这些输入：
                </span>
                {lesson.suggestedInputs.map((item, index) => {
                  const isCommand = typeof item.input !== 'string';
                  const isActiveString = !isCommand && businessInput === item.input;
                  const titleParts = [
                    item.note,
                    isCommand
                      ? `点击立即运行命令：${JSON.stringify(item.input)}`
                      : `点击填入输入框：${item.input}`,
                  ].filter(Boolean);
                  return (
                    <Button
                      key={`${item.label}-${index}`}
                      type="button"
                      size="xs"
                      variant={isCommand ? 'secondary' : 'outline'}
                      disabled={running || checking || evaluating}
                      title={titleParts.join(' · ')}
                      data-suggested-kind={isCommand ? 'command' : 'text'}
                      onClick={() => {
                        if (isCommand) {
                          void onRunSandbox({ input: item.input }).catch(() => undefined);
                        } else {
                          onChangeBusinessInput(item.input as string);
                        }
                      }}
                      className={cn(
                        'h-6 max-w-full gap-1 rounded-[5px] px-2 text-[11px] font-normal',
                        isCommand
                          ? 'border-primary/30 bg-[var(--primary-soft)] text-[var(--primary-soft-foreground)] hover:bg-[var(--primary-soft)]/80'
                          : isActiveString
                            ? 'border-primary bg-[var(--primary-soft)] font-medium text-[var(--primary-soft-foreground)]'
                            : 'border-border bg-background text-foreground/85 hover:border-primary/50 hover:text-foreground',
                      )}
                    >
                      {isCommand ? (
                        <Terminal className="size-3 shrink-0" aria-hidden="true" />
                      ) : (
                        <CornerDownLeft className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                      )}
                      <span className="truncate">{item.label}</span>
                      {isCommand ? (
                        <span className="rounded bg-background/70 px-1 font-mono text-[10px] text-[var(--primary-soft-foreground)]">
                          命令
                        </span>
                      ) : null}
                    </Button>
                  );
                })}
              </div>
            ) : null}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3" aria-live="polite">
            {isStaleRun ? (
              <div className="mb-3 flex items-center justify-between gap-2 rounded-[5px] border border-[var(--status-amber)]/35 bg-[var(--status-amber-soft)] px-3 py-1.5 text-xs text-[var(--status-amber)]">
                <span>
                  当前挂载版本、输入或场景已变化；下方显示的是上次运行（{runMeta?.snapshotLabel}）的结果。
                </span>
              </div>
            ) : null}

            {sessionNotice ? (
              <p role="status" className="mb-2.5 text-xs text-muted-foreground">
                {sessionNotice}
              </p>
            ) : null}

            {lesson.queryCache ? (
              <p className="mb-2.5 text-xs text-muted-foreground">
                带「实验 」前缀的输入运行已预置的观察脚本，不连接外部数据库；普通问题仍经过模型与同一查询工具。
              </p>
            ) : null}

            <div
              className={cn(
                'grid grid-cols-1 gap-4',
                canReplay && traceView === 'replay'
                  ? 'xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]'
                  : 'xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]',
              )}
            >
              {/* Structured Business Assistant Output */}
              <div className="min-w-0">
                <ProjectRunOutput result={result} events={events} running={running}>
                  {result?.source?.file ? (
                    <div className="mt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => onLocateSource(result.source!)}
                        className="gap-1.5 font-mono text-xs"
                      >
                        <FileCode2 className="size-3.5 text-primary" aria-hidden="true" />
                        <span>
                          定位报错源码：{result.source.file}:{result.source.line}:{result.source.column}
                        </span>
                      </Button>
                    </div>
                  ) : null}
                </ProjectRunOutput>
              </div>

              {/* Continuous 1px vertical Trace Timeline */}
              <div className="min-w-0 border-t border-border pt-3 xl:border-t-0 xl:border-l xl:pt-0 xl:pl-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-foreground">执行轨迹</h3>
                  <div className="flex items-center gap-2">
                    {canReplay ? (
                      <div className="inline-flex rounded-md border border-border p-0.5 text-[11px]" role="group" aria-label="轨迹显示方式">
                        {(['replay', 'list'] as const).map(view => (
                          <button
                            key={view}
                            type="button"
                            aria-pressed={traceView === view}
                            onClick={() => setTraceView(view)}
                            className={cn(
                              'rounded px-1.5 py-0.5',
                              traceView === view ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted',
                            )}
                          >
                            {view === 'replay' ? '回放' : '明细'}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                      {events.length > 0 ? `${events.length} 个事件` : `挂载 ${mountedSnapshotLabel}`}
                    </span>
                  </div>
                </div>

                {canReplay && traceView === 'replay' ? (
                  <TraceReplayPanel
                    key={runMeta?.id}
                    frames={replayFrames}
                    limits={replayLimits}
                    onFocusFrame={frame => {
                      if (!isStaleRun) onFocusReplayFrame(frame);
                    }}
                  />
                ) : events.length === 0 ? (
                  <p className="py-4 text-xs text-muted-foreground">
                    点击「运行助理」后，模型请求、工具调用、结果与状态变化会按时间刻度展示在这里，并可点击源码位置与上方代码联动。
                  </p>
                ) : (
                  <ol className="relative flex flex-col border-l border-border pl-0">
                    {events.map(event => {
                      const isFocused = activeTraceEventId === event.id;
                      const isError = event.kind === 'error';
                      return (
                        <li
                          key={event.id}
                          data-trace-kind={event.kind}
                          data-trace-focused={isFocused ? 'true' : undefined}
                          className={cn(
                            'border-b border-border/60 py-1.5 pl-3 transition-colors last:border-b-0',
                            isFocused && 'bg-[var(--line-focus-bg)] shadow-[inset_3px_0_0_var(--line-focus-bar)]',
                            isError && !isFocused && 'shadow-[inset_2px_0_0_var(--destructive)]',
                          )}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                                #{event.sequence}
                              </span>
                              <span
                                className={cn(
                                  'truncate font-medium',
                                  isError ? 'text-destructive' : 'text-foreground',
                                )}
                              >
                                {event.label}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              {event.source?.file ? (
                                <button
                                  type="button"
                                  onClick={() => onLocateTraceEvent(event)}
                                  className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-[var(--code-surface)] px-1.5 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
                                >
                                  <FileCode2 className="size-3 text-primary" aria-hidden="true" />
                                  <span>
                                    {event.source.file}:{event.source.line}
                                  </span>
                                </button>
                              ) : null}
                              <time className="font-mono text-[11px] tabular-nums text-muted-foreground">
                                +{event.elapsedMs.toLocaleString()} ms
                              </time>
                            </div>
                          </div>

                          {event.error ? (
                            <p className="mt-1 break-all font-mono text-[11px] text-destructive">
                              {event.error}
                            </p>
                          ) : null}

                          {event.input !== undefined || event.output !== undefined ? (
                            <details className="mt-1">
                              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                                <ChevronRight className="size-3" aria-hidden="true" />
                                <span>查看载荷</span>
                              </summary>
                              <div className="mt-1 flex flex-col gap-1.5">
                                {event.input !== undefined ? (
                                  <pre className="max-h-36 overflow-auto rounded border border-border bg-[var(--code-surface)] p-2 font-mono text-[11px] leading-relaxed">
                                    {JSON.stringify(event.input, null, 2)}
                                  </pre>
                                ) : null}
                                {event.output !== undefined ? (
                                  <pre className="max-h-36 overflow-auto rounded border border-border bg-[var(--code-surface)] p-2 font-mono text-[11px] leading-relaxed">
                                    {JSON.stringify(event.output, null, 2)}
                                  </pre>
                                ) : null}
                              </div>
                            </details>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Automated Check Suite (Red -> Green) */}
      {activeTab === 'checks' ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--bg-canvas)] px-4 py-2">
            <div className="min-w-0 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                检验目标：{conversationCompleted ? '本课参考实现（固定模拟）' : `${checksTargetLabel}（观察 Red 证据）`}
              </span>
              <span className="ml-2">
                正式行为验收固定使用模拟响应，不消耗真实模型额度。
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {checking ? (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={onStopChecks}
                  className="h-8 gap-1.5 px-3 text-xs"
                >
                  <Square className="size-3" aria-hidden="true" />
                  <span>停止验收</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant={emphasizeCheckButton ? 'default' : 'outline'}
                  disabled={running || evaluating}
                  onClick={() => void onRunChecks()}
                  data-action="run-checks"
                  className="h-8 gap-1.5 px-3 text-xs"
                >
                  <Play className="size-3" aria-hidden="true" />
                  <span>运行验收套件</span>
                </Button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3" aria-live="polite">
            {!checks && !checking ? (
              <div className="flex flex-col items-start gap-2 py-4 text-xs text-muted-foreground">
                <p>
                  {conversationCompleted
                    ? '本课对话已完成，点击上方「运行验收套件」验证全部模拟检查用例。'
                    : '你可以现在先运行验收套件，观察练习起点或初版快照在哪些检查项上失败（Red），再回到左侧对话补齐实现。'}
                </p>
              </div>
            ) : null}

            {checks ? (
              <div
                data-check-status={checks.status}
                className="flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-[var(--bg-canvas)] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2">
                    {checking ? (
                      <LoaderCircle className="size-4 animate-spin text-primary" aria-hidden="true" />
                    ) : checks.status === 'passed' ? (
                      <CheckCircle2 className="size-4 text-[var(--role-agent)]" aria-hidden="true" />
                    ) : (
                      <XCircle className="size-4 text-destructive" aria-hidden="true" />
                    )}
                    <span className="font-semibold text-foreground">
                      {checking
                        ? '正在逐项运行模拟验收…'
                        : checks.status === 'passed'
                          ? `全部通过（${checkPassedCount}/${checkTotalCount} · Green）`
                          : checks.status === 'stopped'
                            ? '验收已停止'
                            : `未通过（${checkPassedCount}/${checkTotalCount} · Red）`}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                    规则 {checks.checksVersion} · 快照 {checks.snapshot?.project.version ?? mountedProject.version}
                  </span>
                </div>

                {isDiagnostic && checks.status === 'passed' && !conversationCompleted ? (
                  <p className="rounded-[5px] border border-[var(--status-amber)]/35 bg-[var(--status-amber-soft)] px-3 py-2 text-xs text-[var(--status-amber)]">
                    当前基线模拟检查已全绿；本课为诊断观察课，完成左侧全部诊断轮次后即点亮「已通过验收」。
                  </p>
                ) : null}

                {checks.message ? (
                  <p className="text-xs text-muted-foreground">{checks.message}</p>
                ) : null}

                <ol className="flex flex-col divide-y divide-border rounded-[6px] border border-border">
                  {checks.rows.map(row => (
                    <li
                      key={row.id}
                      data-check-id={row.id}
                      data-check-state={row.state}
                      className={cn(
                        'flex flex-col gap-1.5 px-3 py-2.5 text-xs transition-colors duration-500',
                        row.state === 'passed' && 'bg-[var(--role-agent-soft)]/40',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          {row.state === 'passed' ? (
                            <CheckCircle2
                              key="passed"
                              className="size-3.5 shrink-0 text-[var(--role-agent)] animate-in zoom-in-50 fade-in duration-300 motion-reduce:animate-none"
                              aria-hidden="true"
                            />
                          ) : row.state === 'failed' || row.state === 'error' ? (
                            <CircleAlert className="size-3.5 shrink-0 text-destructive" aria-hidden="true" />
                          ) : (
                            <Circle className="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                          )}
                          <span className="font-medium text-foreground">{row.label}</span>
                        </div>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 font-mono text-[11px]',
                            row.state === 'passed'
                              ? 'bg-[var(--role-agent-soft)] text-[var(--role-agent)]'
                              : row.state === 'failed' || row.state === 'error'
                                ? 'bg-destructive/10 text-destructive'
                                : 'bg-muted text-muted-foreground',
                          )}
                        >
                          {row.state === 'passed'
                            ? 'Green'
                            : row.state === 'failed'
                              ? 'Red'
                              : row.state === 'error'
                                ? '错误'
                                : row.state === 'stopped'
                                  ? '已停止'
                                  : '待运行'}
                        </span>
                      </div>

                      {row.evidence || row.error ? (
                        <p className="break-words pl-5.5 text-muted-foreground">
                          {row.evidence ?? row.error}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-2 pl-5.5">
                        {row.source?.file ? (
                          <button
                            type="button"
                            onClick={() => onLocateCheckRow(row)}
                            className="inline-flex items-center gap-1 rounded-[4px] border border-border bg-[var(--code-surface)] px-1.5 py-0.5 font-mono text-[11px] text-foreground hover:border-primary hover:bg-[var(--primary-soft)] hover:text-[var(--primary-soft-foreground)]"
                          >
                            <FileCode2 className="size-3 text-primary" aria-hidden="true" />
                            <span>
                              {row.source.file}:{row.source.line}
                            </span>
                          </button>
                        ) : null}

                        {row.runId ? (
                          <details className="w-full">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                              <ChevronRight className="size-3" aria-hidden="true" />
                              <span>查看实跑证据与轨迹（{row.events?.length ?? 0} 步）</span>
                            </summary>
                            <pre className="mt-1.5 max-h-48 overflow-auto rounded border border-border bg-[var(--code-surface)] p-2 font-mono text-[11px] leading-relaxed">
                              {JSON.stringify({ actual: row.actual, events: row.events }, null, 2)}
                            </pre>
                          </details>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Tab 3: Business Ledger (S3+) */}
      {activeTab === 'ledger' && capabilities.showLedgerTab ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[var(--bg-canvas)] px-4 py-2">
            <div
              role="group"
              aria-label="业务账本分类"
              className="inline-flex flex-wrap items-center gap-1"
            >
              {capabilities.ledgerTabs.map(tab => (
                <button
                  key={tab}
                  type="button"
                  aria-pressed={safeLedgerTab === tab}
                  onClick={() => {
                    onChangeLedgerTab(tab);
                    setLedgerNotice('');
                  }}
                  className={cn(
                    'h-7 rounded-[5px] border px-2.5 text-xs transition-colors',
                    safeLedgerTab === tab
                      ? 'border-primary bg-[var(--primary-soft)] font-semibold text-[var(--primary-soft-foreground)]'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  {LEDGER_LABELS[tab]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {safeLedgerTab === 'sessions' ? (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={running || checking || evaluating || !conversations.record}
                  onClick={() => {
                    if (conversations.store.create()) {
                      setLedgerNotice('已新建空白会话。');
                    }
                  }}
                  className="gap-1"
                >
                  <Plus className="size-3" aria-hidden="true" />
                  <span>新建会话</span>
                </Button>
              ) : null}
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={running || checking || evaluating}
                onClick={() => void handleClearLedger()}
                className="gap-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3" aria-hidden="true" />
                <span>清空本类测试记录</span>
              </Button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {ledgerNotice ? (
              <p
                role="status"
                className="mb-3 rounded-[5px] border border-border bg-muted/60 px-3 py-1.5 text-xs text-foreground"
              >
                {ledgerNotice}
              </p>
            ) : null}

            <div key={`${safeLedgerTab}-${ledgerVersion}`}>
              {safeLedgerTab === 'sessions' ? (
                <ProjectConversations
                  state={conversations}
                  disabled={running || checking || evaluating}
                  onCreate={() => {
                    if (conversations.store.create()) setLedgerNotice('已新建空白会话。');
                  }}
                  onSelect={id => {
                    if (conversations.store.select(id)) setLedgerNotice('已切换当前会话。');
                  }}
                  onRetry={conversations.store.retry}
                />
              ) : null}

              {safeLedgerTab === 'preferences' ? (
                <ProjectPreferences
                  question={businessInput}
                  disabled={running || checking || evaluating || !conversations.record}
                  execute={command => onRunSandbox({ input: command })}
                />
              ) : null}

              {safeLedgerTab === 'reports' ? (
                <ProjectReportControls
                  ownerScope={capabilities.ownerScope}
                  question={businessInput}
                  disabled={running || checking || evaluating}
                  io={reportIO}
                  execute={command => onRunSandbox({ input: command })}
                />
              ) : null}

              {safeLedgerTab === 'tasks' ? (
                <ProjectTasks
                  ownerScope={capabilities.ownerScope}
                  question={businessInput}
                  disabled={running || checking || evaluating}
                  io={taskIO}
                  execute={command => onRunSandbox({ input: command })}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 4: Engineering Evaluation (S9-S10) */}
      {activeTab === 'eval' && capabilities.showEvalTab ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-border bg-[var(--bg-canvas)] px-3 py-2 text-xs">
            <label className="flex flex-wrap items-center gap-2">
              <span className="font-medium text-foreground">内置对照基准</span>
              <select
                aria-label="内置评测基准"
                value={selectedBaseline.id}
                disabled={running || checking || evaluating}
                onChange={event => onChangeEvalBaselineId(event.target.value)}
                className="h-7 max-w-[300px] rounded-[5px] border border-border bg-background px-2 text-xs text-foreground"
              >
                {baselines.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.label} · {item.project.version}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <ProjectExport
                project={mountedProject}
                baseline={selectedBaseline.project}
                label="下载当前与基准工程"
              />
              <Button
                type="button"
                size="xs"
                variant="ghost"
                disabled={running || checking || evaluating}
                onClick={() => void handleClearEvaluations()}
                className="gap-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="size-3" aria-hidden="true" />
                <span>清空本类测试记录</span>
              </Button>
            </div>
          </div>

          {evalNotice ? (
            <p
              role="status"
              className="mb-3 rounded-[5px] border border-border bg-muted/60 px-3 py-1.5 text-xs text-foreground"
            >
              {evalNotice}
            </p>
          ) : null}

          {capabilities.evalPlanPreset === 'two-month-replay' ? (
            <div
              role="group"
              aria-label="只读评测计划预设"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-primary/35 bg-[var(--primary-soft)]/50 px-3 py-2 text-xs"
            >
              <span className="font-medium text-foreground">只读评测计划切换</span>
              <div className="inline-flex items-center gap-1 rounded-[5px] border border-border bg-background p-0.5">
                <button
                  type="button"
                  aria-pressed={evalPlanMode === 'default'}
                  disabled={running || checking || evaluating}
                  onClick={() => onChangeEvalPlanMode('default')}
                  className={cn(
                    'h-6 rounded-[4px] px-2 text-xs transition-colors',
                    evalPlanMode === 'default'
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  默认六例主计划
                </button>
                <button
                  type="button"
                  aria-pressed={evalPlanMode === 'two-month-replay'}
                  disabled={running || checking || evaluating}
                  onClick={() => onChangeEvalPlanMode('two-month-replay')}
                  className={cn(
                    'h-6 rounded-[4px] px-2 text-xs transition-colors',
                    evalPlanMode === 'two-month-replay'
                      ? 'bg-primary font-semibold text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  两月比较顺序回放预设（loop-reversed / loop-sequential）
                </button>
              </div>
            </div>
          ) : null}

          <ProjectEvaluationPanel
            key={evalVersion}
            storage={createBrowserRecordStorage}
            disabled={running || checking}
            onBusy={onEvaluatingChange}
            currentProject={mountedProject}
            execute={(options, replay) =>
              runProjectEvaluation(
                {
                  rules: replay?.rules ?? mountedProject,
                  frozenPlan:
                    replay?.plan ??
                    (capabilities.evalPlanPreset === 'two-month-replay' &&
                    evalPlanMode === 'two-month-replay'
                      ? twoMonthReplayEvaluationPlan
                      : undefined),
                  textPreviewSamples: replay?.textPreviewSamples,
                  candidates: [
                    {
                      label: replay ? '原失败版本' : selectedBaseline.label,
                      project: replay?.source ?? selectedBaseline.project,
                    },
                    {
                      label: `当前挂载版本（${mountedSnapshotLabel}）`,
                      project: mountedProject,
                    },
                  ],
                },
                {
                  ...options,
                  execute: (request, execution) => startExecution(request, execution).result,
                },
              )
            }
          />
        </div>
      ) : null}
    </section>
  );
}
