'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { AlignLeftIcon, ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, BotIcon, CircleHelpIcon, DownloadIcon, EyeIcon, FilePlusIcon, KeyboardIcon, PlayIcon, RotateCcwIcon, SendIcon, SquareIcon, XIcon } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { BrandHome } from '@/components/brand-mark';
import { useI18n } from '@/components/i18n-provider';
import { applyLessonTranslation } from '@/i18n/lessons';
import type { CodeStringMaps } from '@/i18n/code-strings';
import type { CourseRuntimeLocale } from '@/i18n/runtime/types';
import type { LessonNavItem, LessonTranslation, ProvidedOverlay } from '@/i18n/types';
import { cn } from '@/lib/utils';
import { setRunnerMessages, startRun, warmUpRunner } from '@/lib/lessons/client';
import { catalogHref, courseData, getLesson, lessonHref } from '@/lib/lessons/catalog';
import type { ChapterProblem } from '@/lib/lessons/course-data';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { formatCode, FormatError } from '@/lib/lessons/format';
import { getRealModelConfig } from '@/lib/lessons/model-settings';
import { LESSON_MODEL, swapModel } from '@/lib/lessons/model-name';
import { parsePractice, progressOf, type PendingLine } from '@/lib/lessons/practice';
import { providedPreviews } from '@/lib/lessons/provided';
import { courseAddedPaths, courseDisplayPath, courseHiddenFiles, courseProjectCwd, hasProjectFiles } from '@/lib/lessons/project-files';
import { realRunMs } from '@/lib/lessons/real-model';
import { harnessSnapshots, harnessTabBadge } from '@/lib/lessons/harness-view';
import { sessionSnapshots } from '@/lib/lessons/session-view';
import { afterRunFiles, resolveProjectPath, startFiles } from '@/lib/lessons/coding/project-view';
import { loadLesson, passedKey, practiceVersion, saveLesson, subscribeProgress, type SavedLesson } from '@/lib/lessons/progress';
import type { CheckResult, FileChanges, LogLine } from '@/lib/lessons/runner';
import type { CourseId, Lesson, TraceStep } from '@/lib/lessons/types';
import { CodeEditor } from './code-editor';
import { AppLanguageSwitcher } from './language-switcher';
import { RealModelButton, useRealModelConfig } from './real-model-dialog';
import { ProvidedBar } from './provided-bar';
import { ProjectLinkContext, ProjectPanel, useProjectLink, type ProjectSide } from './project-panel';
import { HarnessPanel } from './harness-panel';
import { SessionPanel } from './session-panel';
import { ResultPanel, type ResultTab, type RunView } from './result-panel';

const RUN_MS = 3000, SUBMIT_MS = 10_000;
const writeState = (lesson: Lesson, prev: SavedLesson): SavedLesson => {
  const { text, pending } = parsePractice(lesson.practice);
  return { ...prev, phase: 'write', code: text, pending, formatted: false, version: practiceVersion(lesson.practice), model: undefined };
};
const withModel = (saved: SavedLesson, model: string): SavedLesson => {
  const from = saved.model ?? LESSON_MODEL;
  if (from === model) return saved;
  return {
    ...saved,
    code: swapModel(saved.code, from, model),
    pending: saved.pending && saved.pending.map((p) => p && { ...p, text: swapModel(p.text, from, model) }),
    model: model === LESSON_MODEL ? undefined : model,
  };
};
const modelOf = (config: { model?: string } | null) => config?.model?.trim() || LESSON_MODEL;
const freshState = (lesson: Lesson): SavedLesson => writeState(lesson, { phase: 'write', code: '', pending: null, ran: false, submitted: false, passed: false, hints: 0 });
const restore = (lesson: Lesson): SavedLesson => {
  const saved = loadLesson(lesson.course, lesson.id);
  if (!saved) return freshState(lesson);
  const current = saved.phase === 'write' && saved.pending && saved.version === practiceVersion(lesson.practice);
  return current ? saved : writeState(lesson, saved);
};

const subscribeNoop = () => () => {};

/** 进度和编辑器状态存在 localStorage 里；服务端与水合首帧先输出完整课文和同位置占位栏，避免白屏并让爬虫直接索引课文。 */
export function LessonWorkspace({
  courseId,
  lessonId,
  translation,
  navItems,
  providedOverlay,
  codeComments,
  codeStrings,
  runtime,
  chapterProblem,
}: {
  courseId: CourseId;
  lessonId: string;
  translation?: LessonTranslation | null;
  navItems?: Record<string, LessonNavItem>;
  providedOverlay?: ProvidedOverlay | null;
  codeComments?: Record<string, string> | null;
  codeStrings?: CodeStringMaps | null;
  runtime?: CourseRuntimeLocale | null;
  /** 本课是一章的第一课时，这一章要解决的问题；其余课时为 null。 */
  chapterProblem?: ChapterProblem | null;
}) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const baseLesson = getLesson(courseId, lessonId);
  const lesson = useMemo(
    () => (baseLesson ? applyLessonTranslation(baseLesson, translation ?? undefined, codeComments, codeStrings) : undefined),
    [baseLesson, translation, codeComments, codeStrings],
  );
  if (!lesson) return null;
  if (!isClient) return <LessonWorkspaceShell lesson={lesson} chapterProblem={chapterProblem} />;
  return <Workspace lesson={lesson} navItems={navItems} providedOverlay={providedOverlay} codeComments={codeComments} codeStrings={codeStrings} runtime={runtime} chapterProblem={chapterProblem} />;
}

/** 服务端预渲染壳：把正文放在与水合后一致的左栏（移动端在上），右侧编辑器与沙箱等客户端挂载。 */
function LessonWorkspaceShell({
  lesson,
  chapterProblem,
}: {
  lesson: Lesson;
  chapterProblem?: ChapterProblem | null;
}) {
  const { locale, messages } = useI18n();
  const wm = messages.workspace;
  const lessonOrder = courseData[lesson.course].order;
  const index = lessonOrder.indexOf(lesson.id);
  const prevId = lessonOrder[index - 1];
  const nextId = lessonOrder[index + 1];
  const href = (id: string) => lessonHref(lesson.course, id, locale);

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <header className="flex h-13 flex-none items-center gap-1 border-b px-2 sm:gap-2.5 sm:px-4">
        <BrandHome locale={locale} compactLabel />
        <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">
          {lesson.chapter} / <span className="font-medium text-foreground">{lesson.num} {lesson.title}</span>
        </span>
        <span className="flex-1 md:hidden" />
        <nav aria-label={wm.catalog} className="flex items-center gap-1 text-xs text-muted-foreground">
          {prevId && <Link href={href(prevId)} className="sr-only">{wm.prevLesson}</Link>}
          {nextId && <Link href={href(nextId)} className="sr-only">{wm.nextLesson}</Link>}
          <Link href={catalogHref(lesson.course, locale)} className="sr-only">{wm.catalog}</Link>
        </nav>
      </header>
      <main className="min-h-0 flex-1 overflow-auto lg:flex lg:overflow-hidden">
        <div className="border-b lg:h-full lg:w-[40%] lg:min-w-[280px] lg:max-w-[60%] lg:flex-none lg:overflow-auto lg:border-e lg:border-b-0">
          <LessonText lesson={lesson} chapterProblem={chapterProblem} />
        </div>
        <div className="flex min-h-[70dvh] flex-1 items-center justify-center text-sm text-muted-foreground lg:min-h-0">
          {messages.common.loadingLesson}
        </div>
      </main>
    </div>
  );
}

function Workspace({
  lesson,
  navItems,
  providedOverlay,
  codeComments,
  codeStrings,
  runtime,
  chapterProblem,
}: {
  lesson: Lesson;
  navItems?: Record<string, LessonNavItem>;
  providedOverlay?: ProvidedOverlay | null;
  codeComments?: Record<string, string> | null;
  codeStrings?: CodeStringMaps | null;
  runtime?: CourseRuntimeLocale | null;
  chapterProblem?: ChapterProblem | null;
}) {
  const { messages, t } = useI18n();
  const wm = messages.workspace;
  const [saved, setSaved] = useState<SavedLesson>(() => withModel(restore(lesson), modelOf(getRealModelConfig())));
  const lessonOrder = courseData[lesson.course].order;
  const passedIds = useSyncExternalStore(subscribeProgress, () => passedKey(lesson.course, lessonOrder), () => '');
  const passed = useMemo(() => new Set(passedIds.split(' ')), [passedIds]);
  const [running, setRunning] = useState<'run' | 'submit' | null>(null);
  const [run, setRun] = useState<RunView | null>(null);
  const [live, setLive] = useState<LogLine[] | null>(null);
  const [liveTrace, setLiveTrace] = useState<TraceStep[] | null>(null);
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [tab, setTab] = useState<ResultTab>('output');
  const [pinnedName, setPinnedName] = useState<string | null>(null);
  const [traceFrom, setTraceFrom] = useState<'run' | 'check'>('run');
  const [fileChanges, setFileChanges] = useState<FileChanges | null>(null);
  const [projectSide, setProjectSide] = useState<ProjectSide>('after');
  const [projectFile, setProjectFile] = useState<string | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [showGhost, setShowGhost] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);
  const [flash, setFlash] = useState(() => !saved.formatted && progressOf(saved.code, saved.pending ?? []).done === 0);
  const [guess, setGuess] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const [legend, setLegend] = useState<LegendState>(() => (layoutStorage.getItem(LEGEND_KEY) ? 'closed' : 'auto'));
  const stopRef = useRef<(() => void) | null>(null);
  const realConfig = useRealModelConfig();
  const realOn = !!realConfig;
  const codeModel = modelOf(realConfig);
  const starterCode = useMemo(() => swapModel(lesson.starter, LESSON_MODEL, codeModel), [lesson.starter, codeModel]);
  const previews = useMemo(
    () =>
      providedPreviews(lesson, { navItems, overlay: providedOverlay, messages: messages.provided, codeComments, codeStrings }).map((p) =>
        p.code ? { ...p, code: swapModel(p.code, LESSON_MODEL, codeModel) } : p,
      ),
    [lesson, navItems, providedOverlay, messages.provided, codeComments, codeStrings, codeModel],
  );
  const pinned = previews.find((p) => p.name === pinnedName) ?? null;
  const hasProject = hasProjectFiles(lesson.course);
  const projectStart = useMemo(
    () => (hasProject ? startFiles(lesson, lesson.course === 'agent-harness' ? runtime?.harness?.project : runtime?.coding?.project) : []),
    [hasProject, lesson, runtime],
  );
  const projectAfter = useMemo(() => (fileChanges ? afterRunFiles(projectStart, fileChanges) : null), [projectStart, fileChanges]);
  const sessionInitial = useMemo(() => (lesson.sessionFile ? projectStart.find((f) => f.path === lesson.sessionFile)?.content : undefined), [lesson.sessionFile, projectStart]);
  const sessionTrace = running === 'run' ? liveTrace : run && run.status !== 'failure' ? run.trace : null;
  const sessionSnaps = useMemo(
    () => (lesson.sessionFile ? sessionSnapshots(sessionTrace ?? [], lesson.sessionFile, sessionInitial) : []),
    [lesson.sessionFile, sessionTrace, sessionInitial],
  );
  const sessionLines = sessionSnaps.length ? sessionSnaps[sessionSnaps.length - 1].content.split('\n').filter((l) => l.trim()).length : 0;
  const harnessSnaps = useMemo(
    () => (lesson.harnessTab ? harnessSnapshots(sessionTrace ?? []) : []),
    [lesson.harnessTab, sessionTrace],
  );
  const harnessBadge = useMemo(
    () => (lesson.harnessTab ? harnessTabBadge(harnessSnaps) : null),
    [lesson.harnessTab, harnessSnaps],
  );
  const [runCount, setRunCount] = useState(0);
  const [ask, setAsk] = useState<{ question: string; answer: (ok: boolean) => void } | null>(null);
  const projectLink = useMemo(() => {
    if (!hasProject) return null;
    const exists = (path: string, files: { path: string }[] | null) => !!files?.some((f) => f.path === path);
    return {
      resolve: (target: string) => { const path = resolveProjectPath(target, courseProjectCwd(lesson.course)); return exists(path, projectStart) || exists(path, projectAfter) ? path : null; },
      open: (path: string) => {
        setProjectFile(path);
        setTab('project');
        if (!exists(path, projectStart)) setProjectSide('after');
      },
    };
  }, [hasProject, lesson.course, projectStart, projectAfter]);
  if ((saved.model ?? LESSON_MODEL) !== codeModel) setSaved(withModel(saved, codeModel));

  useEffect(() => { setRunnerMessages(messages.runner); }, [messages.runner]);
  useEffect(() => { warmUpRunner(); }, []);
  useEffect(() => { saveLesson(lesson.course, lesson.id, saved); }, [lesson.course, lesson.id, saved]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(false), 1500);
    return () => clearTimeout(timer);
  }, [flash]);

  const progress = saved.phase === 'write' && saved.pending && !saved.formatted ? progressOf(saved.code, saved.pending) : null;
  const legendShown = !!progress && (legend === 'open' || (legend === 'auto' && progress.done === 0));
  useEffect(() => {
    if (legend === 'auto' && progress && progress.done > 0) layoutStorage.setItem(LEGEND_KEY, '1');
  }, [legend, progress]);
  const closeLegend = () => { setLegend('closed'); layoutStorage.setItem(LEGEND_KEY, '1'); };
  const canFormat = !peek && !running && (saved.formatted || (progress != null && progress.done === progress.total));
  const index = lessonOrder.indexOf(lesson.id);
  const prevId = lessonOrder[index - 1], nextId = lessonOrder[index + 1];

  const execute = useCallback(async (mode: 'run' | 'submit', starter = false, starterReal = false) => {
    if (running) return;
    const fromStarter = mode === 'run' && (starter || peek);
    const real = mode === 'run' && realOn && (!fromStarter || starterReal);
    setRunning(mode);
    setErrorLine(null);
    setTab((cur) => (mode === 'run' ? (cur === 'session' && lesson.sessionFile ? 'session' : cur === 'harness' && lesson.harnessTab ? 'harness' : 'output') : 'checks'));
    if (mode === 'run') setRunCount((n) => n + 1);
    setTraceFrom(mode === 'run' ? 'run' : 'check');
    const buffer: { lines: LogLine[]; frame: number; trace: TraceStep[] | null; traceFrame: number; files: FileChanges | null; filesFrame: number } = { lines: [], frame: 0, trace: null, traceFrame: 0, files: null, filesFrame: 0 };
    if (mode === 'run') { setRun(null); setLive(null); setLiveTrace(null); setFileChanges(null); setProjectSide('after'); }
    const onLog = mode === 'run' ? (line: LogLine) => {
      buffer.lines.push(line);
      buffer.frame ||= requestAnimationFrame(() => { buffer.frame = 0; setLive(buffer.lines.slice()); });
    } : undefined;
    const onTrace = mode === 'run' ? (trace: TraceStep[]) => {
      buffer.trace = trace;
      buffer.traceFrame ||= requestAnimationFrame(() => { buffer.traceFrame = 0; setLiveTrace(buffer.trace); });
    } : undefined;
    // 运行中项目文件的改动也边跑边显示；中途停止或出错时，留下最后一份
    const onFiles = mode === 'run' ? (files: FileChanges) => {
      buffer.files = files;
      buffer.filesFrame ||= requestAnimationFrame(() => { buffer.filesFrame = 0; setFileChanges(buffer.files); });
    } : undefined;
    const askUser = mode === 'run' && !fromStarter && !!lesson.askUser;
    const onConfirm = askUser ? (question: string) => new Promise<boolean>((resolve) => {
      setAsk({ question, answer: (ok) => { setAsk(null); resolve(ok); } });
    }) : undefined;
    const { result, stop } = startRun({
      mode,
      source: fromStarter ? starterCode : saved.code,
      exports: lesson.exports,
      provides: lesson.provides,
      course: lesson.course,
      timeMs: mode === 'run' ? (real ? realRunMs(lesson.realCap) : RUN_MS) : SUBMIT_MS,
      real: real && realConfig ? { config: realConfig, cap: lesson.realCap } : undefined,
      hidden: courseHiddenFiles(lesson),
      checks: mode === 'submit' ? lesson.checks.map((c) => ({ label: c.label, src: c.src ?? c.test.toString() })) : undefined,
      askUser,
      runtime,
    }, { onLog, onTrace, onFiles, onConfirm });
    stopRef.current = stop;
    const reply = await result;
    stopRef.current = null;
    setAsk(null);
    cancelAnimationFrame(buffer.frame);
    cancelAnimationFrame(buffer.traceFrame);
    cancelAnimationFrame(buffer.filesFrame);
    setLive(null);
    setLiveTrace(null);
    setRunning(null);

    if (mode === 'run') {
      let view: RunView;
      if (reply.kind === 'stopped') view = { status: 'failure', message: wm.stoppedRun };
      else if (reply.kind === 'failure') view = { status: 'failure', message: reply.message };
      else if (reply.kind === 'compile-error') view = { status: 'error', error: { message: reply.message, line: reply.line }, logs: [], trace: [], calls: 0, ms: 0 };
      else if (reply.outcome.mode !== 'run') return;
      else view = reply.outcome.timeout
        ? { status: 'timeout', logs: reply.outcome.logs, trace: reply.outcome.trace, calls: reply.outcome.calls, ms: reply.outcome.ms }
        : { status: reply.outcome.error ? 'error' : 'ok', error: reply.outcome.error, logs: reply.outcome.logs, trace: reply.outcome.trace, calls: reply.outcome.calls, ms: reply.outcome.ms };
      setRun(view.status === 'failure' ? view : { ...view, fromStarter, real });
      setFileChanges(reply.kind === 'outcome' && reply.outcome.mode === 'run' ? reply.outcome.files ?? null : buffer.files);
      if (!fromStarter && view.status === 'error' && view.error?.line) setErrorLine(view.error.line);
      if (fromStarter) setSaved((s) => ({ ...s, ran: true }));
      return;
    }

    let results: CheckResult[];
    if (reply.kind === 'outcome' && reply.outcome.mode === 'submit') results = reply.outcome.results;
    else {
      const message = reply.kind === 'compile-error' ? reply.message : reply.kind === 'failure' ? reply.message : wm.stoppedCheck;
      results = lesson.checks.map((c, i) => ({ label: c.label, ok: false, skipped: i > 0, error: i === 0 ? { message, line: reply.kind === 'compile-error' ? reply.line : undefined, runtime: true } : null, trace: [], calls: 0 }));
    }
    setChecks(results);
    const failed = results.find((r) => !r.ok && !r.skipped);
    if (failed?.error?.line) setErrorLine(failed.error.line);
    const allPassed = !failed;
    setSaved((s) => ({ ...s, submitted: true, passed: s.passed || allPassed }));
    if (allPassed) {
      requestAnimationFrame(() => document.getElementById('done-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
    }
  }, [running, saved, lesson, peek, realOn, realConfig, starterCode, runtime, wm.stoppedRun, wm.stoppedCheck]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key !== 'Enter' || (e.target as HTMLElement | null)?.tagName === 'TEXTAREA') return;
      e.preventDefault();
      void execute(e.shiftKey ? 'submit' : 'run');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [execute]);

  const reset = () => {
    setConfirmReset(false);
    setSaved((s) => withModel(writeState(lesson, s), codeModel));
    setFlash(true);
    setErrorLine(null);
  };

  const format = async () => {
    const source = saved.code;
    try {
      const code = await formatCode(source);
      setSaved((s) => (s.code === source ? { ...s, code, pending: [], formatted: true } : s));
      setErrorLine(null);
    } catch (e) {
      setRun({ status: 'failure', title: wm.formatErrorTitle, message: t(wm.formatErrorMessage, { detail: (e as Error).message }) });
      setTab('output');
      if (e instanceof FormatError && e.line) setErrorLine(e.line);
    }
  };

  const onChange = (code: string, pending: (PendingLine | null)[] | null) => {
    setSaved((s) => ({ ...s, code, pending }));
    if (errorLine) setErrorLine(null);
  };

  const status = running ? (running === 'run' ? (realOn ? wm.statusRunningReal : wm.statusRunning) : wm.statusChecking)
    : lesson.modelTip?.prefer === 'mock' && realOn ? wm.statusPreferMock
    : lesson.modelTip?.prefer === 'real' && !realOn ? wm.statusPreferReal
    : realOn ? wm.statusRealOn
    : progress && progress.done < progress.total ? wm.statusTryRun : '';

  return (
    <TooltipProvider delay={300}>
      <ProjectLinkContext value={projectLink}>
      <div className="flex h-dvh flex-col bg-background text-foreground">
        <Header lesson={lesson} navItems={navItems} passed={passed} prevId={prevId} nextId={nextId} />
        <SplitLayout
          lessonPane={<LessonText lesson={lesson} chapterProblem={chapterProblem} saved={saved} guess={guess} onGuess={setGuess} onHint={() => setSaved((s) => ({ ...s, hints: Math.min(lesson.hints.length, s.hints + 1) }))} nextId={nextId} />}
        >
          <EditorSplit
            output={<ResultPanel tab={tab} onTab={setTab} running={running} run={run} live={live} liveTrace={liveTrace} checks={checks} traceFrom={traceFrom} onTraceFrom={setTraceFrom} course={lesson.course} pinned={pinned} onUnpin={() => { setPinnedName(null); setTab((cur) => (cur === 'provided' ? 'output' : cur)); }}
              project={hasProject && <ProjectPanel course={lesson.course} start={projectStart} after={projectAfter} live={running === 'run'} side={projectSide} onSide={setProjectSide} selected={projectFile} onSelect={setProjectFile} />}
              projectChanges={projectAfter?.filter((f) => f.status).length}
              onStarterReal={realOn ? () => void execute('run', true, true) : undefined}
              harness={lesson.harnessTab && <HarnessPanel key={runCount} snapshots={harnessSnaps} running={running === 'run'} hasRun={run !== null} />}
              harnessBadge={harnessBadge}
              session={lesson.sessionFile && <SessionPanel key={runCount} file={lesson.sessionFile} snapshots={sessionSnaps} running={running === 'run'} />}
              sessionLines={sessionLines} />}
          >
            <div className="flex min-h-0 flex-1 flex-col">
              <FileBar lesson={lesson} progress={progress} formatted={!!saved.formatted} peek={peek} showGhost={showGhost} onToggleGhost={() => setShowGhost((v) => !v)} legendShown={legendShown} onToggleLegend={() => (legendShown ? closeLegend() : setLegend('open'))} />
              <ProvidedBar course={lesson.course} previews={previews} onPin={(p) => { setPinnedName(p.name); setTab('provided'); }} />
              {legendShown && progress && <PracticeLegend progress={progress} onClose={closeLegend} />}
              <CodeEditor
                value={peek ? starterCode : saved.code}
                pending={peek ? null : saved.pending}
                showGhost={showGhost}
                errorLine={errorLine}
                flash={flash}
                readOnly={peek}
                onChange={onChange}
                onShortcut={execute}
              />
            </div>
            <EditorToolbar
              running={running}
              status={status}
              canFormat={canFormat}
              confirmReset={confirmReset}
              onConfirmReset={setConfirmReset}
              onStop={() => stopRef.current?.()}
              onRun={() => void execute('run')}
              onSubmit={() => void execute('submit')}
              onRunStarter={() => void execute('run', true)}
              onPeek={setPeek}
              onFormat={() => void format()}
              onReset={reset}
            />
            <AskDialog ask={ask} />
          </EditorSplit>
        </SplitLayout>
      </div>
      </ProjectLinkContext>
    </TooltipProvider>
  );
}

const DESKTOP = '(min-width: 64rem)';
const subscribeDesktop = (onChange: () => void) => {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};
const layoutStorage = {
  getItem: (key: string) => { try { return localStorage.getItem(key); } catch { return null; } },
  setItem: (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* 忽略 */ } },
};

const useDesktop = () => useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => true);
const handleClass = 'data-[separator=active]:bg-primary data-[separator=hover]:bg-primary/50';

function SplitLayout({ lessonPane, children }: { lessonPane: ReactNode; children: ReactNode }) {
  const { messages } = useI18n();
  const desktop = useDesktop();
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: 'agent-lab:lesson-split', storage: layoutStorage });
  if (!desktop) {
    return (
      <main className="min-h-0 flex-1 overflow-auto">
        <div className="border-b">{lessonPane}</div>
        {children}
      </main>
    );
  }
  return (
    <main className="min-h-0 flex-1">
      <ResizablePanelGroup defaultLayout={defaultLayout} onLayoutChanged={onLayoutChanged}>
        <ResizablePanel id="lesson" defaultSize="40" minSize={280} maxSize="60">
          <div className="h-full overflow-auto">{lessonPane}</div>
        </ResizablePanel>
        <ResizableHandle withHandle aria-label={messages.workspace.resizeLessonEditorAria} className={cn('after:w-2', handleClass)} />
        <ResizablePanel id="editor" minSize={480}>{children}</ResizablePanel>
      </ResizablePanelGroup>
    </main>
  );
}

function EditorSplit({ children, output }: { children: ReactNode; output: ReactNode }) {
  const { messages } = useI18n();
  const desktop = useDesktop();
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: 'agent-lab:editor-split', storage: layoutStorage });
  if (!desktop) {
    return (
      <div className="grid h-full min-h-[70dvh] grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_minmax(180px,36%)]">
        <div className="flex min-h-0 flex-col">{children}</div>
        <div className="flex min-h-0 flex-col border-t">{output}</div>
      </div>
    );
  }
  return (
    <ResizablePanelGroup orientation="vertical" defaultLayout={defaultLayout} onLayoutChanged={onLayoutChanged}>
      <ResizablePanel id="code" minSize={240}>
        <div className="flex h-full min-h-0 flex-col">{children}</div>
      </ResizablePanel>
      <ResizableHandle withHandle aria-label={messages.workspace.resizeEditorOutputAria} className={cn('aria-[orientation=horizontal]:after:h-2', handleClass)} />
      <ResizablePanel id="output" defaultSize="36" minSize={140}>
        <div className="flex h-full min-h-0 flex-col">{output}</div>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

function Header({
  lesson,
  navItems,
  passed,
  prevId,
  nextId,
}: {
  lesson: Lesson;
  navItems?: Record<string, LessonNavItem>;
  passed: Set<string>;
  prevId?: string;
  nextId?: string;
}) {
  const { locale, messages } = useI18n();
  const wm = messages.workspace;
  const { order, lessons } = courseData[lesson.course];
  const href = (id: string) => lessonHref(lesson.course, id, locale);
  const labelOf = (id: string) => navItems?.[id] ?? lessons[id];
  return (
    <header className="flex h-13 flex-none items-center gap-1 border-b px-2 sm:gap-2.5 sm:px-4">
      <BrandHome locale={locale} compactLabel />
      <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">{lesson.chapter} / <span className="font-medium text-foreground">{lesson.num} {lesson.title}</span></span>
      <span className="flex-1 md:hidden" />
      <span className="hidden items-center gap-0.5 min-[1420px]:flex" aria-label={wm.lessonProgressAria}>
        {order.map((id, i) => {
          const item = labelOf(id);
          return (
            <Tooltip key={id}>
              <TooltipTrigger
                render={<Link href={href(id)} aria-label={`${item.num} ${item.title}`} aria-current={id === lesson.id ? 'page' : undefined} />}
                className={cn('size-1.5 rounded-full bg-border', passed.has(id) && 'bg-role-agent', id === lesson.id && 'mx-1 size-2 bg-primary outline-1 outline-offset-2 outline-primary', i > 0 && lessons[id].chapter !== lessons[order[i - 1]].chapter && 'ms-1')}
              />
              <TooltipContent side="bottom">{item.num} {item.title}</TooltipContent>
            </Tooltip>
          );
        })}
      </span>
      <RealModelButton />
      <AppLanguageSwitcher compact />
      <Button variant="ghost" size="sm" title={wm.prevLesson} disabled={!prevId} render={prevId ? <Link href={href(prevId)} /> : undefined} nativeButton={!prevId}><ArrowLeftIcon /><span className="max-lg:sr-only">{wm.prevLesson}</span></Button>
      <Button variant={passed.has(lesson.id) ? 'default' : 'outline'} size="sm" title={wm.nextLesson} disabled={!nextId} render={nextId ? <Link href={href(nextId)} /> : undefined} nativeButton={!nextId}><span className="max-lg:sr-only">{wm.nextLesson}</span><ArrowRightIcon /></Button>
      <Button variant="ghost" size="sm" title={wm.catalog} render={<Link href={catalogHref(lesson.course, locale)} />} nativeButton={false}><BookOpenIcon /><span className="max-lg:sr-only">{wm.catalog}</span></Button>
    </header>
  );
}

function LessonText({
  lesson,
  chapterProblem,
  saved,
  guess = null,
  onGuess,
  onHint,
  nextId,
}: {
  lesson: Lesson;
  chapterProblem?: ChapterProblem | null;
  saved?: SavedLesson;
  guess?: number | null;
  onGuess?: (i: number) => void;
  onHint?: () => void;
  nextId?: string;
}) {
  const { locale, messages, t } = useI18n();
  const wm = messages.workspace;
  const p = lesson.predict;
  const graduation = lesson.course === 'build-agent' && lesson.id === 'graduation';
  const added = courseAddedPaths(lesson);
  const projectLink = useProjectLink();
  const interactive = !!saved;
  return (
    <article className="px-7 pt-6 pb-10 text-sm leading-relaxed">
      <div className="text-xs text-muted-foreground">
        {lesson.chapter} · {lesson.num}
        {interactive && chapterProblem && !chapterProblem.first && (
          <Popover>
            <PopoverTrigger
              openOnHover
              delay={150}
              aria-label={wm.chapterProblemAria}
              className="ms-1 inline-flex size-5 cursor-pointer items-center justify-center rounded-sm align-middle hover:bg-muted hover:text-foreground"
            >
              <CircleHelpIcon className="size-3.5" />
            </PopoverTrigger>
            <PopoverContent align="start" className="max-w-[calc(100vw-2rem)] text-[13px] leading-relaxed">
              <p><span className="font-medium">{wm.chapterProblemLabel}</span>{chapterProblem.text}</p>
            </PopoverContent>
          </Popover>
        )}
      </div>
      <h1 className="mt-1 mb-3.5 text-2xl leading-snug font-medium tracking-tight">
        <span className="sr-only">{lesson.num} </span>
        {lesson.title}
      </h1>
      {chapterProblem?.first && (
        <p className="mb-3 text-[13px] text-muted-foreground">
          <span className="font-medium text-foreground">{wm.chapterProblemLabel}</span>{chapterProblem.text}
        </p>
      )}
      <div className="mb-4 rounded-e-md border-s-[3px] border-primary bg-primary-soft px-3 py-2 text-primary-soft-foreground">{lesson.goal}</div>
      {lesson.modelTip && (
        <p className="mb-3 flex items-start gap-1.5 text-[13px] text-muted-foreground">
          <BotIcon className="mt-0.5 size-3.5 flex-none" />
          <span>{t(lesson.modelTip.prefer === 'mock' ? wm.modelTipMock : wm.modelTipReal, { why: lesson.modelTip.why })}</span>
        </p>
      )}
      {added.length > 0 && (
        <p className="mb-3 flex items-start gap-1.5 text-[13px] text-muted-foreground">
          <FilePlusIcon className="mt-0.5 size-3.5 flex-none" />
          <span>{wm.addedFilesPrefix}{added.map((f, i) => (
            <span key={f}>
              {i > 0 && wm.addedFilesSeparator}
              {projectLink
                ? <button type="button" title={wm.openFileInProject} onClick={() => projectLink.open(f)} className="rounded bg-muted px-1.5 py-px font-mono text-[0.9em] text-primary hover:underline">{courseDisplayPath(f, lesson.course)}</button>
                : <code className="rounded bg-muted px-1.5 py-px font-mono text-[0.9em] text-foreground">{courseDisplayPath(f, lesson.course)}</code>}
            </span>
          ))}{wm.addedFilesSuffix}</span>
        </p>
      )}
      {lesson.body.map((html, i) => {
        const Block = /<(ul|ol)[\s>]/.test(html) ? 'div' : 'p';
        return <Block key={i} className="mb-3 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:mt-1.5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:ps-5 [&_ul]:mt-1.5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:ps-5" dangerouslySetInnerHTML={{ __html: html }} />;
      })}
      {p && (
        <div className="my-4 rounded-lg border border-dashed px-3.5 py-3">
          <div className="mb-2 font-medium">{p.q}</div>
          <div className="flex flex-wrap gap-1.5">
            {p.options.map((option, i) =>
              onGuess ? (
                <button key={option} type="button" onClick={() => onGuess(i)} className={cn('rounded-sm border px-3 py-1', guess === i ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'hover:bg-muted')}>{option}</button>
              ) : (
                <span key={option} className="rounded-sm border px-3 py-1">{option}</span>
              ),
            )}
          </div>
          {saved && guess != null && (
            <div className="mt-2.5 text-[13px]">
              {!saved.ran ? <span className="text-muted-foreground">{wm.predictRunHint}</span>
                : <>{guess === p.answer ? <span className="text-role-agent">{wm.predictRight}</span> : <span className="text-status-amber">{wm.predictWrong}</span>}{' '}{p.reveal}</>}
            </div>
          )}
        </div>
      )}
      <h2 className="mt-5 mb-2 text-[13px] font-medium text-muted-foreground">{wm.taskHeading}</h2>
      <ol className="mb-3 list-decimal space-y-1.5 ps-5 [&_ul]:mt-1 [&_ul]:list-disc [&_ul]:space-y-0.5 [&_ul]:ps-5 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em]">
        {lesson.task.map((html, i) => <li key={i} dangerouslySetInnerHTML={{ __html: html }} />)}
      </ol>
      <details className="my-4 rounded-lg border px-3 py-2">
        <summary className="text-muted-foreground">{wm.availableFunctions}</summary>
        <dl className="mt-2">
          {lesson.api.map(([name, desc]) => (
            <div key={name} className="mb-2"><dt dir="ltr" className="text-left font-mono text-[12.5px]">{name}</dt><dd className="text-[13px] text-muted-foreground">{desc}</dd></div>
          ))}
        </dl>
      </details>
      {saved && onHint && (
        <div className="mt-4">
          {lesson.hints.slice(0, saved.hints).map((html, i) => (
            <div key={i} className="mb-2 rounded-md bg-status-amber-soft px-3 py-2 text-[13.5px] [&_code]:font-mono [&_code]:text-[0.9em]"><span className="me-1.5 font-medium text-status-amber">{t(wm.hintLabel, { n: i + 1 })}</span><span dangerouslySetInnerHTML={{ __html: html }} /></div>
          ))}
          {saved.hints < lesson.hints.length && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onHint}>{saved.hints === 0 ? wm.wantHint : wm.wantAnotherHint} ({saved.hints}/{lesson.hints.length})</Button>
          )}
        </div>
      )}
      {saved?.passed && (
        <div id="done-card" className="mt-5 rounded-lg border border-role-agent bg-role-agent-soft px-4 py-3.5">
          <div className="mb-1.5 font-medium text-role-agent">{wm.passedHeading}</div>
          <div>{lesson.after}</div>
          <div className="mt-2 text-[13px] text-muted-foreground">{wm.tryNextPrefix}{lesson.tryNext}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {graduation && (
              <Button onClick={() => downloadMiniAgentZip()}><DownloadIcon />{messages.catalog.downloadMiniAgent}</Button>
            )}
            {nextId && (
              <Button variant={graduation ? 'outline' : 'default'} render={<Link href={lessonHref(lesson.course, nextId, locale)} />} nativeButton={false}>
                {wm.nextLesson}<ArrowRightIcon />
              </Button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}

function FileBar({ lesson, progress, formatted, peek, showGhost, onToggleGhost, legendShown, onToggleLegend }: {
  lesson: Lesson; progress: ReturnType<typeof progressOf> | null; formatted: boolean; peek: boolean; showGhost: boolean; onToggleGhost: () => void;
  legendShown: boolean; onToggleLegend: () => void;
}) {
  const { messages } = useI18n();
  const wm = messages.workspace;
  let right: React.ReactNode = null;
  if (peek) right = <span className="min-w-0 truncate">{wm.peekBanner}</span>;
  else if (formatted) right = <span className="min-w-0 truncate font-medium text-role-agent">{wm.doneSubmitPrompt}</span>;
  else if (progress) {
    const full = progress.done === progress.total;
    right = (
      <>
        {full ? <span className="min-w-0 truncate font-medium text-role-agent">{wm.doneSubmitPrompt}</span> : <span className="min-w-0 truncate">{progress.allFree ? wm.writeByComment : wm.typeGhostCode} · <b className="font-medium text-foreground">{progress.done}/{progress.total}</b> {wm.linesUnit}</span>}
        <span className="h-1 w-20 flex-none overflow-hidden rounded-full bg-border max-sm:hidden"><span className={cn('block h-full transition-[width]', full ? 'bg-role-agent' : 'bg-primary')} style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></span>
        {!progress.allFree && <Button variant="ghost" size="xs" className="flex-none" onClick={onToggleGhost}>{showGhost ? wm.hideGhost : wm.showGhost}</Button>}
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-xs" aria-label={wm.howToWrite} aria-pressed={legendShown} className="flex-none aria-pressed:bg-muted aria-pressed:text-foreground" onClick={onToggleLegend} />}><KeyboardIcon /></TooltipTrigger>
          <TooltipContent>{legendShown ? wm.collapseLegend : wm.legendTooltip}</TooltipContent>
        </Tooltip>
      </>
    );
  }
  return (
    <div className="flex min-h-9 flex-none items-center gap-3 border-b px-3 py-1.5 text-xs text-muted-foreground">
      <span dir="ltr" className="min-w-0 flex-none truncate font-mono">{lesson.file}</span>
      <span className="ms-auto flex min-w-0 items-center justify-end gap-2">{right}</span>
    </div>
  );
}

type LegendState = 'auto' | 'open' | 'closed';
const LEGEND_KEY = 'agent-lab:practice-legend-seen';

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-sm border bg-background px-1.5 font-mono text-[11px] leading-4 text-foreground">{children}</kbd>
);

function PracticeLegend({ progress, onClose }: { progress: ReturnType<typeof progressOf>; onClose: () => void }) {
  const { messages } = useI18n();
  const wm = messages.workspace;
  const free = <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded-sm bg-primary-soft" />{wm.legendFree}</span>;
  return (
    <div className="flex flex-none items-start gap-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
        {progress.allFree ? free : <>
          <span className="flex items-center gap-1.5"><code dir="ltr" className="font-mono text-foreground">fet<span className="text-muted-foreground/55">ch(url)</span></code>{wm.legendGhost}</span>
          <span className="flex items-center gap-1.5"><code dir="ltr" className="font-mono text-destructive underline decoration-destructive decoration-wavy underline-offset-4">fecth</code>{wm.legendWrong}</span>
          <span className="flex items-center gap-1.5 max-sm:hidden"><Key>Tab</Key>{wm.legendTab}</span>
          <span className="flex items-center gap-1.5 max-sm:hidden"><Key>↵</Key>{wm.legendEnter}</span>
          {progress.someFree && free}
        </>}
      </div>
      <Button variant="ghost" size="icon-xs" aria-label={wm.collapseLegend} className="-my-0.5" onClick={onClose}><XIcon /></Button>
    </div>
  );
}

function EditorToolbar({
  running,
  status,
  canFormat,
  confirmReset,
  onConfirmReset,
  onStop,
  onRun,
  onSubmit,
  onRunStarter,
  onPeek,
  onFormat,
  onReset,
}: {
  running: 'run' | 'submit' | null;
  status: string;
  canFormat: boolean;
  confirmReset: boolean;
  onConfirmReset: (open: boolean) => void;
  onStop: () => void;
  onRun: () => void;
  onSubmit: () => void;
  onRunStarter: () => void;
  onPeek: (peek: boolean) => void;
  onFormat: () => void;
  onReset: () => void;
}) {
  const { messages } = useI18n();
  const wm = messages.workspace;
  const barRef = useRef<HTMLDivElement>(null);
  // 0: all labels; 1: Format/Reset icon-only; 2: all secondary icon-only; 3: hide kbd & status, allow wrap on narrow phones
  const [compact, setCompact] = useState<0 | 1 | 2 | 3>(0);
  const compactRef = useRef<0 | 1 | 2 | 3>(0);
  const needRef = useRef<{ t0: number; t1: number; t2: number } | null>(null);

  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const sum = (sel: string) =>
      Array.from(el.querySelectorAll<HTMLElement>(sel)).reduce((acc, node) => acc + node.getBoundingClientRect().width, 0);
    if (!needRef.current) {
      const primary = sum('[data-tb="primary"]');
      const starter = sum('[data-tb="starter"]');
      const utility = sum('[data-tb="utility"]');
      const iconW = 34;
      const chrome = 84;
      needRef.current = {
        t0: Math.ceil(primary + starter + utility + chrome),
        t1: Math.ceil(primary + starter + iconW * 2 + chrome),
        t2: Math.ceil(primary + iconW * 4 + chrome),
      };
    }

    const pick = (w: number, n: { t0: number; t1: number; t2: number }): 0 | 1 | 2 | 3 =>
      w >= n.t0 ? 0 : w >= n.t1 ? 1 : w >= n.t2 ? 2 : 3;

    const update = () => {
      const need = needRef.current;
      if (!need) return;
      const w = el.clientWidth;
      if (w <= 0) return;
      if (el.scrollWidth > w + 1) {
        const cur = compactRef.current;
        const raised = Math.ceil(el.scrollWidth) + 16;
        if (cur === 0) need.t0 = Math.max(need.t0, raised);
        else if (cur === 1) need.t1 = Math.max(need.t1, raised);
        else if (cur === 2) need.t2 = Math.max(need.t2, raised);
      }
      const next = pick(w, need);
      compactRef.current = next;
      setCompact(next);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    let cancelled = false;
    document.fonts?.ready.then(() => { if (!cancelled) update(); });
    return () => { cancelled = true; ro.disconnect(); };
  }, [wm]);

  const hideUtility = compact >= 1;
  const hideStarter = compact >= 2;
  const tight = compact >= 3;

  return (
    <div ref={barRef} className={cn('flex flex-none items-center border-t py-2', tight ? 'flex-wrap gap-1 px-2' : 'gap-2 px-3')}>
      {running
        ? <Button data-tb="primary" variant="outline" className={cn(tight && 'px-2.5')} onClick={onStop}><SquareIcon />{wm.stop}</Button>
        : <>
            <Button data-tb="primary" variant="outline" className={cn(tight && 'px-2.5')} onClick={onRun}><PlayIcon />{wm.run}<kbd className={cn('ms-1 font-mono text-[11px] opacity-70', tight && 'hidden')}>⌘↵</kbd></Button>
            <Button data-tb="primary" className={cn(tight && 'px-2.5')} onClick={onSubmit}><SendIcon />{wm.submit}<kbd className={cn('ms-1 font-mono text-[11px] opacity-70', tight && 'hidden')}>⌘⇧↵</kbd></Button>
          </>}
      <span className={cn('min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground', tight && 'sr-only')}>{status}</span>
      <Tooltip>
        <TooltipTrigger render={<Button data-tb="starter" variant="ghost" className={cn(hideStarter && (tight ? 'ms-auto px-1.5' : 'px-2'))} onClick={onRunStarter} />}><PlayIcon /><span className={cn(hideStarter && 'sr-only')}>{wm.runStarter}</span></TooltipTrigger>
        <TooltipContent>{wm.runStarterTooltip}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger render={<Button data-tb="starter" variant="ghost" className={cn(hideStarter && (tight ? 'px-1.5' : 'px-2'))} onPointerDown={() => onPeek(true)} onPointerUp={() => onPeek(false)} onPointerLeave={() => onPeek(false)} />}><EyeIcon /><span className={cn(hideStarter && 'sr-only')}>{wm.peekStarter}</span></TooltipTrigger>
        <TooltipContent>{wm.peekStarterTooltip}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger render={<Button data-tb="utility" variant="ghost" className={cn('aria-disabled:opacity-50', hideUtility && (tight ? 'px-1.5' : 'px-2'))} disabled={!canFormat} focusableWhenDisabled onClick={onFormat} />}><AlignLeftIcon /><span className={cn(hideUtility && 'sr-only')}>{wm.format}</span></TooltipTrigger>
        <TooltipContent>{canFormat ? wm.formatTooltipReady : wm.formatTooltipDisabled}</TooltipContent>
      </Tooltip>
      <AlertDialog open={confirmReset} onOpenChange={onConfirmReset}>
        <Tooltip>
          <TooltipTrigger render={<AlertDialogTrigger render={<Button data-tb="utility" variant="ghost" className={cn(hideUtility && (tight ? 'px-1.5' : 'px-2'))} />} />}><RotateCcwIcon /><span className={cn(hideUtility && 'sr-only')}>{wm.reset}</span></TooltipTrigger>
          <TooltipContent>{wm.reset}</TooltipContent>
        </Tooltip>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>{wm.resetTitle}</AlertDialogTitle>
            <AlertDialogDescription>{wm.resetDesc}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{wm.cancel}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={onReset}>{wm.clear}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function AskDialog({ ask }: { ask: { question: string; answer: (ok: boolean) => void } | null }) {
  const { messages } = useI18n();
  const wm = messages.workspace;
  return (
    <AlertDialog open={!!ask} onOpenChange={(open) => { if (!open) ask?.answer(false); }}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>{wm.askTitle}</AlertDialogTitle>
          <AlertDialogDescription className="break-all">{ask?.question}</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-xs text-muted-foreground">{wm.askDesc}</p>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => ask?.answer(false)}>{wm.reject}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => ask?.answer(true)}>{wm.approve}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
