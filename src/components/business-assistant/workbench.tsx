'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  Activity,
  ArrowUpRight,
  Monitor,
  Moon,
  PanelLeft,
  Plus,
  Send,
  SlidersHorizontal,
  Square,
  Sun,
  X,
} from 'lucide-react';
import { queryReadMetrics } from '../../lib/execution/query-activity';
import type { ProjectScenario, ProjectSource, SandboxResult, TraceEvent } from '../../lib/execution/types';
import type { ReportDecision, ReportRecord } from '../../lib/project-course/report-store';
import {
  AnalysisArtifactCards,
  PreferencesModal,
  ReportApprovalCard,
  TaskCheckpointCard,
} from './artifact-cards';
import { LightweightCodePane } from './code-pane';
import { FAULT_SCENARIO_GROUPS, findFaultScenario } from './scenarios';
import {
  detectProjectCapabilities,
  extractAnswerText,
  extractErrorsFromValue,
  extractFactsFromValue,
  formatCents,
  getHostCopy,
  prioritizedSourceFiles,
  shortRecordId,
  type BusinessTurn,
  type ConversationStateView,
  type MobileTab,
  type ModelStatusView,
  type ReportHostIO,
  type StageOption,
  type TaskHostIO,
  type TaskListItem,
  type WorkbenchHostKind,
  type XrayTab,
} from './types';

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

function subscribeDesktop(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const query = window.matchMedia('(min-width: 900px)');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function getIsDesktop(): boolean {
  if (typeof window === 'undefined') return true;
  return window.matchMedia('(min-width: 900px)').matches;
}

function nowTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function formatByteSize(value: unknown): string {
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(value ?? null)).length;
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  } catch {
    return '0 B';
  }
}

function summarizeTraceDetail(event: TraceEvent): string {
  if (event.error) return event.error;
  const payload = event.output ?? event.input;
  if (payload === undefined) return event.kind;
  if (typeof payload === 'string') return payload.slice(0, 140);
  try {
    const text = JSON.stringify(payload);
    return text.length > 140 ? text.slice(0, 140) + '…' : text;
  } catch {
    return event.kind;
  }
}

function condenseTraceEvents(events: TraceEvent[]): TraceEvent[] {
  const result: TraceEvent[] = [];
  let deltaCount = 0;
  let deltaFirst: TraceEvent | null = null;
  let deltaText = '';
  const flushDeltas = () => {
    if (!deltaFirst) return;
    result.push({
      ...deltaFirst,
      label: `流式输出（${deltaCount} 段）`,
      output: deltaText.slice(0, 140),
    });
    deltaCount = 0;
    deltaFirst = null;
    deltaText = '';
  };
  for (const event of events) {
    if (event.kind === 'text-delta') {
      if (!deltaFirst) deltaFirst = event;
      deltaCount += 1;
      deltaText += String(event.output ?? '');
      continue;
    }
    flushDeltas();
    result.push(event);
  }
  flushDeltas();
  return result;
}

type StandaloneTheme = 'system' | 'light' | 'dark';
const STANDALONE_THEME_KEY = 'agent-lab:standalone-theme:v1';

function readStandaloneTheme(): StandaloneTheme {
  if (typeof document === 'undefined') return 'system';
  const attr = document.documentElement.dataset.theme;
  if (attr === 'light' || attr === 'dark' || attr === 'system') return attr;
  try {
    const saved = localStorage.getItem(STANDALONE_THEME_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    /* ignore */
  }
  return 'system';
}

function subscribeStandaloneTheme(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('baw-theme-change', listener);
  return () => window.removeEventListener('baw-theme-change', listener);
}

function StandaloneThemeButton() {
  const theme = useSyncExternalStore(subscribeStandaloneTheme, readStandaloneTheme, () => 'system' as const);

  useEffect(() => {
    const saved = readStandaloneTheme();
    if (document.documentElement.dataset.theme !== saved) {
      document.documentElement.dataset.theme = saved;
    }
  }, []);

  function cycle() {
    const next: StandaloneTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STANDALONE_THEME_KEY, next);
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event('baw-theme-change'));
  }

  const label = theme === 'dark' ? '深色' : theme === 'light' ? '浅色' : '跟随系统';
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  return (
    <button
      type="button"
      className="baw-btn baw-btn-ghost baw-btn-icon"
      onClick={cycle}
      aria-label={`切换外观主题，当前为${label}`}
      title={`外观主题：${label}（点击切换）`}
    >
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

export interface TopBarControlHelpers {
  leftOpen: boolean;
  toggleLeft: () => void;
  xrayOpen: boolean;
  toggleXray: () => void;
  faultArmed: boolean;
}

export interface BusinessAssistantWorkbenchProps {
  host: WorkbenchHostKind;
  project: ProjectSource;
  projectDigest?: string;
  sourceRefreshKey?: string;
  /** Web experience stage selector options (11 tiers: final + S1-S10). */
  stages?: readonly StageOption[];
  selectedStageKey?: string;
  onSelectStage?: (key: string) => void;
  /** Optional custom top bar renderer (used by /experience to mount shared <AppTopRail>). */
  renderTopBar?: (controls: TopBarControlHelpers) => ReactNode;
  /** Optional custom code viewer (used by /experience to inject Shiki <ReadOnlyCodeView>). */
  renderCodeView?: (props: { code: string; filePath: string; focusLine: number | null; onLineClick: (line: number) => void }) => ReactNode;
  /** Optional evaluation panel content rendered inside the X-Ray 工程评测 tab. */
  evaluationSlot?: ReactNode;
  conversations: ConversationStateView;
  model: ModelStatusView;
  scenario: ProjectScenario;
  onScenarioChange: (scenario: ProjectScenario) => void;
  running: boolean;
  disabled: boolean;
  defaultInput?: string;
  onExecute: (input: unknown, onLiveEvent?: (event: TraceEvent) => void) => Promise<SandboxResult | undefined>;
  onStop: () => void;
  reportIO: ReportHostIO;
  taskIO: TaskHostIO;
  /** Optional initial reports for SSR/tests without touching storage. */
  initialReports?: ReportRecord[];
  /** Optional status notice from host. */
  hostNotice?: string;
  /** Optional standalone server address label (defaults to 127.0.0.1:4102). */
  standaloneAddress?: string;
  /** Optional MCP connection badge for standalone. */
  standaloneMcpLabel?: string;
}

export function BusinessAssistantWorkbench({
  host,
  project,
  projectDigest,
  sourceRefreshKey,
  stages,
  selectedStageKey,
  onSelectStage,
  renderTopBar,
  renderCodeView,
  evaluationSlot,
  conversations,
  model,
  scenario,
  onScenarioChange,
  running,
  disabled,
  defaultInput = '2026-10华东线上销售额',
  onExecute,
  onStop,
  reportIO,
  taskIO,
  initialReports,
  hostNotice,
  standaloneAddress = '127.0.0.1:4102',
  standaloneMcpLabel = 'MCP HTTP 子进程已连接',
}: BusinessAssistantWorkbenchProps) {
  const copy = getHostCopy(host);
  const capabilities = useMemo(() => detectProjectCapabilities(project), [project]);
  const desktop = useSyncExternalStore(subscribeDesktop, getIsDesktop, () => true);
  const readonlyMobile = host === 'web' && !desktop;

  // Layout state: /experience opens X-Ray by default; standalone collapses X-Ray by default.
  const [leftOpen, setLeftOpen] = useState(true);
  const [xrayOpen, setXrayOpen] = useState(host === 'web');
  const [xrayWidth, setXrayWidth] = useState(428);
  const [draggingSplitter, setDraggingSplitter] = useState(false);
  const [xrayTab, setXrayTab] = useState<XrayTab>('trace');
  const [mobileTab, setMobileTab] = useState<MobileTab>('chat');

  // Composer & intent state (natural language first, optional quick-fill intent + scope)
  const stageInputKey = `${selectedStageKey ?? ''}:${defaultInput}`;
  const [promptDraft, setPromptDraft] = useState<{ key: string; text: string }>({
    key: stageInputKey,
    text: defaultInput,
  });
  const promptText = promptDraft.key === stageInputKey ? promptDraft.text : defaultInput;
  const setPromptText = (text: string) => setPromptDraft({ key: stageInputKey, text });
  const [intent, setIntent] = useState<'ask' | 'report' | 'task'>('ask');
  const [scopeEnabled, setScopeEnabled] = useState(false);
  const [scopeMonths, setScopeMonths] = useState('2026-10');
  const [scopeRegion, setScopeRegion] = useState('华东');
  const [scopeChannel, setScopeChannel] = useState('online');

  // Live turns, trace focus, source focus
  const [turns, setTurns] = useState<BusinessTurn[]>([]);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [inPlaceTrace, setInPlaceTrace] = useState<TraceEvent[] | null>(null);
  const [focusedTraceSeq, setFocusedTraceSeq] = useState<number | null>(null);
  const orderedFiles = useMemo(() => prioritizedSourceFiles(project), [project]);
  const [selectedFile, setSelectedFile] = useState<string>(orderedFiles[0] ?? project.entry);
  const [focusLine, setFocusLine] = useState<number | null>(1);

  // Persisted ledgers (reports & tasks)
  const [reports, setReports] = useState<ReportRecord[]>(initialReports ?? []);
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [taskValues, setTaskValues] = useState<Record<string, Record<string, unknown>>>({});
  const [selectedReportId, setSelectedReportId] = useState<string | null>(initialReports?.[0]?.state.subject.reportId ?? null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [ledgerBusy, setLedgerBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  // Two-beat approval feedback state
  const [poppedReportId, setPoppedReportId] = useState<string | null>(null);
  const [pulsingReportId, setPulsingReportId] = useState<string | null>(null);
  const [pulsingTrace, setPulsingTrace] = useState(false);
  const pulseTimers = useRef<number[]>([]);

  // Preferences modal state
  const [prefOpen, setPrefOpen] = useState(false);
  const [prefCount, setPrefCount] = useState<number | null>(null);

  const shellRef = useRef<HTMLDivElement>(null);
  const threadScrollRef = useRef<HTMLDivElement>(null);

  const resolvedFile = Object.hasOwn(project.files, selectedFile)
    ? selectedFile
    : (orderedFiles[0] ?? project.entry);

  const activeSessionId = conversations.state.record?.selected ?? 'default';
  const activeSession = conversations.state.record?.sessions.find(item => item.id === activeSessionId);

  const visibleTurns = useMemo(
    () => (capabilities.session ? turns.filter(turn => turn.sessionId === activeSessionId) : turns),
    [turns, capabilities.session, activeSessionId],
  );

  const activeTurn = useMemo(
    () => turns.find(item => item.id === activeTurnId) ?? visibleTurns.at(-1) ?? turns.at(-1) ?? null,
    [turns, activeTurnId, visibleTurns],
  );

  const activeEvents = useMemo(
    () => inPlaceTrace ?? activeTurn?.events ?? [],
    [inPlaceTrace, activeTurn],
  );
  const condensedTrace = useMemo(() => condenseTraceEvents(activeEvents), [activeEvents]);
  const readMetrics = useMemo(() => queryReadMetrics(activeEvents), [activeEvents]);

  const faultArmed = model.mode === 'simulated' && scenario !== 'normal';
  const currentStageOption = stages?.find(item => item.key === selectedStageKey) ?? stages?.[0];
  const effectiveDisabled = disabled || running || ledgerBusy || readonlyMobile;

  // Clear pending timers on unmount
  useEffect(() => {
    const timers = pulseTimers.current;
    return () => {
      for (const id of timers) window.clearTimeout(id);
      timers.length = 0;
    };
  }, []);

  const refreshLedgers = useCallback(async () => {
    try {
      const [nextReports, nextTasks] = await Promise.all([
        capabilities.report ? reportIO.list().catch(() => []) : Promise.resolve([]),
        capabilities.task ? taskIO.list().catch(() => []) : Promise.resolve([]),
      ]);
      setReports(nextReports);
      setTasks(nextTasks);
    } catch {
      /* ignore background refresh errors */
    }
  }, [capabilities.report, capabilities.task, reportIO, taskIO]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      capabilities.report ? reportIO.list().catch(() => []) : Promise.resolve([]),
      capabilities.task ? taskIO.list().catch(() => []) : Promise.resolve([]),
    ]).then(([nextReports, nextTasks]) => {
      if (!active) return;
      setReports(nextReports);
      setTasks(nextTasks);
    });
    return () => {
      active = false;
    };
  }, [capabilities.report, capabilities.task, reportIO, taskIO, sourceRefreshKey, project.version]);

  function buildScopeGrant() {
    if (!scopeEnabled) return {};
    const parsedMonths = scopeMonths.split(/[,，]/).map(item => item.trim()).filter(Boolean);
    if (!parsedMonths.length) return {};
    return {
      grant: {
        queries: parsedMonths.map(month => ({
          month,
          ...(scopeRegion ? { region: scopeRegion } : {}),
          ...(scopeChannel ? { channel: scopeChannel } : {}),
        })),
      },
    };
  }

  function triggerTwoBeatFeedback(reportId: string, finalEvents: TraceEvent[]) {
    for (const id of pulseTimers.current) window.clearTimeout(id);
    pulseTimers.current = [];
    // Beat 1: stamp pop on report card immediately
    setPoppedReportId(reportId);
    // Beat 2 (110ms later): emerald pulse on left ledger item + right trace rail
    const t1 = window.setTimeout(() => {
      setPulsingReportId(reportId);
      setPulsingTrace(true);
      const lastSeq = finalEvents.at(-1)?.sequence ?? null;
      if (lastSeq !== null) setFocusedTraceSeq(lastSeq);
    }, 110);
    const t2 = window.setTimeout(() => {
      setPoppedReportId(null);
      setPulsingReportId(null);
      setPulsingTrace(false);
    }, 1050);
    pulseTimers.current.push(t1, t2);
  }

  function scrollToBottom() {
    window.requestAnimationFrame(() => {
      const el = threadScrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }

  async function runTurn(
    command: unknown,
    displayPrompt: string,
    meta: { intentLabel?: string; scopeBadge?: string; reportId?: string; taskId?: string } = {},
  ): Promise<SandboxResult | undefined> {
    if (disabled || running || readonlyMobile) return undefined;
    setActionError('');
    const turnId = `turn-${crypto.randomUUID()}`;
    const newTurn: BusinessTurn = {
      id: turnId,
      sessionId: activeSessionId,
      createdAt: nowTimeLabel(),
      prompt: displayPrompt,
      intentLabel: meta.intentLabel,
      scopeBadge: meta.scopeBadge,
      mode: model.mode,
      scenario,
      running: true,
      result: null,
      events: [],
      reportId: meta.reportId,
      taskId: meta.taskId,
    };
    setTurns(prev => [...prev, newTurn]);
    setActiveTurnId(turnId);
    setInPlaceTrace(null);
    setFocusedTraceSeq(null);
    scrollToBottom();

    const liveEvents: TraceEvent[] = [];
    try {
      const completed = await onExecute(command, event => {
        liveEvents.push(event);
        setTurns(prev =>
          prev.map(item => (item.id === turnId ? { ...item, events: [...liveEvents] } : item)),
        );
      });
      const finalEvents = completed?.events?.length ? completed.events : liveEvents;
      let discoveredTaskId = meta.taskId;
      let discoveredReportId = meta.reportId;

      if (completed?.status === 'completed' && completed.value && typeof completed.value === 'object') {
        const val = asRecord(completed.value);
        const taskObj = asRecord(val.task);
        if (typeof taskObj.position === 'string') {
          const tid = typeof taskObj.id === 'string' ? taskObj.id : discoveredTaskId;
          if (tid) {
            discoveredTaskId = tid;
            setTaskValues(prev => ({ ...prev, [tid]: taskObj }));
            setSelectedTaskId(tid);
          }
        }
        const repObj = asRecord(val.record);
        const subject = asRecord(asRecord(repObj.state).subject);
        if (typeof subject.reportId === 'string') {
          discoveredReportId = subject.reportId;
          setSelectedReportId(subject.reportId);
        }
      }

      setTurns(prev =>
        prev.map(item =>
          item.id === turnId
            ? {
              ...item,
              running: false,
              result: completed ?? null,
              events: finalEvents,
              reportId: discoveredReportId,
              taskId: discoveredTaskId,
            }
            : item,
        ),
      );

      await refreshLedgers();
      scrollToBottom();
      return completed;
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '执行未完成，请重试。';
      setActionError(message);
      setTurns(prev =>
        prev.map(item =>
          item.id === turnId
            ? {
              ...item,
              running: false,
              result: item.result ?? { status: 'failed', error: message, logs: [], events: liveEvents, elapsedMs: 0 },
              events: liveEvents,
            }
            : item,
        ),
      );
      await refreshLedgers();
      return undefined;
    }
  }

  async function handleSubmitComposer(override?: { mode: 'ask' | 'report' | 'task'; text?: string }) {
    if (effectiveDisabled) return;
    const modeToRun = override?.mode ?? intent;
    const question = (override?.text ?? promptText).trim() || defaultInput;
    const scopeGrant = buildScopeGrant();
    const scopeText = scopeEnabled
      ? [scopeMonths, scopeRegion || '全部地区', scopeChannel || '全部渠道'].filter(Boolean).join(' · ')
      : undefined;

    if (modeToRun === 'report' && capabilities.report) {
      const id = crypto.randomUUID();
      setIntent('ask');
      await runTurn(
        { action: 'prepare', id, requestId: crypto.randomUUID(), question, ...scopeGrant },
        `起草待审批报告：${question}`,
        { intentLabel: '报告起草', scopeBadge: scopeText, reportId: id },
      );
      setSelectedReportId(id);
      return;
    }

    if (modeToRun === 'task' && capabilities.task) {
      const id = crypto.randomUUID();
      setIntent('ask');
      await runTurn(
        { action: 'task-start', id, question, ...scopeGrant },
        `启动分阶段核查任务：${question}`,
        { intentLabel: '持久任务', scopeBadge: scopeText, taskId: id },
      );
      setSelectedTaskId(id);
      return;
    }

    await runTurn(question, question);
  }

  async function runInPlace(command: unknown, targetReportId?: string, targetTaskId?: string): Promise<SandboxResult | undefined> {
    const liveEvents: TraceEvent[] = [];
    const completed = await onExecute(command, event => {
      liveEvents.push(event);
      setInPlaceTrace([...liveEvents]);
    });
    const finalEvents = completed?.events?.length ? completed.events : liveEvents;
    if (finalEvents.length > 0) {
      setInPlaceTrace(finalEvents);
    }
    if (completed && completed.status !== 'completed') {
      throw new Error(completed.error ?? '操作未完成。');
    }
    if (completed?.value && typeof completed.value === 'object') {
      const val = asRecord(completed.value);
      const taskObj = asRecord(val.task);
      if (typeof taskObj.position === 'string') {
        const tid = typeof taskObj.id === 'string' ? taskObj.id : targetTaskId;
        if (tid) {
          setTaskValues(prev => ({ ...prev, [tid]: taskObj }));
          setSelectedTaskId(tid);
        }
      }
      if (targetReportId) setSelectedReportId(targetReportId);
    }
    return completed;
  }

  async function handleApproveAndDeliver(record: ReportRecord) {
    if (effectiveDisabled) return;
    const reportId = record.state.subject.reportId;
    setLedgerBusy(true);
    setActionError('');
    try {
      if (record.grant?.decision !== 'approved') {
        await reportIO.review(reportId, record.binding, 'approved');
      }
      if (record.state.status !== 'approved') {
        await runInPlace({ action: 'approve', id: reportId }, reportId);
      }
      const completed = await runInPlace({ action: 'deliver', id: reportId }, reportId);
      await refreshLedgers();
      if (completed?.status === 'completed') {
        triggerTwoBeatFeedback(reportId, completed.events ?? []);
      }
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '报告审批或交付失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  async function handleReportAction(
    record: ReportRecord,
    action: 'approve' | 'reject' | 'revoke' | 'cancel' | 'request' | 'deliver' | 'inspect',
    decision?: ReportDecision,
  ) {
    if (effectiveDisabled) return;
    const reportId = record.state.subject.reportId;
    setLedgerBusy(true);
    setActionError('');
    try {
      if (decision) {
        await reportIO.review(reportId, record.binding, decision);
      }
      const command =
        action === 'request'
          ? { action, id: reportId, requestId: crypto.randomUUID(), ttlMs: 300000 }
          : { action, id: reportId };
      const completed = await runInPlace(command, reportId);
      await refreshLedgers();
      if ((action === 'approve' || action === 'deliver') && completed?.status === 'completed') {
        triggerTwoBeatFeedback(reportId, completed.events ?? []);
      }
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '报告操作失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  async function handleTaskResume(taskId: string, steps: number) {
    if (effectiveDisabled) return;
    setLedgerBusy(true);
    setActionError('');
    try {
      await runInPlace({ action: 'task-resume', id: taskId, steps }, undefined, taskId);
      await refreshLedgers();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '任务推进失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  async function handleTaskInspect(taskId: string) {
    if (effectiveDisabled) return;
    setSelectedTaskId(taskId);
    setLedgerBusy(true);
    setActionError('');
    try {
      await runInPlace({ action: 'task-inspect', id: taskId }, undefined, taskId);
      await refreshLedgers();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '读取任务检查点失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  async function handleTaskRequestApproval(taskId: string) {
    if (effectiveDisabled) return;
    setLedgerBusy(true);
    setActionError('');
    try {
      await runInPlace({ action: 'task-request', id: taskId, requestId: crypto.randomUUID(), ttlMs: 300000 }, undefined, taskId);
      await refreshLedgers();
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '重新请求任务审批失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  async function handleTaskReviewAndResume(taskId: string, report: ReportRecord, decision: ReportDecision) {
    if (effectiveDisabled) return;
    setLedgerBusy(true);
    setActionError('');
    try {
      await reportIO.review(report.state.subject.reportId, report.binding, decision);
      const completed = await runInPlace({ action: 'task-resume', id: taskId, steps: 1 }, report.state.subject.reportId, taskId);
      await refreshLedgers();
      if (decision === 'approved' && completed?.status === 'completed') {
        triggerTwoBeatFeedback(report.state.subject.reportId, completed.events ?? []);
      }
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : '任务审批失败。');
      await refreshLedgers();
    } finally {
      setLedgerBusy(false);
    }
  }

  function jumpToSource(file: string, line: number) {
    setXrayOpen(true);
    setXrayTab('source');
    if (Object.hasOwn(project.files, file)) {
      setSelectedFile(file);
    }
    setFocusLine(line);
    if (!desktop) setMobileTab('xray');
  }

  function openTurnTrace(turnId: string, seq?: number) {
    setActiveTurnId(turnId);
    setInPlaceTrace(null);
    setXrayOpen(true);
    setXrayTab('trace');
    if (seq !== undefined) setFocusedTraceSeq(seq);
    if (!desktop) setMobileTab('xray');
  }

  // Draggable vertical splitter for right X-Ray drawer (360px - 540px)
  function handleSplitterDown(event: ReactPointerEvent<HTMLDivElement>) {
    const splitter = event.currentTarget;
    splitter.setPointerCapture(event.pointerId);
    setDraggingSplitter(true);
    const onMove = (moveEvent: PointerEvent) => {
      const rect = shellRef.current?.getBoundingClientRect();
      if (!rect) return;
      const nextWidth = Math.round(Math.min(540, Math.max(360, rect.right - moveEvent.clientX)));
      setXrayWidth(nextWidth);
    };
    const onUp = () => {
      setDraggingSplitter(false);
      splitter.removeEventListener('pointermove', onMove);
      splitter.removeEventListener('pointerup', onUp);
    };
    splitter.addEventListener('pointermove', onMove);
    splitter.addEventListener('pointerup', onUp);
  }

  const controls: TopBarControlHelpers = {
    leftOpen,
    toggleLeft: () => setLeftOpen(prev => !prev),
    xrayOpen,
    toggleXray: () => setXrayOpen(prev => !prev),
    faultArmed,
  };

  const selectedReportRecord = reports.find(item => item.state.subject.reportId === selectedReportId) ?? reports.at(-1);
  const selectedTaskValue = selectedTaskId ? taskValues[selectedTaskId] : undefined;
  const selectedTaskMeta = tasks.find(item => item.id === selectedTaskId);

  const selectedFault = findFaultScenario(scenario);

  // Determine which reports/tasks are already rendered inside turns vs standalone ledger focus
  const renderedReportIds = new Set(visibleTurns.map(item => item.reportId).filter(Boolean));
  const renderedTaskIds = new Set(visibleTurns.map(item => item.taskId).filter(Boolean));

  const quickFiles = orderedFiles.slice(0, 6);

  return (
    <div
      className="baw-root"
      data-host={host}
      data-xray-open={xrayOpen ? 'true' : 'false'}
      data-left-open={leftOpen ? 'true' : 'false'}
    >
      {/* Top 48px Single-Track Rail */}
      {renderTopBar ? (
        renderTopBar(controls)
      ) : (
        <header className="baw-topbar">
          <div className="baw-topbar-group">
            <button
              type="button"
              className="baw-btn baw-btn-ghost baw-btn-icon baw-hide-mobile"
              onClick={controls.toggleLeft}
              aria-label={leftOpen ? '收起会话与账本栏' : '展开会话与账本栏'}
              title={leftOpen ? '收起会话与账本栏' : '展开会话与账本栏'}
            >
              <PanelLeft size={16} aria-hidden="true" />
            </button>
            <div className="baw-brand">
              <span className="baw-brand-mark" aria-hidden="true">
                <Activity size={13} />
              </span>
              <span>经营业务助理</span>
            </div>
            <span className="baw-divider-v baw-hide-mobile" aria-hidden="true" />
            <span className="baw-pill baw-pill-agent baw-mono baw-hide-mobile">
              <span className="baw-dot" aria-hidden="true" />
              {standaloneAddress} · project/ 热加载就绪
            </span>
          </div>

          <div className="baw-topbar-group">
            <span className="baw-pill baw-pill-neutral baw-mono baw-hide-mobile">
              {standaloneMcpLabel}
            </span>
            <button
              type="button"
              className={`baw-btn baw-btn-xray baw-hide-mobile${xrayOpen ? ' active' : ''}`}
              aria-expanded={xrayOpen}
              onClick={controls.toggleXray}
            >
              <Activity size={14} aria-hidden="true" />
              <span>工程透视</span>
              {faultArmed ? <span className="baw-dot baw-dot-amber" title="已注入模拟故障" /> : null}
            </button>
            <StandaloneThemeButton />
          </div>
        </header>
      )}

      {/* Mobile (< 900px) Segmented Bar + Web Readonly Banner */}
      <nav className="baw-mobile-bar" aria-label="窄屏视图切换">
        <div className="baw-seg" style={{ width: '100%' }}>
          <button type="button" className={mobileTab === 'chat' ? 'active' : ''} onClick={() => setMobileTab('chat')}>
            业务对话
          </button>
          <button type="button" className={mobileTab === 'ledger' ? 'active' : ''} onClick={() => setMobileTab('ledger')}>
            会话与账本
          </button>
          <button type="button" className={mobileTab === 'xray' ? 'active' : ''} onClick={() => setMobileTab('xray')}>
            工程透视
          </button>
        </div>
      </nav>
      {host === 'web' ? (
        <div className="baw-mobile-readonly-banner" role="note">
          窄屏只读预览 · 运行、审批与评测请使用桌面端（&ge; 900px）
        </div>
      ) : null}

      {/* Main 3-Zone Shell */}
      <div
        ref={shellRef}
        className="baw-shell"
        data-mtab={mobileTab}
        style={{ ['--baw-xray-w' as string]: `${xrayWidth}px` }}
      >
        {/* Zone 1: Left Session & Business Ledger Rail */}
        <aside className={`baw-rail-left${leftOpen ? '' : ' collapsed'}`} aria-label="会话与业务账本">
          <div className="baw-rail-inner">
            <div className="baw-rail-header">
              <span className="baw-rail-title">会话与业务账本</span>
              <button
                type="button"
                className="baw-btn baw-btn-sm"
                disabled={!capabilities.session || !conversations.enabled || effectiveDisabled || conversations.busy}
                onClick={() => void conversations.onCreate()}
              >
                <Plus size={13} aria-hidden="true" />
                新建
              </button>
            </div>

            <div className="baw-rail-scroll">
              {/* Sessions Section */}
              <div>
                <div className="baw-rail-group-head">
                  <span>连续会话</span>
                  <span className="baw-mono">
                    {capabilities.session
                      ? `${conversations.state.record?.sessions.length ?? 0} / 8`
                      : 'S3 解锁'}
                  </span>
                </div>

                {!capabilities.session ? (
                  <div className="baw-rail-note">
                    当前版本为单次问答。切至 <strong>S3</strong> 及以上阶段后解锁多轮连续会话。
                  </div>
                ) : (
                  <div className="baw-rail-list" role="list" aria-label="项目会话列表">
                    {(conversations.state.record?.sessions ?? []).map(session => {
                      const active = session.id === activeSessionId;
                      return (
                        <button
                          key={session.id}
                          type="button"
                          className={`baw-rail-item${active ? ' active' : ''}`}
                          disabled={running || conversations.busy}
                          onClick={() => {
                            void conversations.onSelect(session.id);
                            if (!desktop) setMobileTab('chat');
                          }}
                        >
                          <span className="baw-rail-item-title">{session.label}</span>
                          <span className="baw-rail-item-meta">
                            <span>修订 {session.revision}</span>
                            <span className="baw-mono">{formatByteSize(session.state)}</span>
                          </span>
                        </button>
                      );
                    })}
                    {conversations.state.error ? (
                      <div className="baw-notice amber" style={{ marginTop: 6 }}>
                        <div>{conversations.state.error}</div>
                        <button
                          type="button"
                          className="baw-btn baw-btn-sm"
                          style={{ marginTop: 6 }}
                          onClick={() => void conversations.onRetry()}
                        >
                          重试保存
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {/* Reports & Tasks Ledger Section */}
              <div>
                <div className="baw-rail-group-head">
                  <span>报告与任务账本</span>
                  <span className="baw-mono">{copy.ledgerStorageTag}</span>
                </div>

                {!capabilities.report && !capabilities.task ? (
                  <div className="baw-rail-note">
                    报告审批（S4）与持久任务检查点（S5）将在后续阶段接通。
                  </div>
                ) : (
                  <div className="baw-rail-list">
                    {reports.map(item => {
                      const rid = item.state.subject.reportId;
                      const delivered = Boolean(item.effect && item.effect.status !== 'not_started');
                      const approved = !delivered && item.grant?.decision === 'approved';
                      const closed = !delivered && Boolean(item.grant && item.grant.decision !== 'approved');
                      const isPulsing = pulsingReportId === rid;
                      return (
                        <button
                          key={rid}
                          type="button"
                          className={`baw-rail-item${selectedReportId === rid ? ' active' : ''}${isPulsing ? ' baw-ledger-pulse' : ''}`}
                          onClick={() => {
                            setSelectedReportId(rid);
                            if (!desktop) setMobileTab('chat');
                          }}
                        >
                          <span className="baw-rail-item-title">{item.state.subject.parameters.question}</span>
                          <span className="baw-rail-item-meta">
                            <span className="baw-mono">{shortRecordId('RPT', rid)} · v{item.state.subject.reportVersion}</span>
                            {delivered ? (
                              <span className="baw-pill baw-pill-agent" style={{ padding: '0 6px' }}>{copy.deliveredLedgerPill}</span>
                            ) : approved ? (
                              <span className="baw-pill baw-pill-agent" style={{ padding: '0 6px' }}>已批准</span>
                            ) : closed ? (
                              <span className="baw-pill baw-pill-danger" style={{ padding: '0 6px' }}>已关闭</span>
                            ) : (
                              <span className="baw-pill baw-pill-amber" style={{ padding: '0 6px' }}>待审批</span>
                            )}
                          </span>
                        </button>
                      );
                    })}

                    {tasks.map(taskItem => {
                      const known = taskValues[taskItem.id];
                      const retry = asRecord(known?.retry);
                      const isHandoff = retry.status === 'handoff';
                      const pos = typeof known?.position === 'string' ? known.position : null;
                      return (
                        <button
                          key={taskItem.id}
                          type="button"
                          className={`baw-rail-item${selectedTaskId === taskItem.id ? ' active' : ''}`}
                          onClick={() => {
                            setSelectedTaskId(taskItem.id);
                            if (!known && !effectiveDisabled) void handleTaskInspect(taskItem.id);
                            if (!desktop) setMobileTab('chat');
                          }}
                        >
                          <span className="baw-rail-item-title">
                            {typeof known?.question === 'string' ? known.question : `持久核查任务 ${shortRecordId('TSK', taskItem.id)}`}
                          </span>
                          <span className="baw-rail-item-meta">
                            <span className="baw-mono">{shortRecordId('TSK', taskItem.id)} · rev {taskItem.revision}</span>
                            {isHandoff ? (
                              <span className="baw-pill baw-pill-amber" style={{ padding: '0 6px' }}>人工交接</span>
                            ) : (
                              <span className="baw-pill baw-pill-neutral" style={{ padding: '0 6px' }}>
                                {pos ? pos : '检查点'}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}

                    {reports.length === 0 && tasks.length === 0 ? (
                      <div className="baw-rail-note">
                        暂无已保存的待审报告或任务检查点。在下方发起起草或核查任务后，记录会显示在这里。
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>

            {/* Footer: Explicit Cross-Session Preferences Modal Trigger */}
            <div className="baw-rail-footer">
              {capabilities.preferences ? (
                <button
                  type="button"
                  className="baw-btn baw-pref-trigger"
                  disabled={readonlyMobile}
                  onClick={() => setPrefOpen(true)}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <SlidersHorizontal size={13} aria-hidden="true" />
                    跨会话偏好记忆
                  </span>
                  <span className="baw-pill baw-pill-neutral baw-mono" style={{ padding: '0 6px' }}>
                    {prefCount !== null ? `已存 ${prefCount} 项` : '显式管理'}
                  </span>
                </button>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--baw-fg-muted)', padding: '2px 4px' }}>
                  跨会话偏好将在 S3 接通
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Zone 2: Center First-Class Open-Canvas Business Stage */}
        <main className="baw-stage-center">
          <div className="baw-subbar">
            <div className="baw-subbar-inner">
              <h1>
                {capabilities.session
                  ? (activeSession?.label ?? '经营业务对话')
                  : '单次销售数据问答'}
              </h1>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                {model.mode === 'real' ? (
                  <span className="baw-pill baw-pill-agent">
                    {model.realBadgeLabel ?? '真实调用'}
                  </span>
                ) : null}
                {faultArmed ? (
                  <span className="baw-pill baw-pill-amber">
                    故障：{selectedFault.label}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div ref={threadScrollRef} className="baw-thread-scroll" aria-live="polite">
            <div className="baw-thread-column">
              {hostNotice ? (
                <div className="baw-notice amber" role="status">{hostNotice}</div>
              ) : null}

              {actionError ? (
                <div className="baw-notice danger" role="alert">{actionError}</div>
              ) : null}

              {/* Open-Canvas Welcome & Quick Starters when conversation has no live turns yet */}
              {visibleTurns.length === 0 ? (
                <section className="baw-welcome" aria-label="工作台起点">
                  <h2 className="baw-welcome-title">
                    {host === 'standalone'
                      ? '经营业务助理 · 本地工程已就绪'
                      : `${currentStageOption?.label ?? '最终成品'} · 业务助理体验`}
                  </h2>
                  <p className="baw-welcome-sub">
                    {copy.welcomeHostSummary}。输入业务问题可直接执行当前 TypeScript 工程，核对数据来源、审批报告或推进持久任务。
                  </p>
                  {!readonlyMobile ? (
                    <div className="baw-starter-row">
                      <button
                        type="button"
                        className="baw-btn baw-btn-sm"
                        disabled={effectiveDisabled}
                        onClick={() => void handleSubmitComposer({ mode: 'ask', text: defaultInput })}
                      >
                        查询：{defaultInput.slice(0, 26)}
                      </button>
                      {capabilities.report ? (
                        <button
                          type="button"
                          className="baw-btn baw-btn-sm"
                          disabled={effectiveDisabled}
                          onClick={() => void handleSubmitComposer({ mode: 'report', text: '2026-10华东线上销售额' })}
                        >
                          起草 2026-10 华东线上待审报告
                        </button>
                      ) : null}
                      {capabilities.task ? (
                        <button
                          type="button"
                          className="baw-btn baw-btn-sm"
                          disabled={effectiveDisabled}
                          onClick={() => void handleSubmitComposer({ mode: 'task', text: '2026-10华东线上销售额' })}
                        >
                          新建分阶段核查任务
                        </button>
                      ) : null}
                      {capabilities.analysis ? (
                        <button
                          type="button"
                          className="baw-btn baw-btn-sm"
                          disabled={effectiveDisabled}
                          onClick={() => void handleSubmitComposer({ mode: 'ask', text: '分析2026-10华东线上销售额，生成JSON产物' })}
                        >
                          运行受限分析生成 JSON 产物
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              ) : null}

              {/* Narrow web read-only preview fallback when no persisted report exists */}
              {readonlyMobile && visibleTurns.length === 0 && !selectedReportRecord ? (
                <article className="baw-turn-agent" aria-label="只读能力示例">
                  <div className="baw-turn-agent-head">
                    <div className="baw-agent-identity">
                      <span className="baw-agent-dot" aria-hidden="true" />
                      <span className="baw-agent-title">当前阶段能力预览（只读）</span>
                    </div>
                  </div>
                  <div className="baw-facts-ledger">
                    <div className="baw-facts-head">
                      <span>工程版本 <span className="baw-mono">{project.version}</span></span>
                      <span className="baw-mono">{capabilities.mcp ? copy.mcpTransportLabel : '本地函数查询'}</span>
                    </div>
                    <div className="baw-facts-row">
                      <div className="baw-fact-left">
                        <span className="baw-fact-id">入口</span>
                        <span className="baw-mono">{project.entry}</span>
                      </div>
                      <span className="baw-fact-amount">{orderedFiles.length} 个源码文件</span>
                    </div>
                  </div>
                  {capabilities.report ? (
                    <section className="baw-artifact-card" aria-label="待审批报告只读示意">
                      <div className="baw-artifact-head">
                        <div className="baw-artifact-title">经营报告审批单（S4+ 已解锁）</div>
                        <span className="baw-pill baw-pill-amber">{copy.pendingReportBadge}</span>
                      </div>
                      <div className="baw-artifact-body">
                        <div className="baw-artifact-meta baw-mono">
                          <span>接收方：local-device</span>
                          <span>范围：one-report-file</span>
                          <span>存储：{copy.ledgerStorageTag}</span>
                        </div>
                        <p style={{ margin: 0, fontSize: 13.5 }}>
                          桌面端可起草报告、核对事实依据并执行人工批准与下载预览；窄屏视图仅保留只读浏览。
                        </p>
                      </div>
                      <div className="baw-artifact-foot">
                        <span className="baw-caveat">程序核对事实字段，正文仍需人工审读。</span>
                        <span className="baw-pill baw-pill-neutral">只读预览 · 请在桌面端执行审批</span>
                      </div>
                    </section>
                  ) : null}
                </article>
              ) : null}

              {/* Live Conversation Turns */}
              {visibleTurns.map(turn => {
                const facts = extractFactsFromValue(turn.result?.value);
                const errors = extractErrorsFromValue(turn.result?.value);
                const answerText = extractAnswerText(turn.result);
                const turnReport = turn.reportId
                  ? reports.find(item => item.state.subject.reportId === turn.reportId)
                  : undefined;
                const turnTask = turn.taskId ? taskValues[turn.taskId] : undefined;
                const turnTaskMeta = turn.taskId ? tasks.find(item => item.id === turn.taskId) : undefined;
                const taskApproval = asRecord(turnTask?.approval);
                const linkedTaskReport = typeof taskApproval.id === 'string'
                  ? reports.find(item => item.state.subject.reportId === taskApproval.id && item.binding === taskApproval.binding)
                  : undefined;

                const statusDotClass = turn.running
                  ? ''
                  : turn.result?.status === 'completed' && errors.length === 0
                    ? ''
                    : turn.result?.status === 'failed'
                      ? ' danger'
                      : ' amber';

                const statusHeadline = turn.running
                  ? '正在执行工程…'
                  : turn.result?.status === 'completed'
                    ? (turnReport ? '已更新经营报告审批单' : turnTask ? '已更新持久任务检查点' : errors.length > 0 ? '已完成查询（含局部错误回执）' : '查询与核验完成')
                    : turn.result?.status === 'stopped'
                      ? '已主动停止运行'
                      : turn.result?.status === 'limited'
                        ? '已达到资源上限'
                        : '运行未完成';

                return (
                  <div key={turn.id} className="baw-turn-pair">
                    <article className="baw-turn-user">
                      <p className="baw-turn-user-text">
                        {turn.prompt}
                        {turn.scopeBadge ? (
                          <span className="baw-pill baw-pill-neutral baw-mono" style={{ marginLeft: 8, padding: '0 6px' }}>
                            {turn.scopeBadge}
                          </span>
                        ) : null}
                        <span className="baw-mono" style={{ marginLeft: 10, fontSize: 12, color: 'var(--baw-fg-muted)' }}>
                          {turn.createdAt}
                        </span>
                      </p>
                    </article>

                    <article className="baw-turn-agent">
                      <div className="baw-turn-agent-head">
                        <div className="baw-agent-identity">
                          <span className={`baw-agent-dot${statusDotClass}`} aria-hidden="true" />
                          <span className="baw-agent-title">{statusHeadline}</span>
                          {turn.result ? (
                            <span className="baw-mono" style={{ fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
                              {Math.round(turn.result.elapsedMs)} ms · {turn.events.length} 条轨迹
                            </span>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          className="baw-xray-jump"
                          onClick={() => openTurnTrace(turn.id)}
                        >
                          透视轨迹
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                      </div>

                      {answerText ? <div className="baw-agent-prose">{answerText}</div> : null}

                      {/* Preserved partial stream output when stopped/failed */}
                      {turn.result && turn.result.status !== 'completed' && turn.result.outputText ? (
                        <div className="baw-notice amber">
                          <strong>已保留中断前片段（不作为正式结论）：</strong>
                          {turn.result.outputText}
                        </div>
                      ) : null}

                      {/* Open-Canvas Hairline Verified Facts Table */}
                      {facts.length > 0 ? (
                        <div className="baw-facts-ledger" aria-label="已核对数据来源">
                          <div className="baw-facts-head">
                            <span>
                              已核对事实依据
                              {facts[0]?.dataset ? <> · 数据集 <span className="baw-mono">{facts[0].dataset}</span></> : null}
                            </span>
                            <span className="baw-mono">
                              {capabilities.mcp ? copy.mcpTransportLabel : '本地函数查询'}
                            </span>
                          </div>
                          {facts.map((fact, idx) => (
                            <div key={idx} className="baw-facts-row">
                              <div className="baw-fact-left">
                                {fact.rowIds.length > 0 ? (
                                  fact.rowIds.map(rowId => <span key={rowId} className="baw-fact-id">{rowId}</span>)
                                ) : (
                                  <span className="baw-fact-id">fact-{idx + 1}</span>
                                )}
                                <span>
                                  {[fact.month, fact.region, fact.channel].filter(Boolean).join(' · ') || fact.status || '销售事实'}
                                  {fact.quantity !== undefined ? `（${fact.quantity} 件）` : ''}
                                </span>
                              </div>
                              {fact.amountCents !== undefined ? (
                                <span className="baw-fact-amount">{formatCents(fact.amountCents)}</span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {/* Non-empty errors inline alert */}
                      {errors.length > 0 ? (
                        <div className="baw-notice danger" role="alert">
                          <strong>读取与边界异常回执（errors）：</strong>
                          {errors.join('；')}
                        </div>
                      ) : null}

                      {turn.result?.error ? (
                        <div className="baw-notice danger" role="alert">{turn.result.error}</div>
                      ) : null}

                      {turn.result?.conversationError ? (
                        <div className="baw-notice amber" role="alert">{turn.result.conversationError}</div>
                      ) : null}

                      {/* Heavyweight Sheet 1: Report Approval Card */}
                      {turnReport ? (
                        <ReportApprovalCard
                          host={host}
                          record={turnReport}
                          disabled={effectiveDisabled}
                          readonlyMobile={readonlyMobile}
                          popped={poppedReportId === turnReport.state.subject.reportId}
                          onApproveAndDeliver={handleApproveAndDeliver}
                          onAction={handleReportAction}
                          onJumpSource={jumpToSource}
                        />
                      ) : null}

                      {/* Heavyweight Sheet 2: Durable Task Checkpoint / Handoff Card */}
                      {turnTask && turn.taskId ? (
                        <TaskCheckpointCard
                          host={host}
                          taskId={turn.taskId}
                          revision={turnTaskMeta?.revision ?? 1}
                          taskValue={turnTask}
                          linkedReport={linkedTaskReport}
                          disabled={effectiveDisabled}
                          readonlyMobile={readonlyMobile}
                          onResume={handleTaskResume}
                          onInspect={handleTaskInspect}
                          onRequestApproval={handleTaskRequestApproval}
                          onReviewAndResume={handleTaskReviewAndResume}
                        />
                      ) : null}

                      {/* Heavyweight Sheet 3: Restricted Analysis JSON Artifact Cards */}
                      <AnalysisArtifactCards
                        events={turn.events}
                        running={Boolean(turn.running)}
                        result={turn.result}
                      />

                      {/* Structured fallback JSON for early stages (S1 structured JSON / raw return) */}
                      {turn.result?.status === 'completed' &&
                      !answerText &&
                      facts.length === 0 &&
                      !turnReport &&
                      !turnTask &&
                      turn.result.value !== undefined ? (
                        <pre className="baw-json-pre">{JSON.stringify(turn.result.value, null, 2)}</pre>
                      ) : null}
                    </article>
                  </div>
                );
              })}

              {/* Persisted ledger report/task selected from left rail (not yet in current turn stream) */}
              {selectedReportRecord && !renderedReportIds.has(selectedReportRecord.state.subject.reportId) ? (
                <ReportApprovalCard
                  host={host}
                  record={selectedReportRecord}
                  disabled={effectiveDisabled}
                  readonlyMobile={readonlyMobile}
                  popped={poppedReportId === selectedReportRecord.state.subject.reportId}
                  onApproveAndDeliver={handleApproveAndDeliver}
                  onAction={handleReportAction}
                  onJumpSource={jumpToSource}
                />
              ) : null}

              {selectedTaskId && selectedTaskValue && !renderedTaskIds.has(selectedTaskId) ? (
                <TaskCheckpointCard
                  host={host}
                  taskId={selectedTaskId}
                  revision={selectedTaskMeta?.revision ?? 1}
                  taskValue={selectedTaskValue}
                  linkedReport={(() => {
                    const approval = asRecord(selectedTaskValue.approval);
                    return typeof approval.id === 'string'
                      ? reports.find(item => item.state.subject.reportId === approval.id && item.binding === approval.binding)
                      : undefined;
                  })()}
                  disabled={effectiveDisabled}
                  readonlyMobile={readonlyMobile}
                  onResume={handleTaskResume}
                  onInspect={handleTaskInspect}
                  onRequestApproval={handleTaskRequestApproval}
                  onReviewAndResume={handleTaskReviewAndResume}
                />
              ) : null}
            </div>
          </div>

          {/* Single-Layer Bottom Natural-Language Composer (Hidden on Narrow Web) */}
          <div className="baw-composer-dock">
            <div className="baw-composer-inner">
              <div className="baw-composer-box">
                <textarea
                  className="baw-composer-textarea"
                  aria-label="业务提问输入"
                  placeholder="输入自然语言业务问题，例如：2026-10华东线上销售额"
                  value={promptText}
                  disabled={disabled || running}
                  onChange={event => setPromptText(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void handleSubmitComposer();
                    }
                  }}
                />

                {scopeEnabled && (capabilities.report || capabilities.task) ? (
                  <div className="baw-scope-bar" aria-label="限定查询授权范围">
                    <label>
                      月份
                      <input
                        aria-label="授权月份"
                        value={scopeMonths}
                        disabled={effectiveDisabled}
                        onChange={event => setScopeMonths(event.target.value)}
                        style={{ width: 112 }}
                      />
                    </label>
                    <label>
                      地区
                      <select
                        aria-label="授权地区"
                        value={scopeRegion}
                        disabled={effectiveDisabled}
                        onChange={event => setScopeRegion(event.target.value)}
                      >
                        <option value="">全部地区</option>
                        <option value="华东">华东</option>
                        <option value="华南">华南</option>
                        <option value="华北">华北</option>
                      </select>
                    </label>
                    <label>
                      渠道
                      <select
                        aria-label="授权渠道"
                        value={scopeChannel}
                        disabled={effectiveDisabled}
                        onChange={event => setScopeChannel(event.target.value)}
                      >
                        <option value="">全部渠道</option>
                        <option value="online">线上</option>
                        <option value="offline">线下</option>
                      </select>
                    </label>
                  </div>
                ) : null}

                <div className="baw-composer-toolbar">
                  <div className="baw-composer-tools">
                    {capabilities.report ? (
                      <button
                        type="button"
                        className={`baw-btn baw-btn-sm${intent === 'report' ? ' baw-btn-xray active' : ''}`}
                        disabled={effectiveDisabled}
                        onClick={() => {
                          setIntent(prev => (prev === 'report' ? 'ask' : 'report'));
                          if (!promptText.trim()) setPromptText('2026-10华东线上销售额');
                        }}
                      >
                        起草待审周报
                      </button>
                    ) : null}
                    {capabilities.task ? (
                      <button
                        type="button"
                        className={`baw-btn baw-btn-sm${intent === 'task' ? ' baw-btn-xray active' : ''}`}
                        disabled={effectiveDisabled}
                        onClick={() => {
                          setIntent(prev => (prev === 'task' ? 'ask' : 'task'));
                          if (!promptText.trim()) setPromptText('2026-10华东线上销售额');
                        }}
                      >
                        新建分阶段核查任务
                      </button>
                    ) : null}
                    {capabilities.report || capabilities.task ? (
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: 'var(--baw-fg-muted)', cursor: 'pointer', padding: '0 4px' }}>
                        <input
                          type="checkbox"
                          checked={scopeEnabled}
                          disabled={effectiveDisabled}
                          onChange={event => setScopeEnabled(event.target.checked)}
                        />
                        限定查询授权范围
                      </label>
                    ) : null}
                  </div>

                  {running ? (
                    <button type="button" className="baw-btn baw-btn-sm" onClick={onStop}>
                      <Square size={13} aria-hidden="true" />
                      停止运行
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="baw-btn baw-btn-primary baw-btn-sm"
                      disabled={effectiveDisabled}
                      onClick={() => void handleSubmitComposer()}
                    >
                      <Send size={13} aria-hidden="true" />
                      {intent === 'report' ? '生成待审批报告' : intent === 'task' ? '启动核查任务' : '发送提问'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* Draggable Vertical Splitter */}
        <div
          className={`baw-xray-splitter${xrayOpen ? '' : ' hidden'}${draggingSplitter ? ' dragging' : ''}`}
          role="separator"
          aria-orientation="vertical"
          aria-label="调整工程透视抽屉宽度"
          title="拖拽调整宽度，双击复位 428px"
          onPointerDown={handleSplitterDown}
          onDoubleClick={() => setXrayWidth(428)}
        />

        {/* Zone 3: Right Cold-Stone Fixed-Inner-Width Engineering X-Ray Drawer */}
        <aside className={`baw-xray-drawer${xrayOpen ? '' : ' collapsed'}`} aria-label="开发者工程透视台">
          <div className="baw-xray-inner">
            <div className="baw-xray-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <span className="baw-pill baw-pill-builder">工程透视台</span>
                <span className="baw-mono" style={{ fontSize: 12, color: 'var(--baw-fg-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {project.version}
                </span>
              </div>
              <button
                type="button"
                className="baw-btn baw-btn-ghost baw-btn-icon baw-hide-mobile"
                aria-label="收起工程透视台"
                title="收起工程透视台"
                onClick={() => setXrayOpen(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <div className="baw-xray-tabs" role="tablist" aria-label="工程透视页签">
              {(
                [
                  ['trace', '执行轨迹'],
                  ['source', '阶段与源码'],
                  ['fault', '故障与环境'],
                  ['eval', '工程评测'],
                ] as const
              ).map(([tabKey, tabLabel]) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={xrayTab === tabKey}
                  className={xrayTab === tabKey ? 'active' : ''}
                  onClick={() => setXrayTab(tabKey)}
                >
                  {tabLabel}
                </button>
              ))}
            </div>

            <div className="baw-xray-body">
              {/* Tab 1: Execution Trace */}
              {xrayTab === 'trace' ? (
                <>
                  <div className="baw-xray-meta-strip">
                    <span>{host === 'standalone' ? '本地隔离执行' : 'QuickJS 沙箱'} · {model.mode === 'real' ? '真实调用' : '模拟响应'}</span>
                    <span className="baw-mono">
                      读取 {readMetrics.reads} · 复用 {readMetrics.reused} · 峰值 {readMetrics.peak}
                      {activeTurn?.result ? ` · ${Math.round(activeTurn.result.elapsedMs)} ms` : ''}
                    </span>
                  </div>

                  {condensedTrace.length === 0 ? (
                    <div className="baw-xray-section">
                      <div className="baw-xray-title">尚未记录本次运行轨迹</div>
                      <p style={{ margin: 0, fontSize: 13, color: 'var(--baw-fg-muted)' }}>
                        在中舱发送业务问题、起草报告或恢复任务后，这里按时间顺序列出模型请求、工具调用与源码锚点；点击任意步骤可直接定位对应 TypeScript 源码行。
                      </p>
                    </div>
                  ) : (
                    <div className="baw-trace-rail" role="list" aria-label="执行轨迹时间轴">
                      {condensedTrace.map(event => {
                        const focused = focusedTraceSeq === event.sequence;
                        const isLastPulse = pulsingTrace && event.sequence === condensedTrace.at(-1)?.sequence;
                        return (
                          <button
                            key={event.id}
                            type="button"
                            className={`baw-trace-row${focused ? ' focused' : ''}${isLastPulse ? ' baw-ledger-pulse' : ''}`}
                            onClick={() => {
                              setFocusedTraceSeq(event.sequence);
                              if (event.source?.file) {
                                jumpToSource(event.source.file, event.source.line);
                              }
                            }}
                          >
                            <div className="baw-trace-top">
                              <span className="baw-trace-seq">{event.sequence}. {event.label}</span>
                              <span className="baw-trace-anchor">
                                {event.source?.file ? `${event.source.file.replace(/^src\//, '')}:${event.source.line}` : event.kind}
                                {event.durationMs !== undefined ? ` · ${Math.round(event.durationMs)} ms` : ''}
                              </span>
                            </div>
                            <div className="baw-trace-detail">{summarizeTraceDetail(event)}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : null}

              {/* Tab 2: Stage & Read-Only Source */}
              {xrayTab === 'source' ? (
                <>
                  {host === 'web' && stages && stages.length > 0 ? (
                    <div className="baw-xray-section">
                      <div className="baw-xray-title">
                        <span>{copy.sourceHeaderTitle}</span>
                        {currentStageOption ? (
                          <a
                            href={currentStageOption.lessonHref}
                            style={{ fontSize: 12.5, color: 'var(--baw-primary)', textDecoration: 'none', fontWeight: 600 }}
                          >
                            {currentStageOption.lessonLabel}
                          </a>
                        ) : null}
                      </div>
                      <select
                        className="baw-select-full"
                        aria-label="选择阶段参考版本"
                        disabled={running}
                        value={selectedStageKey ?? stages[0].key}
                        onChange={event => onSelectStage?.(event.target.value)}
                      >
                        {stages.map(item => (
                          <option key={item.key} value={item.key}>
                            {item.label} · {item.version}
                          </option>
                        ))}
                      </select>
                      <div className="baw-cap-grid" aria-label="阶段能力解锁状态">
                        <span className={`baw-cap-tag ${capabilities.session ? 'on' : 'off'}`}>S3 会话偏好</span>
                        <span className={`baw-cap-tag ${capabilities.report ? 'on' : 'off'}`}>S4 报告审批</span>
                        <span className={`baw-cap-tag ${capabilities.task ? 'on' : 'off'}`}>S5 任务恢复</span>
                        <span className={`baw-cap-tag ${capabilities.mcp ? 'on' : 'off'}`}>S6 MCP 服务</span>
                        <span className={`baw-cap-tag ${capabilities.analysis ? 'on' : 'off'}`}>S7 受限分析</span>
                        <span className={`baw-cap-tag ${capabilities.evaluation ? 'on' : 'off'}`}>S9 工程评测</span>
                      </div>
                    </div>
                  ) : (
                    <div className="baw-xray-section">
                      <div className="baw-xray-title">
                        <span>{copy.sourceHeaderTitle}</span>
                        {copy.sourceHeaderBadge ? (
                          <span className="baw-pill baw-pill-agent baw-mono">{copy.sourceHeaderBadge}</span>
                        ) : null}
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
                        入口 <span className="baw-mono">project/{project.entry}</span>
                        {projectDigest ? <> · 摘要 <span className="baw-mono">{projectDigest.slice(0, 12)}</span></> : null}
                        。{copy.sourceHeaderDescription}
                      </p>
                    </div>
                  )}

                  <div className="baw-file-pills" role="tablist" aria-label="常用源码文件">
                    {quickFiles.map(path => (
                      <button
                        key={path}
                        type="button"
                        className={`baw-file-pill${resolvedFile === path ? ' active' : ''}`}
                        onClick={() => {
                          setSelectedFile(path);
                          setFocusLine(1);
                        }}
                      >
                        {path.replace(/^src\//, '')}
                      </button>
                    ))}
                  </div>

                  {orderedFiles.length > quickFiles.length ? (
                    <label style={{ display: 'block' }}>
                      <select
                        className="baw-select-full baw-mono"
                        aria-label="切换全部工程源码文件"
                        value={resolvedFile}
                        onChange={event => {
                          setSelectedFile(event.target.value);
                          setFocusLine(1);
                        }}
                      >
                        {orderedFiles.map(path => (
                          <option key={path} value={path}>{path}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}

                  <div className="baw-code-stage">
                    <div className="baw-code-head">
                      <span className="baw-mono">{resolvedFile}</span>
                      <span>只读快照{focusLine ? ` · 第 ${focusLine} 行` : ''}</span>
                    </div>
                    <div className="baw-code-viewport">
                      {renderCodeView ? (
                        renderCodeView({
                          code: project.files[resolvedFile] ?? '',
                          filePath: resolvedFile,
                          focusLine,
                          onLineClick: line => setFocusLine(line),
                        })
                      ) : (
                        <LightweightCodePane
                          code={project.files[resolvedFile] ?? ''}
                          filePath={resolvedFile}
                          focusLine={focusLine}
                          onLineClick={line => setFocusLine(line)}
                        />
                      )}
                    </div>
                  </div>
                </>
              ) : null}

              {/* Tab 3: Fault Injector & Runtime Environment */}
              {xrayTab === 'fault' ? (
                <>
                  <div className="baw-xray-section">
                    <div className="baw-xray-title">
                      <span>模型调用模式</span>
                      {model.configAction}
                    </div>
                    <div className="baw-seg" style={{ width: '100%' }}>
                      <button
                        type="button"
                        className={model.mode === 'simulated' ? 'active' : ''}
                        onClick={() => model.onChangeMode('simulated')}
                      >
                        模拟响应（免密钥）
                      </button>
                      <button
                        type="button"
                        className={model.mode === 'real' ? 'active' : ''}
                        disabled={!model.canUseReal}
                        onClick={() => model.onChangeMode('real')}
                      >
                        真实模型调用
                      </button>
                    </div>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--baw-fg)' }} role="status">
                      {model.statusLine}
                    </p>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
                      {model.detailText}
                    </p>
                  </div>

                  <div className="baw-xray-section">
                    <div className="baw-xray-title">
                      <span>模拟故障场景注入</span>
                      {faultArmed ? (
                        <span className="baw-pill baw-pill-amber">已激活故障</span>
                      ) : (
                        <span className="baw-pill baw-pill-neutral">正常基线</span>
                      )}
                    </div>
                    <label style={{ display: 'block' }}>
                      <select
                        className="baw-select-full"
                        aria-label="选择模拟故障场景"
                        disabled={model.mode === 'real' || running}
                        value={scenario}
                        onChange={event => onScenarioChange(event.target.value as ProjectScenario)}
                      >
                        {FAULT_SCENARIO_GROUPS.map(group => (
                          <optgroup key={group.group} label={group.group}>
                            {group.items.map(item => (
                              <option key={item.value} value={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </label>
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
                      {selectedFault.desc}
                    </p>
                    {faultArmed ? (
                      <div>
                        <button
                          type="button"
                          className="baw-btn baw-btn-sm"
                          disabled={running}
                          onClick={() => onScenarioChange('normal')}
                        >
                          恢复正常基线
                        </button>
                      </div>
                    ) : null}
                  </div>
                </>
              ) : null}

              {/* Tab 4: Engineering Evaluation */}
              {xrayTab === 'eval' ? (
                !capabilities.evaluation ? (
                  <div className="baw-xray-section">
                    <div className="baw-xray-title">工程评测将在 S9 解锁</div>
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--baw-fg-muted)' }}>
                      切换至 <strong>S9</strong>、<strong>S10</strong> 或 <strong>最终成品</strong> 后，可使用独立内存夹具运行双版本同样本对比评测。
                    </p>
                  </div>
                ) : (
                  <div className="baw-eval-wrap">{evaluationSlot}</div>
                )
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      {/* Explicit Cross-Session Preferences Modal */}
      <PreferencesModal
        open={prefOpen}
        question={promptText.trim() || defaultInput}
        disabled={effectiveDisabled}
        onClose={() => setPrefOpen(false)}
        onExecute={command => onExecute(command)}
        onEntriesUpdated={count => setPrefCount(count)}
      />
    </div>
  );
}
