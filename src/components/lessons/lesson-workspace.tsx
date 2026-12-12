'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useDefaultLayout } from 'react-resizable-panels';
import { AlignLeftIcon, ArrowLeftIcon, ArrowRightIcon, BookOpenIcon, BotIcon, DownloadIcon, EyeIcon, FilePlusIcon, KeyboardIcon, PlayIcon, RotateCcwIcon, SendIcon, SquareIcon, XIcon } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { BrandHome } from '@/components/brand-mark';
import { cn } from '@/lib/utils';
import { startRun, warmUpRunner } from '@/lib/lessons/client';
import { catalogHref, courseData, getLesson, lessonHref } from '@/lib/lessons/catalog';
import { downloadMiniAgentZip } from '@/lib/lessons/export/bundle';
import { formatCode, FormatError } from '@/lib/lessons/format';
import { getRealModelConfig } from '@/lib/lessons/model-settings';
import { LESSON_MODEL, swapModel } from '@/lib/lessons/model-name';
import { parsePractice, progressOf, type PendingLine } from '@/lib/lessons/practice';
import { providedPreviews } from '@/lib/lessons/provided';
import { addedPaths, hiddenFiles } from '@/lib/lessons/coding/project-files';
import { displayPath } from '@/lib/lessons/coding/project';
import { sessionSnapshots } from '@/lib/lessons/session-view';
import { afterRunFiles, resolveProjectPath, startFiles } from '@/lib/lessons/coding/project-view';
import { loadLesson, passedKey, practiceVersion, saveLesson, subscribeProgress, type SavedLesson } from '@/lib/lessons/progress';
import type { CheckResult, FileChanges, LogLine } from '@/lib/lessons/runner';
import type { CourseId, Lesson, TraceStep } from '@/lib/lessons/types';
import { CodeEditor } from './code-editor';
import { RealModelButton, useRealModelConfig } from './real-model-dialog';
import { ProvidedBar } from './provided-bar';
import { ProjectLinkContext, ProjectPanel, useProjectLink, type ProjectSide } from './project-panel';
import { SessionPanel } from './session-panel';
import { ResultPanel, type ResultTab, type RunView } from './result-panel';

// 真实模型一次回答常常要好几秒，真实运行单独放宽时间
const RUN_MS = 3000, SUBMIT_MS = 10_000, REAL_RUN_MS = 60_000;
const writeState = (lesson: Lesson, prev: SavedLesson): SavedLesson => {
  const { text, pending } = parsePractice(lesson.practice);
  return { ...prev, phase: 'write', code: text, pending, formatted: false, version: practiceVersion(lesson.practice), model: undefined };
};
/** 代码里的 model: "…" 换成 model 指定的名字（灰色占位一起换），开关真实模型时用。 */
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
/** 保存了真实模型就用它的模型名，否则用课程默认的。 */
const modelOf = (config: { model?: string } | null) => config?.model?.trim() || LESSON_MODEL;
/** 打开课时就显示灰色占位；ran 记录是否运行过起点代码（用于"先猜一猜"揭晓）。 */
const freshState = (lesson: Lesson): SavedLesson => writeState(lesson, { phase: 'write', code: '', pending: null, ran: false, submitted: false, passed: false, hints: 0 });
// 旧版本保存的"观察阶段"进度，以及课时代码更新前的草稿，都换成当前的练习代码；是否通过等记录保留
const restore = (lesson: Lesson): SavedLesson => {
  const saved = loadLesson(lesson.course, lesson.id);
  if (!saved) return freshState(lesson);
  const current = saved.phase === 'write' && saved.pending && saved.version === practiceVersion(lesson.practice);
  return current ? saved : writeState(lesson, saved);
};

const subscribeNoop = () => () => {};
/** 进度存在 localStorage 里，服务端渲染时拿不到，所以工作区只在浏览器里渲染。 */
export function LessonWorkspace({ courseId, lessonId }: { courseId: CourseId; lessonId: string }) {
  const isClient = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const lesson = getLesson(courseId, lessonId);
  if (!lesson) return null;
  if (!isClient) return <div className="flex h-dvh items-center justify-center text-sm text-muted-foreground">正在打开课时…</div>;
  return <Workspace lesson={lesson} />;
}

function Workspace({ lesson }: { lesson: Lesson }) {
  const [saved, setSaved] = useState<SavedLesson>(() => withModel(restore(lesson), modelOf(getRealModelConfig())));
  const lessonOrder = courseData[lesson.course].order;
  const passedIds = useSyncExternalStore(subscribeProgress, () => passedKey(lesson.course, lessonOrder), () => '');
  const passed = useMemo(() => new Set(passedIds.split(' ')), [passedIds]);
  const [running, setRunning] = useState<'run' | 'submit' | null>(null);
  const [run, setRun] = useState<RunView | null>(null);
  // 「运行」进行中收到的输出，攒到下一帧再刷新，流式输出几百块也不会每块重渲染一次
  const [live, setLive] = useState<LogLine[] | null>(null);
  /** 「运行」进行中最新的一份轨迹，结束后换成结果里的完整轨迹。 */
  const [liveTrace, setLiveTrace] = useState<TraceStep[] | null>(null);
  const [checks, setChecks] = useState<CheckResult[] | null>(null);
  const [tab, setTab] = useState<ResultTab>('output');
  const [pinnedName, setPinnedName] = useState<string | null>(null);
  const [traceFrom, setTraceFrom] = useState<'run' | 'check'>('run');
  // 「项目」页签：上一次运行改了哪些文件、看起点还是运行后、选中的文件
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
  // 保存了真实模型以后，每一课的「运行」都走真实模型；「提交」的检查要稳定可重复，始终用模拟模型
  const realOn = !!realConfig;
  // 编辑器里的模型名跟着真实模型走：保存了 DeepSeek，代码里的 model 就显示成 DeepSeek 的模型名
  const codeModel = modelOf(realConfig);
  const starterCode = useMemo(() => swapModel(lesson.starter, LESSON_MODEL, codeModel), [lesson.starter, codeModel]);
  // 已提供函数的预览也换成同一个模型名，和编辑器里的代码一致
  const previews = useMemo(
    () => providedPreviews(lesson).map((p) => (p.code ? { ...p, code: swapModel(p.code, LESSON_MODEL, codeModel) } : p)),
    [lesson, codeModel],
  );
  const pinned = previews.find((p) => p.name === pinnedName) ?? null;
  const hasProject = lesson.course === 'coding-agent';
  const projectStart = useMemo(() => (hasProject ? startFiles(lesson) : []), [hasProject, lesson]);
  const projectAfter = useMemo(() => (fileChanges ? afterRunFiles(projectStart, fileChanges) : null), [projectStart, fileChanges]);
  // 「会话文件」页签：运行前的文件（有的话）加上这次运行里每次读写后的样子，运行中跟着实时轨迹刷新
  const sessionInitial = useMemo(() => (lesson.sessionFile ? projectStart.find((f) => f.path === lesson.sessionFile)?.content : undefined), [lesson.sessionFile, projectStart]);
  const sessionTrace = running === 'run' ? liveTrace : run && run.status !== 'failure' ? run.trace : null;
  const sessionSnaps = useMemo(
    () => (lesson.sessionFile ? sessionSnapshots(sessionTrace ?? [], lesson.sessionFile, sessionInitial) : []),
    [lesson.sessionFile, sessionTrace, sessionInitial],
  );
  const sessionLines = sessionSnaps.length ? sessionSnaps[sessionSnaps.length - 1].content.split('\n').filter((l) => l.trim()).length : 0;
  const [runCount, setRunCount] = useState(0);
  // 运行中的代码调了 confirm()，页面弹出确认框等学员点（课时写了 askUser 才会有）
  const [ask, setAsk] = useState<{ question: string; answer: (ok: boolean) => void } | null>(null);
  const projectLink = useMemo(() => {
    if (!hasProject) return null;
    const exists = (path: string, files: { path: string }[] | null) => !!files?.some((f) => f.path === path);
    return {
      resolve: (target: string) => { const path = resolveProjectPath(target); return exists(path, projectStart) || exists(path, projectAfter) ? path : null; },
      open: (path: string) => {
        setProjectFile(path);
        setTab('project');
        // 起点没有、运行后才有的文件，直接切到运行后
        if (!exists(path, projectStart)) setProjectSide('after');
      },
    };
  }, [hasProject, projectStart, projectAfter]);
  // 在渲染时就换掉，不等 effect，编辑器不会先闪一下旧的模型名
  if ((saved.model ?? LESSON_MODEL) !== codeModel) setSaved(withModel(saved, codeModel));

  useEffect(() => { warmUpRunner(); }, []);
  useEffect(() => { saveLesson(lesson.course, lesson.id, saved); }, [lesson.course, lesson.id, saved]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(false), 1500);
    return () => clearTimeout(t);
  }, [flash]);

  const progress = saved.phase === 'write' && saved.pending && !saved.formatted ? progressOf(saved.code, saved.pending) : null;
  // 灰色占位按行对齐，格式化会重排行，所以要等灰色行都写完
  // 第一次练习时自动展开图例；写完第一行就算看过，以后的课默认收起，需要时点文件栏的键盘按钮
  const legendShown = !!progress && (legend === 'open' || (legend === 'auto' && progress.done === 0));
  useEffect(() => {
    if (legend === 'auto' && progress && progress.done > 0) layoutStorage.setItem(LEGEND_KEY, '1');
  }, [legend, progress]);
  const closeLegend = () => { setLegend('closed'); layoutStorage.setItem(LEGEND_KEY, '1'); };
  const canFormat = !peek && !running && (saved.formatted || (progress != null && progress.done === progress.total));
  const index = lessonOrder.indexOf(lesson.id);
  const prevId = lessonOrder[index - 1], nextId = lessonOrder[index + 1];

  /**
   * starter 为 true 时运行起点代码（改之前的版本），编辑器里的内容不受影响。
   * 起点代码要演示的问题真实模型常常会绕过去，所以默认用模拟模型；starterReal 为 true 时才请求真实模型。
   */
  const execute = useCallback(async (mode: 'run' | 'submit', starter = false, starterReal = false) => {
    if (running) return;
    const fromStarter = mode === 'run' && (starter || peek);
    const real = mode === 'run' && realOn && (!fromStarter || starterReal);
    setRunning(mode);
    setErrorLine(null);
    // 正看着会话文件时接着看，文件边写边刷新；其他页签照旧切到输出
    setTab((t) => (mode === 'run' ? (t === 'session' && lesson.sessionFile ? 'session' : 'output') : 'checks'));
    if (mode === 'run') setRunCount((n) => n + 1);
    setTraceFrom(mode === 'run' ? 'run' : 'check');
    // 重新运行先清掉上一次的输出，这一次的输出边跑边显示
    const buffer: { lines: LogLine[]; frame: number; trace: TraceStep[] | null; traceFrame: number } = { lines: [], frame: 0, trace: null, traceFrame: 0 };
    if (mode === 'run') { setRun(null); setLive(null); setLiveTrace(null); }
    const onLog = mode === 'run' ? (line: LogLine) => {
      buffer.lines.push(line);
      buffer.frame ||= requestAnimationFrame(() => { buffer.frame = 0; setLive(buffer.lines.slice()); });
    } : undefined;
    const onTrace = mode === 'run' ? (trace: TraceStep[]) => {
      buffer.trace = trace;
      buffer.traceFrame ||= requestAnimationFrame(() => { buffer.traceFrame = 0; setLiveTrace(buffer.trace); });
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
      timeMs: mode === 'run' ? (real ? REAL_RUN_MS : RUN_MS) : SUBMIT_MS,
      real: real && realConfig ? { config: realConfig, cap: lesson.realCap } : undefined,
      hidden: hiddenFiles(lesson),
      checks: mode === 'submit' ? lesson.checks.map((c) => ({ label: c.label, src: c.test.toString() })) : undefined,
      askUser,
    }, onLog, onTrace, onConfirm);
    stopRef.current = stop;
    const reply = await result;
    stopRef.current = null;
    setAsk(null);
    cancelAnimationFrame(buffer.frame);
    cancelAnimationFrame(buffer.traceFrame);
    setLive(null);
    setLiveTrace(null);
    setRunning(null);

    if (mode === 'run') {
      let view: RunView;
      if (reply.kind === 'stopped') view = { status: 'failure', message: '已停止运行。' };
      else if (reply.kind === 'failure') view = { status: 'failure', message: reply.message };
      else if (reply.kind === 'compile-error') view = { status: 'error', error: { message: reply.message, line: reply.line }, logs: [], trace: [], calls: 0, ms: 0 };
      else if (reply.outcome.mode !== 'run') return;
      else view = reply.outcome.timeout
        ? { status: 'timeout', logs: reply.outcome.logs, trace: reply.outcome.trace, calls: reply.outcome.calls, ms: reply.outcome.ms }
        : { status: reply.outcome.error ? 'error' : 'ok', error: reply.outcome.error, logs: reply.outcome.logs, trace: reply.outcome.trace, calls: reply.outcome.calls, ms: reply.outcome.ms };
      setRun(view.status === 'failure' ? view : { ...view, fromStarter, real });
      setFileChanges(reply.kind === 'outcome' && reply.outcome.mode === 'run' ? reply.outcome.files ?? null : null);
      setProjectSide('after');
      if (!fromStarter && view.status === 'error' && view.error?.line) setErrorLine(view.error.line);
      if (fromStarter) setSaved((s) => ({ ...s, ran: true }));
      return;
    }

    let results: CheckResult[];
    if (reply.kind === 'outcome' && reply.outcome.mode === 'submit') results = reply.outcome.results;
    else {
      const message = reply.kind === 'compile-error' ? reply.message : reply.kind === 'failure' ? reply.message : '已停止检查。';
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
  }, [running, saved, lesson, peek, realOn, realConfig, starterCode]);

  // ⌘↵ 运行、⌘⇧↵ 提交：编辑器外也能用（编辑器里由 CodeEditor 自己处理）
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
      // 等 Prettier 加载的时候又改了代码，就不覆盖
      setSaved((s) => (s.code === source ? { ...s, code, pending: [], formatted: true } : s));
      setErrorLine(null);
    } catch (e) {
      setRun({ status: 'failure', title: '没法格式化', message: `代码里有语法错误，改好以后再试：${(e as Error).message}` });
      setTab('output');
      if (e instanceof FormatError && e.line) setErrorLine(e.line);
    }
  };

  const onChange = (code: string, pending: (PendingLine | null)[] | null) => {
    setSaved((s) => ({ ...s, code, pending }));
    if (errorLine) setErrorLine(null);
  };

  const status = running ? (running === 'run' ? (realOn ? '正在请求真实模型…' : '运行中…') : '检查中…')
    // 设置和这一课的建议不一致时先提醒，建议写在课文顶部
    : lesson.modelTip?.prefer === 'mock' && realOn ? '这一课建议关掉真实模型，用模拟模型运行'
    : lesson.modelTip?.prefer === 'real' && !realOn ? '这一课建议打开真实模型再运行'
    : realOn ? '「运行」会请求真实模型，起点代码和「提交」用模拟模型'
    : progress && progress.done < progress.total ? '运行不计次数，可以先跑跑看' : '';

  return (
    <TooltipProvider delay={300}>
      <ProjectLinkContext value={projectLink}>
      <div className="flex h-dvh flex-col bg-background text-foreground">
        <Header lesson={lesson} passed={passed} prevId={prevId} nextId={nextId} />
        <SplitLayout
          lessonPane={<LessonText lesson={lesson} saved={saved} guess={guess} onGuess={setGuess} onHint={() => setSaved((s) => ({ ...s, hints: Math.min(lesson.hints.length, s.hints + 1) }))} nextId={nextId} />}
        >
          <EditorSplit
            output={<ResultPanel tab={tab} onTab={setTab} running={running} run={run} live={live} liveTrace={liveTrace} checks={checks} traceFrom={traceFrom} onTraceFrom={setTraceFrom} course={lesson.course} pinned={pinned} onUnpin={() => { setPinnedName(null); setTab((t) => (t === 'provided' ? 'output' : t)); }}
              project={hasProject && <ProjectPanel start={projectStart} after={projectAfter} side={projectSide} onSide={setProjectSide} selected={projectFile} onSelect={setProjectFile} />}
              projectChanges={projectAfter?.filter((f) => f.status).length}
              onStarterReal={realOn ? () => void execute('run', true, true) : undefined}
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
            <div className="flex flex-none items-center gap-1 border-t px-2 py-2 sm:gap-2 sm:px-3">
              {running
                ? <Button variant="outline" onClick={() => stopRef.current?.()}><SquareIcon />停止</Button>
                : <>
                    <Button variant="outline" onClick={() => execute('run')}><PlayIcon />运行<kbd className="ml-1 font-mono text-[11px] opacity-70 max-sm:hidden">⌘↵</kbd></Button>
                    <Button onClick={() => execute('submit')}><SendIcon />提交<kbd className="ml-1 font-mono text-[11px] opacity-70 max-sm:hidden">⌘⇧↵</kbd></Button>
                  </>}
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-muted-foreground max-sm:sr-only">{status}</span>
              <span className="flex-1 sm:hidden" />
              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" className="max-sm:px-2" onClick={() => execute('run', true)} />}><PlayIcon /><span className="max-sm:sr-only">运行起点代码</span></TooltipTrigger>
                <TooltipContent>用模拟模型运行改之前的起点代码，看看问题在哪；编辑器里的内容不变</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" className="max-sm:px-2" onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)} />}><EyeIcon /><span className="max-sm:sr-only">看起点</span></TooltipTrigger>
                <TooltipContent>按住查看起点代码，松开回到你的代码</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger render={<Button variant="ghost" className="aria-disabled:opacity-50 max-sm:px-2" disabled={!canFormat} focusableWhenDisabled onClick={format} />}><AlignLeftIcon /><span className="max-sm:sr-only">格式化</span></TooltipTrigger>
                <TooltipContent>{canFormat ? '把长的行拆成多行，方便阅读。格式化以后不再显示灰色提示' : '写完所有灰色行后才能格式化'}</TooltipContent>
              </Tooltip>
              <AskDialog ask={ask} />
              <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
                <AlertDialogTrigger render={<Button variant="ghost" className="max-sm:px-2" />}><RotateCcwIcon /><span className="max-sm:sr-only">重置</span></AlertDialogTrigger>
                <AlertDialogContent size="sm">
                  <AlertDialogHeader>
                    <AlertDialogTitle>清空你写的代码？</AlertDialogTitle>
                    <AlertDialogDescription>编辑器会回到这一课开始时的灰色占位，写过的内容找不回来。</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>取消</AlertDialogCancel>
                    <AlertDialogAction variant="destructive" onClick={reset}>清空</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </EditorSplit>
        </SplitLayout>
      </div>
      </ProjectLinkContext>
    </TooltipProvider>
  );
}

const DESKTOP = '(min-width: 64rem)'; // 与 Tailwind 的 lg 断点一致
const subscribeDesktop = (onChange: () => void) => {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};
// 分栏宽度存在 localStorage；存储不可用时只是记不住宽度
const layoutStorage = {
  getItem: (key: string) => { try { return localStorage.getItem(key); } catch { return null; } },
  setItem: (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* 忽略 */ } },
};

const useDesktop = () => useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => true);
const handleClass = 'data-[separator=active]:bg-primary data-[separator=hover]:bg-primary/50';

/** 宽屏时课文和编辑器左右分栏，中间的分界线可以拖动；窄屏时上下排列。 */
function SplitLayout({ lessonPane, children }: { lessonPane: ReactNode; children: ReactNode }) {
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
        <ResizableHandle withHandle aria-label="拖动调整课文和编辑器的宽度" className={cn('after:w-2', handleClass)} />
        <ResizablePanel id="editor" minSize={480}>{children}</ResizablePanel>
      </ResizablePanelGroup>
    </main>
  );
}

/** 宽屏时编辑器和输出上下分栏，中间的分界线可以拖动，高度记在 localStorage；窄屏时输出固定占下面一部分。 */
function EditorSplit({ children, output }: { children: ReactNode; output: ReactNode }) {
  const desktop = useDesktop();
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: 'agent-lab:editor-split', storage: layoutStorage });
  if (!desktop) {
    return (
      // 列宽限定为容器宽度：长代码行在编辑器里横向滚动，不把整页撑宽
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
      <ResizableHandle withHandle aria-label="拖动调整编辑器和输出的高度" className={cn('aria-[orientation=horizontal]:after:h-2', handleClass)} />
      <ResizablePanel id="output" defaultSize="36" minSize={140}>
        <div className="flex h-full min-h-0 flex-col">{output}</div>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}

function Header({ lesson, passed, prevId, nextId }: { lesson: Lesson; passed: Set<string>; prevId?: string; nextId?: string }) {
  const { order, lessons } = courseData[lesson.course];
  const href = (id: string) => lessonHref(lesson.course, id);
  return (
    <header className="flex h-13 flex-none items-center gap-1.5 border-b px-3 sm:gap-3 sm:px-4">
      <BrandHome />
      <span className="hidden min-w-0 flex-1 truncate text-sm text-muted-foreground md:block">{lesson.chapter} / <span className="font-medium text-foreground">{lesson.num} {lesson.title}</span></span>
      <span className="flex-1 md:hidden" />
      <span className="hidden items-center gap-0.5 xl:flex" aria-label="课时进度">
        {order.map((id, i) => (
          <Tooltip key={id}>
            <TooltipTrigger
              render={<Link href={href(id)} aria-label={`${lessons[id].num} ${lessons[id].title}`} aria-current={id === lesson.id ? 'page' : undefined} />}
              className={cn('size-1.5 rounded-full bg-border', passed.has(id) && 'bg-role-agent', id === lesson.id && 'mx-1 size-2 bg-primary outline-1 outline-offset-2 outline-primary', i > 0 && lessons[id].chapter !== lessons[order[i - 1]].chapter && 'ml-1')}
            />
            <TooltipContent side="bottom">{lessons[id].num} {lessons[id].title}</TooltipContent>
          </Tooltip>
        ))}
      </span>
      <RealModelButton />
      <Button variant="ghost" size="sm" disabled={!prevId} render={prevId ? <Link href={href(prevId)} /> : undefined} nativeButton={!prevId}><ArrowLeftIcon /><span className="max-sm:sr-only">上一课</span></Button>
      <Button variant={passed.has(lesson.id) ? 'default' : 'outline'} size="sm" disabled={!nextId} render={nextId ? <Link href={href(nextId)} /> : undefined} nativeButton={!nextId}><span className="max-sm:sr-only">下一课</span><ArrowRightIcon /></Button>
      <Button variant="ghost" size="sm" render={<Link href={catalogHref(lesson.course)} />} nativeButton={false}><BookOpenIcon /><span className="max-sm:sr-only">目录</span></Button>
    </header>
  );
}

function LessonText({ lesson, saved, guess, onGuess, onHint, nextId }: { lesson: Lesson; saved: SavedLesson; guess: number | null; onGuess: (i: number) => void; onHint: () => void; nextId?: string }) {
  const p = lesson.predict;
  // 结业下载只属于《从零写一个 Agent》的 8.1
  const graduation = lesson.course === 'build-agent' && lesson.id === 'graduation';
  // 项目随课程进度长出的新文件，只在它第一次出现的这一课提一句
  const added = addedPaths(lesson);
  const projectLink = useProjectLink();
  return (
    <article className="px-7 pt-6 pb-10 text-sm leading-relaxed">
      <div className="text-xs text-muted-foreground">{lesson.chapter} · {lesson.num}</div>
      <h1 className="mt-1 mb-3.5 text-2xl leading-snug font-medium tracking-tight">{lesson.title}</h1>
      <div className="mb-4 rounded-r-md border-l-[3px] border-primary bg-primary-soft px-3 py-2 text-primary-soft-foreground">{lesson.goal}</div>
      {lesson.modelTip && (
        <p className="mb-3 flex items-start gap-1.5 text-[13px] text-muted-foreground">
          <BotIcon className="mt-0.5 size-3.5 flex-none" />
          <span>建议用{lesson.modelTip.prefer === 'mock' ? '模拟模型' : '真实模型'}运行你的代码：{lesson.modelTip.why}</span>
        </p>
      )}
      {added.length > 0 && (
        <p className="mb-3 flex items-start gap-1.5 text-[13px] text-muted-foreground">
          <FilePlusIcon className="mt-0.5 size-3.5 flex-none" />
          <span>从这一课起，项目里多了 {added.map((f, i) => (
            <span key={f}>
              {i > 0 && '、'}
              {projectLink
                ? <button type="button" title="在「项目」里打开这个文件" onClick={() => projectLink.open(f)} className="rounded bg-muted px-1.5 py-px font-mono text-[0.9em] text-primary hover:underline">{displayPath(f)}</button>
                : <code className="rounded bg-muted px-1.5 py-px font-mono text-[0.9em] text-foreground">{displayPath(f)}</code>}
            </span>
          ))}。</span>
        </p>
      )}
      {lesson.body.map((html, i) => {
        // 带列表的段落用 div：<p> 里不能放 <ul>/<ol>，浏览器会把段落拆开。
        const Block = /<(ul|ol)[\s>]/.test(html) ? 'div' : 'p';
        return <Block key={i} className="mb-3 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:mt-1.5 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_ul]:mt-1.5 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: html }} />;
      })}
      {p && (
        <div className="my-4 rounded-lg border border-dashed px-3.5 py-3">
          <div className="mb-2 font-medium">{p.q}</div>
          <div className="flex flex-wrap gap-1.5">
            {p.options.map((option, i) => (
              <button key={option} type="button" onClick={() => onGuess(i)} className={cn('rounded-sm border px-3 py-1', guess === i ? 'border-primary bg-primary-soft text-primary-soft-foreground' : 'hover:bg-muted')}>{option}</button>
            ))}
          </div>
          {guess != null && (
            <div className="mt-2.5 text-[13px]">
              {!saved.ran ? <span className="text-muted-foreground">好，点「运行起点代码」验证。</span>
                : <>{guess === p.answer ? <span className="text-role-agent">猜对了。</span> : <span className="text-status-amber">和你猜的不一样。</span>}{p.reveal}</>}
            </div>
          )}
        </div>
      )}
      <h2 className="mt-5 mb-2 text-[13px] font-medium text-muted-foreground">要做的事</h2>
      <ol className="mb-3 list-decimal space-y-1.5 pl-5 [&_ul]:mt-1 [&_ul]:list-disc [&_ul]:space-y-0.5 [&_ul]:pl-5 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em]">
        {lesson.task.map((html, i) => <li key={i} dangerouslySetInnerHTML={{ __html: html }} />)}
      </ol>
      <details className="my-4 rounded-lg border px-3 py-2">
        <summary className="text-muted-foreground">这一课可以直接用的函数</summary>
        <dl className="mt-2">
          {lesson.api.map(([name, desc]) => (
            <div key={name} className="mb-2"><dt className="font-mono text-[12.5px]">{name}</dt><dd className="text-[13px] text-muted-foreground">{desc}</dd></div>
          ))}
        </dl>
      </details>
      <div className="mt-4">
        {lesson.hints.slice(0, saved.hints).map((html, i) => (
          <div key={i} className="mb-2 rounded-md bg-status-amber-soft px-3 py-2 text-[13.5px] [&_code]:font-mono [&_code]:text-[0.9em]"><span className="mr-1.5 font-medium text-status-amber">提示 {i + 1}</span><span dangerouslySetInnerHTML={{ __html: html }} /></div>
        ))}
        {saved.hints < lesson.hints.length && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onHint}>{saved.hints === 0 ? '要个提示' : '再要一个提示'}（{saved.hints}/{lesson.hints.length}）</Button>
        )}
      </div>
      {saved.passed && (
        <div id="done-card" className="mt-5 rounded-lg border border-role-agent bg-role-agent-soft px-4 py-3.5">
          <div className="mb-1.5 font-medium text-role-agent">通过了</div>
          <div>{lesson.after}</div>
          <div className="mt-2 text-[13px] text-muted-foreground">再试试：{lesson.tryNext}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {graduation && (
              <Button onClick={() => downloadMiniAgentZip()}><DownloadIcon />下载我的最小 Agent</Button>
            )}
            {nextId && (
              <Button variant={graduation ? 'outline' : 'default'} render={<Link href={lessonHref(lesson.course, nextId)} />} nativeButton={false}>
                下一课<ArrowRightIcon />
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
  let right: React.ReactNode = null;
  if (peek) right = '这是起点代码，松开鼠标回到你的代码';
  else if (formatted) right = <span className="font-medium text-role-agent">写完了，点「提交」检查</span>;
  else if (progress) {
    const full = progress.done === progress.total;
    right = (
      <>
        {full ? <span className="font-medium text-role-agent">写完了，点「提交」检查</span> : <span>{progress.allFree ? '按注释自己写' : '照着灰色代码敲'} · <b className="font-medium text-foreground">{progress.done}/{progress.total}</b> 行</span>}
        <span className="h-1 w-20 overflow-hidden rounded-full bg-border max-sm:hidden"><span className={cn('block h-full transition-[width]', full ? 'bg-role-agent' : 'bg-primary')} style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></span>
        {!progress.allFree && <Button variant="ghost" size="xs" onClick={onToggleGhost}>{showGhost ? '隐藏灰色提示' : '显示灰色提示'}</Button>}
        <Tooltip>
          <TooltipTrigger render={<Button variant="ghost" size="icon-xs" aria-label="怎么写" aria-pressed={legendShown} className="aria-pressed:bg-muted aria-pressed:text-foreground" onClick={onToggleLegend} />}><KeyboardIcon /></TooltipTrigger>
          <TooltipContent>{legendShown ? '收起操作说明' : '怎么写：灰字、Tab、回车'}</TooltipContent>
        </Tooltip>
      </>
    );
  }
  return (
    <div className="flex min-h-9 flex-none items-center gap-3 border-b px-3 py-1.5 text-xs text-muted-foreground">
      <span className="truncate font-mono">{lesson.file}</span>
      <span className="ml-auto flex items-center gap-2.5">{right}</span>
    </div>
  );
}

type LegendState = 'auto' | 'open' | 'closed';
const LEGEND_KEY = 'agent-lab:practice-legend-seen';

const Key = ({ children }: { children: ReactNode }) => (
  <kbd className="rounded-sm border bg-background px-1.5 font-mono text-[11px] leading-4 text-foreground">{children}</kbd>
);

/** 练习区的操作图例：用和编辑器里一样的样式示范，代替每课重复的一段说明。手机上没有 Tab 键，只留颜色说明。 */
function PracticeLegend({ progress, onClose }: { progress: ReturnType<typeof progressOf>; onClose: () => void }) {
  const free = <span className="flex items-center gap-1.5"><span className="h-3.5 w-6 rounded-sm bg-primary-soft" />没有灰字的行，按上方注释自己写</span>;
  return (
    <div className="flex flex-none items-start gap-3 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
        {progress.allFree ? free : <>
          <span className="flex items-center gap-1.5"><code className="font-mono text-foreground">fet<span className="text-muted-foreground/55">ch(url)</span></code>照着灰字敲，敲对恢复颜色</span>
          <span className="flex items-center gap-1.5"><code className="font-mono text-destructive underline decoration-destructive decoration-wavy underline-offset-4">fecth</code>敲错标红</span>
          <span className="flex items-center gap-1.5 max-sm:hidden"><Key>Tab</Key>补全这一行，再按补下一行</span>
          <span className="flex items-center gap-1.5 max-sm:hidden"><Key>↵</Key>跳到下一处要写的行</span>
          {progress.someFree && free}
        </>}
      </div>
      <Button variant="ghost" size="icon-xs" aria-label="收起操作说明" className="-my-0.5" onClick={onClose}><XIcon /></Button>
    </div>
  );
}

/** 运行中的 Agent 调了 confirm()：像终端里的 Agent 那样问一句，学员点同意或拒绝；按 Esc 或点外面算拒绝。 */
function AskDialog({ ask }: { ask: { question: string; answer: (ok: boolean) => void } | null }) {
  return (
    <AlertDialog open={!!ask} onOpenChange={(open) => { if (!open) ask?.answer(false); }}>
      <AlertDialogContent size="sm">
        <AlertDialogHeader>
          <AlertDialogTitle>Agent 请你确认</AlertDialogTitle>
          <AlertDialogDescription className="break-all">{ask?.question}</AlertDialogDescription>
        </AlertDialogHeader>
        <p className="text-xs text-muted-foreground">运行停在这里，等你点完才继续。这是你代码里 confirm() 弹出的确认框。</p>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => ask?.answer(false)}>拒绝</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={() => ask?.answer(true)}>同意</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
