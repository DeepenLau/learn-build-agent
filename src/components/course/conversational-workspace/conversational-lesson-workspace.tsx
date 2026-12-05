'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useGroupRef } from 'react-resizable-panels';
import type { LineRange } from '@/components/code-view';
import { useModelSettings } from '@/components/course/model-settings';
import { useProjectConversations } from '@/components/course/project-context-provider';
import {
  useLessonConversations,
  useProjectProgressV2,
} from '@/components/course/project-progress-v2-provider';
import { Button } from '@/components/ui/button';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { computeProjectDiffSummary } from '@/lib/code-view';
import type { CheckReport, CheckRow } from '@/lib/execution/check';
import { startExecution } from '@/lib/execution/client';
import type { ReplayFrame } from '@/lib/project-course/trace-replay';
import type {
  ProjectScenario,
  ProjectSource,
  SandboxResult,
  SourceLocation,
  TraceEvent,
} from '@/lib/execution/types';
import type { McpSource } from '@/lib/mcp/sources';
import { projectModelBudget } from '@/lib/models/project';
import type { ModelSource } from '@/lib/models/sources';
import {
  getSnapshotProject,
  resolveCodeAnchor,
  type CodeAnchor,
  type SnapshotTarget,
  type VerificationAction,
} from '@/lib/project-course/conversation';
import type { ProjectLesson } from '@/lib/project-course/guide';
import { runProjectChecks } from '@/lib/project-course/guide-checks';
import { parseLessonDeepLinkHash } from '@/lib/project-course/lesson-hash';
import type { ProjectNavigationItem } from '@/lib/project-course/navigation';
import { browserPreferenceStore } from '@/lib/project-course/preference-browser';
import { browserReportStore } from '@/lib/project-course/report-browser';
import { browserTaskStore } from '@/lib/project-course/task-browser';
import {
  buildDisabledMirrorData,
  deriveLessonStep,
  getLessonNeighborNavigation,
  lessonSteps,
  resolveWorkspaceCapabilities,
  summarizeRunAnswer,
  type LessonStep,
  type ConsoleTabId,
  type LedgerSubTabId,
} from '@/lib/project-course/workspace-helpers';
import { CodeReviewStage, type CodeStageViewMode } from './code-review-stage';
import { LessonStepBar, type LessonStepAction } from './lesson-step-bar';
import { ConversationPane } from './conversation-pane';
import { MobileLessonReader } from './mobile-reader';
import { SandboxConsole, type EvalPlanMode } from './sandbox-console';
import { WorkspaceTopRail } from './workspace-top-rail';

export interface ConversationalLessonWorkspaceProps {
  lesson: ProjectLesson;
  navigation: readonly ProjectNavigationItem[];
  modelSources?: ModelSource[];
  mcpSources?: McpSource[];
}

function subscribeDesktop(callback: () => void) {
  const media = matchMedia('(min-width: 900px)');
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

function readIsDesktop() {
  return matchMedia('(min-width: 900px)').matches;
}

function serverIsDesktop() {
  return true;
}

// "全部展开"是每位学习者自己的界面偏好，只存在本机浏览器里。
const EXPANDED_KEY = 'agent-lab:workspace-expanded';
const expandedListeners = new Set<() => void>();

function subscribeExpanded(callback: () => void) {
  expandedListeners.add(callback);
  return () => expandedListeners.delete(callback);
}

function readExpanded() {
  try {
    return localStorage.getItem(EXPANDED_KEY) === '1';
  } catch {
    return false;
  }
}

function serverExpanded() {
  return false;
}

function writeExpanded(value: boolean) {
  try {
    localStorage.setItem(EXPANDED_KEY, value ? '1' : '0');
  } catch {
    // 存储不可用时只在本次页面内生效。
  }
  expandedListeners.forEach(listener => listener());
}

const SNAPSHOT_LABELS: Record<SnapshotTarget, string> = {
  starter: '练习起点',
  intermediate: '初版快照',
  reference: '参考实现',
};

export function ConversationalLessonWorkspace({
  lesson,
  navigation,
  modelSources,
  mcpSources,
}: ConversationalLessonWorkspaceProps) {
  const isDesktop = useSyncExternalStore(subscribeDesktop, readIsDesktop, serverIsDesktop);
  const progress = useProjectProgressV2();
  const lessonConversations = useLessonConversations();
  const businessConversations = useProjectConversations();
  const models = useModelSettings();

  const horizontalGroupRef = useGroupRef();
  const verticalGroupRef = useGroupRef();

  const isDiagnostic = lesson.conversation.mode === 'diagnostic';
  const capabilities = useMemo(() => resolveWorkspaceCapabilities(lesson), [lesson]);
  const relatedFiles = useMemo(
    () => lesson.conversation.relatedFiles ?? [],
    [lesson],
  );

  // Persisted conversation state for this lesson (survives reload)
  const record = lessonConversations.store.getLessonState(lesson);
  const lessonStatus = progress.getLessonStatus(lesson.id);

  // Desktop layout state
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [consoleExpanded, setConsoleExpanded] = useState(false);

  // Code stage state (null = derive cleanly from persisted snapshot without effect cascades)
  const [userCodeViewMode, setUserCodeViewMode] = useState<CodeStageViewMode | null>(null);
  const [inspectPatchSnapshot, setInspectPatchSnapshot] = useState<SnapshotTarget | null>(null);
  const [deepLinkSnapshot, setDeepLinkSnapshot] = useState<SnapshotTarget | null>(null);
  const [userSelectedFile, setUserSelectedFile] = useState<string | null>(null);
  const [focusLines, setFocusLines] = useState<LineRange | null>(null);
  const [revealDiff, setRevealDiff] = useState(false);
  const [revealKey, setRevealKey] = useState(0);

  const codeViewMode: CodeStageViewMode =
    userCodeViewMode ?? (isDiagnostic ? 'full' : record.activeSnapshot === 'starter' ? 'starter' : 'diff');

  // Persist lastLessonId in v2 progress store when visiting this lesson
  useEffect(() => {
    if (!progress.loaded) return;
    void progress.store.setLastLesson(lesson.id);
  }, [progress.loaded, progress.store, lesson.id]);

  // Per-lesson independent runtime state (never leaks across lessons)
  const [consoleTab, setConsoleTab] = useState<ConsoleTabId>('runtime');
  const [ledgerTab, setLedgerTab] = useState<LedgerSubTabId>(
    capabilities.ledgerTabs[0] ?? 'sessions',
  );
  const [businessInput, setBusinessInput] = useState(lesson.input);
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [mirrorDisabled, setMirrorDisabled] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [runMeta, setRunMeta] = useState<{
    id: string;
    snapshotVersion: string;
    snapshotLabel: string;
    input: string;
    isCommand?: boolean;
    scenario: ProjectScenario;
    mirrorDisabled: boolean;
    mode: 'simulated' | 'real';
  } | null>(null);
  const [sessionNotice, setSessionNotice] = useState('');
  const [activeTraceEventId, setActiveTraceEventId] = useState<string | null>(null);

  // Checks & Evaluation state
  const [localCheckReport, setLocalCheckReport] = useState<CheckReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [justPassed, setJustPassed] = useState(false);
  const [evalBaselineId, setEvalBaselineId] = useState('evaluation-baseline');
  const [evalPlanMode, setEvalPlanMode] = useState<EvalPlanMode>('default');
  const [evaluating, setEvaluating] = useState(false);

  // 分步聚焦：本次访问内的步骤推进状态
  const expanded = useSyncExternalStore(subscribeExpanded, readExpanded, serverExpanded);
  const [viewingStarterRun, setViewingStarterRun] = useState(false);
  const [reviewAcknowledged, setReviewAcknowledged] = useState(false);
  const [checksRunThisVisit, setChecksRunThisVisit] = useState(false);
  const [viewStepOverride, setViewStepOverride] = useState<{ step: LessonStep; from: LessonStep } | null>(null);
  const [consoleRequestedStep, setConsoleRequestedStep] = useState<LessonStep | null>(null);
  const [userTab, setUserTab] = useState<{ tab: ConsoleTabId; step: LessonStep } | null>(null);
  const [starterRun, setStarterRun] = useState<{ input: string; answer: string | null } | null>(null);
  const [afterAnswer, setAfterAnswer] = useState<string | null>(null);

  const steps = lessonSteps(isDiagnostic);
  const reachedStep = deriveLessonStep({
    phase: record.phase,
    observedStarter: record.observedStarter,
    isDiagnostic,
    passed: lessonStatus === 'passed',
    viewingStarterRun,
    reviewAcknowledged,
    checksRunThisVisit,
  });
  // 点回较早步骤只是查看；学习者一推进，覆盖自动失效。
  const step: LessonStep =
    viewStepOverride && viewStepOverride.from === reachedStep ? viewStepOverride.step : reachedStep;
  const focused = !expanded;
  const showCodePanel = !focused || step !== 'verify';
  // 诊断课作答、两轮课第二轮都要对照运行证据，这两种情况保留控制台。
  const promptNeedsEvidence = step === 'prompt' && (isDiagnostic || record.phase === 'round-1');
  const showConsolePanel =
    !focused ||
    step === 'observe' ||
    step === 'verify' ||
    promptNeedsEvidence ||
    consoleRequestedStep === step;
  const bothPanels = showCodePanel && showConsolePanel;
  const defaultTabForStep: ConsoleTabId = step === 'verify' ? 'checks' : 'runtime';
  const effectiveConsoleTab: ConsoleTabId = !focused
    ? consoleTab
    : userTab && userTab.step === step
      ? userTab.tab
      : defaultTabForStep;

  const activeExecutionRef = useRef<ReturnType<typeof startExecution> | null>(null);
  const activeChecksRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const stopAll = () => {
      activeChecksRef.current?.abort();
      activeExecutionRef.current?.stop();
    };
    window.addEventListener('course-before-navigation', stopAll);
    return () => {
      window.removeEventListener('course-before-navigation', stopAll);
      stopAll();
    };
  }, []);

  // Derive mounted snapshot and Diff base/target
  const effectiveDiffTargetSnapshot: SnapshotTarget =
    inspectPatchSnapshot ?? record.activeSnapshot;
  const isComparingStarter =
    !isDiagnostic && record.activeSnapshot !== 'starter' && codeViewMode === 'starter';
  const mountedSnapshot: SnapshotTarget = isDiagnostic
    ? 'reference'
    : isComparingStarter
      ? 'starter'
      : record.activeSnapshot;

  const mountedProject: ProjectSource = useMemo(
    () => getSnapshotProject(lesson, mountedSnapshot) ?? lesson.starter,
    [lesson, mountedSnapshot],
  );

  const codeDisplaySnapshot: SnapshotTarget = deepLinkSnapshot ?? mountedSnapshot;
  const codeDisplayProject: ProjectSource = useMemo(
    () => getSnapshotProject(lesson, codeDisplaySnapshot) ?? mountedProject,
    [lesson, codeDisplaySnapshot, mountedProject],
  );

  const diffTargetProject: ProjectSource = useMemo(
    () => getSnapshotProject(lesson, effectiveDiffTargetSnapshot) ?? lesson.reference,
    [lesson, effectiveDiffTargetSnapshot],
  );

  const diffBaseProject: ProjectSource = useMemo(() => {
    if (isDiagnostic) return lesson.starter;
    if (
      effectiveDiffTargetSnapshot === 'reference' &&
      record.turns.some(turn => turn.kind === 'intermediate')
    ) {
      return getSnapshotProject(lesson, 'intermediate') ?? lesson.starter;
    }
    return lesson.starter;
  }, [isDiagnostic, effectiveDiffTargetSnapshot, record.turns, lesson]);

  const diffSummary = useMemo(() => {
    if (isDiagnostic || effectiveDiffTargetSnapshot === 'starter') return null;
    return computeProjectDiffSummary(diffBaseProject, diffTargetProject);
  }, [isDiagnostic, effectiveDiffTargetSnapshot, diffBaseProject, diffTargetProject]);

  const defaultChangedFile = diffSummary?.changedFiles.find(item =>
    Object.hasOwn(codeDisplayProject.files, item.path),
  )?.path;
  const selectedFile =
    userSelectedFile && Object.hasOwn(codeDisplayProject.files, userSelectedFile)
      ? userSelectedFile
      : (defaultChangedFile ?? codeDisplayProject.entry);

  const persistedCheckReport = progress.record.checks[lesson.id] ?? null;
  const visibleCheckReport = localCheckReport ?? persistedCheckReport;

  // Helpers for vertical layout sizing
  const setVerticalSplit = useCallback(
    (codePct: number, consolePct: number) => {
      if (!bothPanels) return;
      verticalGroupRef.current?.setLayout({
        [`${lesson.id}-code`]: codePct,
        [`${lesson.id}-console`]: consolePct,
      });
    },
    [verticalGroupRef, lesson.id, bothPanels],
  );

  const handleChangeConsoleTab = useCallback(
    (nextTab: ConsoleTabId) => {
      setConsoleTab(nextTab);
      setUserTab({ tab: nextTab, step });
      setConsoleRequestedStep(step);
      if (!consoleExpanded) {
        if (nextTab === 'checks' || nextTab === 'eval') {
          setVerticalSplit(44, 56);
        } else {
          setVerticalSplit(54, 46);
        }
      }
    },
    [consoleExpanded, setVerticalSplit, step],
  );

  // Sync /knowledge-map deep links (#project-checks and #project-block-N) on mount and hashchange
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const applyHash = () => {
      const target = parseLessonDeepLinkHash(window.location.hash, lesson);
      if (!target) return;
      if (target.kind === 'checks') {
        handleChangeConsoleTab('checks');
        window.requestAnimationFrame(() => {
          const el = document.getElementById('project-checks');
          if (!el) return;
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
          el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        });
        return;
      }
      const { location } = target;
      setDeepLinkSnapshot(location.version);
      setInspectPatchSnapshot(location.version === 'starter' ? null : location.version);
      setUserCodeViewMode(location.version === 'starter' ? 'starter' : 'full');
      setUserSelectedFile(location.file);
      setRevealDiff(false);
      setFocusLines({ start: location.startLine, end: location.endLine });
    };

    const frameId = window.requestAnimationFrame(applyHash);
    window.addEventListener('hashchange', applyHash);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('hashchange', applyHash);
    };
  }, [lesson, handleChangeConsoleTab]);

  const handleToggleConsoleExpand = useCallback(() => {
    setConsoleExpanded(prev => {
      const next = !prev;
      if (next) {
        setVerticalSplit(30, 70);
      } else if (consoleTab === 'checks' || consoleTab === 'eval') {
        setVerticalSplit(44, 56);
      } else {
        setVerticalSplit(54, 46);
      }
      return next;
    });
  }, [consoleTab, setVerticalSplit]);

  // Execute sandbox with currently mounted project (or explicit override)
  const runSandbox = useCallback(
    async (override?: {
      project?: ProjectSource;
      snapshotLabel?: string;
      input?: unknown;
      scenario?: ProjectScenario;
      mirrorDisabled?: boolean;
    }): Promise<SandboxResult | undefined> => {
      if (evaluating || activeExecutionRef.current || activeChecksRef.current) return undefined;
      if (!businessConversations.record && override?.input === undefined) return undefined;

      const targetProject = structuredClone(override?.project ?? mountedProject);
      const targetLabel = override?.snapshotLabel ?? SNAPSHOT_LABELS[mountedSnapshot];
      const modelRun = models.captureProject();
      const effectiveScenario: ProjectScenario =
        modelRun.mode === 'simulated' ? (override?.scenario ?? scenario) : 'normal';
      const effectiveMirrorDisabled = override?.mirrorDisabled ?? mirrorDisabled;
      const isCommand = override?.input !== undefined && typeof override.input !== 'string';
      const effectiveInput = override?.input ?? businessInput;

      const conversation = businessConversations.record
        ? businessConversations.store.capture()
        : undefined;

      const runId = crypto.randomUUID();
      setSessionNotice('');
      setResult(null);
      setEvents([]);
      setActiveTraceEventId(null);
      setRunning(true);
      setRunMeta({
        id: runId,
        snapshotVersion: targetProject.version,
        snapshotLabel: targetLabel,
        input: typeof effectiveInput === 'string' ? effectiveInput : JSON.stringify(effectiveInput),
        isCommand,
        scenario: effectiveScenario,
        mirrorDisabled: effectiveMirrorDisabled,
        mode: modelRun.mode,
      });

      const execution = startExecution(
        {
          project: targetProject,
          runId,
          input: effectiveInput,
          conversation,
          ...(effectiveMirrorDisabled ? { data: buildDisabledMirrorData(targetProject) } : {}),
          scenario: effectiveScenario,
          budget: projectModelBudget,
          mode: modelRun.mode,
        },
        {
          task: browserTaskStore().handler(targetProject, {
            mode: modelRun.mode,
            model: modelRun.identity ?? null,
            configured: modelRun.mode === 'simulated' || Boolean(modelRun.identity),
          }),
          preference: browserPreferenceStore().handler(
            targetProject.id,
            conversation?.id ?? 'temporary',
          ),
          report: browserReportStore().handler(targetProject),
          model: modelRun.model,
          onEvent: event => setEvents(current => [...current, event]),
        },
      );
      activeExecutionRef.current = execution;

      try {
        const completed = await execution.result;
        setResult(completed);
        if (!isCommand) {
          const answer = summarizeRunAnswer(completed);
          if (targetProject.version === lesson.starter.version && typeof effectiveInput === 'string') {
            setStarterRun({ input: effectiveInput, answer });
          }
          else if (targetProject.version === lesson.reference.version) setAfterAnswer(answer);
        }
        if (isCommand && completed.status !== 'completed') {
          throw new Error(completed.error ?? '操作未完成');
        }
        if (completed.status === 'completed' && completed.conversation) {
          if (!businessConversations.store.commit(completed.conversation)) {
            setSessionNotice('会话已切换或更新，本次结果没有写入其他会话。');
          }
        }
        return completed;
      } finally {
        activeExecutionRef.current = null;
        setRunning(false);
      }
    },
    [
      evaluating,
      businessConversations.record,
      businessConversations.store,
      mountedProject,
      mountedSnapshot,
      models,
      scenario,
      mirrorDisabled,
      businessInput,
      lesson.starter.version,
      lesson.reference.version,
    ],
  );

  // Automated check suite (Red before completion -> Green against reference after completion)
  const handleRunChecks = useCallback(async () => {
    if (activeExecutionRef.current || activeChecksRef.current || evaluating) return;
    const isCompleted = record.phase === 'completed';
    const checkProject = isCompleted ? lesson.reference : mountedProject;
    const controller = new AbortController();
    activeChecksRef.current = controller;
    setChecksRunThisVisit(true);
    setChecking(true);
    setLocalCheckReport(null);

    try {
      await progress.store.load();
      const report = await runProjectChecks(
        lesson,
        { project: structuredClone(checkProject), revision: 0 },
        {
          signal: controller.signal,
          onProgress: next => setLocalCheckReport(next),
          execute: async (request, options) => {
            const execution = startExecution(request, options);
            activeExecutionRef.current = execution;
            try {
              return await execution.result;
            } finally {
              activeExecutionRef.current = null;
            }
          },
        },
      );
      setLocalCheckReport(report);

      // Persist check result only when testing lesson.reference (never clobber an existing passed badge with Red starter checks)
      const shouldPersist =
        checkProject.version === lesson.reference.version &&
        (report.status === 'passed' ||
          progress.record.checks[lesson.id]?.status !== 'passed' ||
          progress.record.checks[lesson.id]?.checksVersion !== lesson.checksVersion);

      if (shouldPersist) {
        await progress.store.recordCheck(report);
      }

      if (
        report.status === 'passed' &&
        (isCompleted || !isDiagnostic) &&
        checkProject.version === lesson.reference.version
      ) {
        setJustPassed(true);
        window.setTimeout(() => setJustPassed(false), 1200);
      }
    } finally {
      if (activeChecksRef.current === controller) {
        activeChecksRef.current = null;
        setChecking(false);
      }
    }
  }, [evaluating, record.phase, lesson, mountedProject, progress.store, progress.record.checks, isDiagnostic]);

  // Left-cabin handlers
  async function handleObserveStarter() {
    await lessonConversations.store.markObservedStarter(lesson);
    setViewingStarterRun(true);
    const observe = lesson.conversation.intro.observe;
    const presetScenario = (observe.presetScenarioId as ProjectScenario | undefined) ?? 'normal';
    const nextMirrorDisabled = Boolean(observe.disableMirror);

    setConsoleTab('runtime');
    setScenario(presetScenario);
    setMirrorDisabled(nextMirrorDisabled);
    setDeepLinkSnapshot(null);
    if (!isDiagnostic && record.activeSnapshot !== 'starter') {
      setUserCodeViewMode('starter');
    }
    if (observe.anchor) {
      handleLocateAnchor(observe.anchor);
    }

    await runSandbox({
      project: lesson.starter,
      snapshotLabel: SNAPSHOT_LABELS.starter,
      scenario: presetScenario,
      mirrorDisabled: nextMirrorDisabled,
    });
  }

  async function handleSubmitPrompt(promptText: string) {
    const prevSnapshot = record.activeSnapshot;
    const outcome = await lessonConversations.store.submitPrompt(lesson, promptText);
    const { evaluation } = outcome;

    if (evaluation.nextPhase === 'completed') {
      await progress.store.recordDialogCompleted(
        lesson.id,
        lesson.version,
        lesson.conversation.mode,
      );
      if (isDiagnostic && progress.record.checks[lesson.id]?.status === 'passed') {
        setJustPassed(true);
        window.setTimeout(() => setJustPassed(false), 1200);
      }
    }

    if (
      !isDiagnostic &&
      (evaluation.outcome === 'advance' ||
        evaluation.outcome === 'advance-intermediate' ||
        evaluation.outcome === 'fast-forward')
    ) {
      const fromProject =
        evaluation.outcome === 'fast-forward'
          ? lesson.starter
          : (getSnapshotProject(lesson, prevSnapshot) ?? lesson.starter);
      const toProject = getSnapshotProject(lesson, evaluation.nextSnapshot) ?? lesson.reference;
      const summary = computeProjectDiffSummary(fromProject, toProject);
      const firstChanged = summary.changedFiles[0]?.path ?? toProject.entry;

      setDeepLinkSnapshot(null);
      setInspectPatchSnapshot(null);
      setUserCodeViewMode('diff');
      setUserSelectedFile(firstChanged);
      setFocusLines(null);
      setRevealDiff(true);
      setRevealKey(k => k + 1);
    }
  }

  async function handleResetConversation() {
    await lessonConversations.store.resetLesson(lesson);
    setDeepLinkSnapshot(null);
    setInspectPatchSnapshot(null);
    setUserCodeViewMode(null);
    setUserSelectedFile(null);
    setFocusLines(null);
    setRevealDiff(false);
    setLocalCheckReport(null);
    setViewingStarterRun(false);
    setReviewAcknowledged(false);
    setChecksRunThisVisit(false);
    setViewStepOverride(null);
  }

  function handleLocateAnchor(anchor: CodeAnchor) {
    const resolved = resolveCodeAnchor(lesson, anchor);
    setDeepLinkSnapshot(null);
    setUserSelectedFile(anchor.file);
    setRevealDiff(false);
    if (isDiagnostic) {
      setUserCodeViewMode('full');
    } else if (anchor.target === 'starter') {
      setUserCodeViewMode('starter');
    } else if (record.activeSnapshot !== 'starter') {
      setInspectPatchSnapshot(anchor.target);
      setUserCodeViewMode(codeViewMode === 'starter' ? 'diff' : codeViewMode);
    }
    if (resolved.ok) {
      setFocusLines({ start: resolved.startLine, end: resolved.endLine });
    } else {
      setFocusLines(null);
    }
  }

  function handleSelectPatchFile(filePath: string, snapshot: SnapshotTarget) {
    setDeepLinkSnapshot(null);
    setInspectPatchSnapshot(snapshot);
    setUserSelectedFile(filePath);
    setUserCodeViewMode('diff');
    setFocusLines(null);
    setRevealDiff(false);
  }

  function handleLocateSource(source: SourceLocation) {
    if (!source.file || !Object.hasOwn(mountedProject.files, source.file)) return;
    setUserSelectedFile(source.file);
    setRevealDiff(false);
    setFocusLines({ start: source.line, end: source.line });
  }

  function handleLocateTraceEvent(event: TraceEvent) {
    setActiveTraceEventId(event.id);
    if (event.source?.file) {
      handleLocateSource(event.source);
    }
  }

  function handleFocusReplayFrame(frame: ReplayFrame) {
    setActiveTraceEventId(frame.eventId ?? null);
    if (frame.focus?.file) handleLocateSource(frame.focus);
  }

  function handleLocateCheckRow(row: CheckRow) {
    if (row.source?.file) {
      handleLocateSource(row.source);
    }
  }

  function handleVerificationAction(action: VerificationAction) {
    if (action.kind === 'run-sandbox') {
      handleChangeConsoleTab('runtime');
      const nextInput = action.input ?? businessInput;
      const nextScenario = (action.scenarioId as ProjectScenario | undefined) ?? scenario;
      const nextMirror =
        action.disableMirror !== undefined ? action.disableMirror : mirrorDisabled;
      if (action.input !== undefined) setBusinessInput(action.input);
      if (action.scenarioId !== undefined) setScenario(nextScenario);
      if (action.disableMirror !== undefined) setMirrorDisabled(nextMirror);
      if (!isDiagnostic && codeViewMode === 'starter') {
        setUserCodeViewMode('diff');
      }
      void runSandbox({
        project: getSnapshotProject(lesson, record.activeSnapshot) ?? lesson.reference,
        snapshotLabel: SNAPSHOT_LABELS[record.activeSnapshot],
        input: nextInput,
        scenario: nextScenario,
        mirrorDisabled: nextMirror,
      });
      return;
    }

    if (action.kind === 'switch-scenario') {
      handleChangeConsoleTab('runtime');
      setScenario(action.scenarioId as ProjectScenario);
      if (action.disableMirror !== undefined) {
        setMirrorDisabled(action.disableMirror);
      }
      return;
    }

    if (action.kind === 'run-checks') {
      handleChangeConsoleTab('checks');
      void handleRunChecks();
      return;
    }

    if (action.kind === 'open-ledger') {
      setLedgerTab(action.tab);
      handleChangeConsoleTab('ledger');
      return;
    }

    if (action.kind === 'run-eval') {
      if (action.baseline === 'starter') {
        setEvalBaselineId('starter');
      } else if (action.baseline === 'stage-reference') {
        setEvalBaselineId('stage-reference:S8');
      } else if (action.baseline === 'evaluation-baseline') {
        setEvalBaselineId('evaluation-baseline');
      }
      if (action.planPreset) {
        setEvalPlanMode(action.planPreset);
      }
      handleChangeConsoleTab('eval');
    }
  }

  const nextLesson = getLessonNeighborNavigation(navigation, lesson.id).next;
  const busy = running || checking || evaluating;
  const passed = lessonStatus === 'passed';
  let stepGuidance: string;
  let stepAction: LessonStepAction | undefined;
  if (step === 'observe') {
    if (viewingStarterRun || record.observedStarter) {
      stepGuidance = running
        ? '练习起点正在运行。'
        : `对照运行结果和执行轨迹：${lesson.conversation.intro.observe.expectedPhenomenon ?? lesson.conversation.intro.observe.prompt}`;
      stepAction =
        reachedStep === 'observe'
          ? {
              label: isDiagnostic ? '下一步：作答' : '下一步：写提示词',
              disabled: running,
              onClick: () => setViewingStarterRun(false),
            }
          : undefined;
    } else {
      stepGuidance = lesson.conversation.intro.observe.prompt;
      stepAction = { label: '运行练习起点', disabled: busy, onClick: () => void handleObserveStarter() };
    }
  } else if (step === 'prompt') {
    stepGuidance = isDiagnostic
      ? '在左侧回答诊断问题，说清你依据的现象和判断。'
      : '在左侧写开发提示词，说清本课要改哪里、怎么改。卡住时可以点输入框下方的“提示思路”。';
  } else if (step === 'review') {
    stepGuidance = '左侧是编码助手的说明，右侧是这次改了哪些代码。对照说明看懂改动，再去验收。';
    stepAction =
      reachedStep === 'review'
        ? { label: '看懂了，去验收', onClick: () => setReviewAcknowledged(true) }
        : undefined;
  } else if (passed) {
    // 顶栏已有"下一课"主按钮，这里不再重复。
    stepGuidance = nextLesson
      ? `本课已通过验收。下一课是「${nextLesson.title}」。`
      : '本课已通过验收。';
  } else {
    stepGuidance = checking
      ? '验收套件正在逐条运行。'
      : '验收套件会用几组输入运行改好的工程，逐条核对本课目标。';
    stepAction = { label: checking ? '验收中…' : '运行验收', disabled: busy, onClick: () => void handleRunChecks() };
  }
  const stepSecondary =
    focused && !showConsolePanel
      ? { label: '打开控制台', onClick: () => setConsoleRequestedStep(step) }
      : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-foreground">
      <WorkspaceTopRail
        lesson={lesson}
        navigation={navigation}
        mountedProject={mountedProject}
        mountedSnapshotLabel={SNAPSHOT_LABELS[mountedSnapshot]}
        lessonStatus={lessonStatus}
        justPassed={justPassed}
        isDesktop={isDesktop}
        leftCollapsed={leftCollapsed}
        onExpandLeft={() => setLeftCollapsed(false)}
        modelSources={modelSources}
        mcpSources={mcpSources}
      />

      {isDesktop ? (
        <LessonStepBar
          steps={steps}
          reachedStep={reachedStep}
          viewStep={step}
          passed={passed}
          guidance={stepGuidance}
          action={stepAction}
          secondaryAction={stepSecondary}
          expanded={expanded}
          onSelectStep={target => setViewStepOverride(target === reachedStep ? null : { step: target, from: reachedStep })}
          onToggleExpanded={() => writeExpanded(!expanded)}
        />
      ) : null}

      {!isDesktop ? (
        <MobileLessonReader lesson={lesson} navigation={navigation} record={record} />
      ) : (
        <div className="h-[calc(100dvh-92px)] min-h-0 w-full overflow-hidden">
          <ResizablePanelGroup
            id={`workspace-h-${lesson.id}`}
            orientation="horizontal"
            groupRef={horizontalGroupRef}
            className="h-full w-full"
          >
            {!leftCollapsed ? (
              <>
                <ResizablePanel
                  id={`${lesson.id}-left`}
                  defaultSize="40%"
                  minSize="30%"
                  maxSize="52%"
                  className="min-h-0 min-w-0 overflow-hidden"
                >
                  <ConversationPane
                    lesson={lesson}
                    record={record}
                    storageError={lessonConversations.error}
                    activeFile={selectedFile}
                    sandboxRunning={running || checking || evaluating}
                    onCollapseLeft={() => setLeftCollapsed(true)}
                    onObserveStarter={() => void handleObserveStarter()}
                    onSubmitPrompt={handleSubmitPrompt}
                    onResetConversation={handleResetConversation}
                    onRetryStorage={async () => {
                      await lessonConversations.store.retry();
                    }}
                    onLocateAnchor={handleLocateAnchor}
                    onSelectPatchFile={handleSelectPatchFile}
                    onVerificationAction={handleVerificationAction}
                  />
                </ResizablePanel>

                <ResizableHandle
                  aria-label="调整左右工作舱宽度，双击复位 40% : 60%"
                  title="拖动调整宽度，双击复位 40% : 60%"
                  onDoubleClick={() => {
                    horizontalGroupRef.current?.setLayout({
                      [`${lesson.id}-left`]: 40,
                      [`${lesson.id}-right`]: 60,
                    });
                  }}
                  className="w-[5px] bg-border/60 transition-colors hover:bg-primary/50"
                />
              </>
            ) : null}

            <ResizablePanel
              id={`${lesson.id}-right`}
              defaultSize={leftCollapsed ? '100%' : '60%'}
              minSize="48%"
              className="min-h-0 min-w-0 overflow-hidden"
            >
              <ResizablePanelGroup
                key={`${showCodePanel ? 'c' : ''}${showConsolePanel ? 'k' : ''}`}
                id={`workspace-v-${lesson.id}`}
                orientation="vertical"
                groupRef={verticalGroupRef}
                className="h-full w-full"
              >
                {showCodePanel ? (
                <ResizablePanel
                  id={`${lesson.id}-code`}
                  defaultSize={bothPanels ? '54%' : '100%'}
                  minSize={bothPanels ? '28%' : '100%'}
                  maxSize={bothPanels ? '72%' : '100%'}
                  className="min-h-0 min-w-0 overflow-hidden"
                >
                  <CodeReviewStage
                    isDiagnostic={isDiagnostic}
                    mountedProject={codeDisplayProject}
                    mountedSnapshot={codeDisplaySnapshot}
                    conversationSnapshot={record.activeSnapshot}
                    inspectedSnapshot={deepLinkSnapshot}
                    diffBaseProject={diffBaseProject}
                    diffTargetProject={diffTargetProject}
                    diffSummary={diffSummary}
                    relatedFiles={relatedFiles}
                    activeFile={selectedFile}
                    viewMode={codeViewMode}
                    focusLines={focusLines}
                    revealDiff={revealDiff}
                    revealKey={revealKey}
                    onSelectFile={path => {
                      setUserSelectedFile(path);
                      setFocusLines(null);
                      setRevealDiff(false);
                    }}
                    onChangeViewMode={mode => {
                      setDeepLinkSnapshot(null);
                      setInspectPatchSnapshot(null);
                      setUserCodeViewMode(mode);
                      setFocusLines(null);
                      setRevealDiff(false);
                    }}
                    onRevealComplete={() => setRevealDiff(false)}
                    onLineClick={line => {
                      setFocusLines({ start: line, end: line });
                    }}
                  />
                </ResizablePanel>
                ) : null}

                {bothPanels ? (
                <ResizableHandle
                  aria-label="调整代码区与沙箱控制台高度，双击复位"
                  title="拖动调整高度，双击复位默认比例"
                  onDoubleClick={() => {
                    setConsoleExpanded(false);
                    if (consoleTab === 'checks' || consoleTab === 'eval') {
                      setVerticalSplit(44, 56);
                    } else {
                      setVerticalSplit(54, 46);
                    }
                  }}
                  className="h-[5px] bg-border/60 transition-colors hover:bg-primary/50"
                />
                ) : null}

                {showConsolePanel ? (
                <ResizablePanel
                  id={`${lesson.id}-console`}
                  defaultSize={bothPanels ? '46%' : '100%'}
                  minSize={bothPanels ? '28%' : '100%'}
                  maxSize={bothPanels ? '72%' : '100%'}
                  className="flex min-h-0 min-w-0 flex-col overflow-hidden"
                >
                  {focused && step === 'verify' && passed && starterRun ? (
                    <BeforeAfterStrip
                      before={starterRun.answer}
                      after={afterAnswer}
                      running={running}
                      onRunAfter={() =>
                        void runSandbox({
                          project: lesson.reference,
                          snapshotLabel: SNAPSHOT_LABELS.reference,
                          input: starterRun.input,
                        })
                      }
                    />
                  ) : null}
                  <div className="min-h-0 flex-1">
                  <SandboxConsole
                    lesson={lesson}
                    capabilities={capabilities}
                    mountedProject={mountedProject}
                    mountedSnapshotLabel={SNAPSHOT_LABELS[mountedSnapshot]}
                    isDiagnostic={isDiagnostic}
                    conversationCompleted={record.phase === 'completed'}
                    lessonStatus={lessonStatus}
                    modelMode={models.mode}
                    activeTab={effectiveConsoleTab}
                    onChangeTab={handleChangeConsoleTab}
                    ledgerTab={ledgerTab}
                    onChangeLedgerTab={setLedgerTab}
                    expanded={consoleExpanded}
                    onToggleExpand={handleToggleConsoleExpand}
                    businessInput={businessInput}
                    onChangeBusinessInput={setBusinessInput}
                    scenario={scenario}
                    onChangeScenario={setScenario}
                    mirrorDisabled={mirrorDisabled}
                    onChangeMirrorDisabled={setMirrorDisabled}
                    running={running}
                    result={result}
                    events={events}
                    runMeta={runMeta}
                    sessionNotice={sessionNotice}
                    activeTraceEventId={activeTraceEventId}
                    onRunSandbox={override => runSandbox(override)}
                    onStopSandbox={() => {
                      activeExecutionRef.current?.stop();
                    }}
                    onLocateTraceEvent={handleLocateTraceEvent}
                    onLocateSource={handleLocateSource}
                    onFocusReplayFrame={handleFocusReplayFrame}
                    checks={visibleCheckReport}
                    checksTargetLabel={SNAPSHOT_LABELS[mountedSnapshot]}
                    checking={checking}
                    onRunChecks={handleRunChecks}
                    onStopChecks={() => {
                      activeChecksRef.current?.abort();
                      activeExecutionRef.current?.stop();
                    }}
                    onLocateCheckRow={handleLocateCheckRow}
                    evalBaselineId={evalBaselineId}
                    onChangeEvalBaselineId={setEvalBaselineId}
                    evalPlanMode={evalPlanMode}
                    onChangeEvalPlanMode={setEvalPlanMode}
                    evaluating={evaluating}
                    onEvaluatingChange={setEvaluating}
                  />
                  </div>
                </ResizablePanel>
                ) : null}
              </ResizablePanelGroup>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      )}
    </div>
  );
}

/** 验收通过后，把同一输入在改之前和改之后的回答并排放在一起。 */
function BeforeAfterStrip({
  before,
  after,
  running,
  onRunAfter,
}: {
  before: string | null;
  after: string | null;
  running: boolean;
  onRunAfter: () => void;
}) {
  return (
    <div className="grid shrink-0 grid-cols-2 gap-3 border-b border-border bg-[var(--bg-canvas)] px-4 py-3 text-xs">
      <div className="min-w-0">
        <p className="mb-1 font-semibold text-muted-foreground">改之前</p>
        <p className="line-clamp-3 text-foreground">{before ?? '练习起点没有返回回答。'}</p>
      </div>
      <div className="min-w-0">
        <p className="mb-1 font-semibold text-muted-foreground">改之后</p>
        {after ? (
          <p className="line-clamp-3 text-foreground">{after}</p>
        ) : (
          <Button variant="outline" size="sm" disabled={running} onClick={onRunAfter}>
            {running ? '运行中…' : '用同一个输入运行改好的版本'}
          </Button>
        )}
      </div>
    </div>
  );
}
