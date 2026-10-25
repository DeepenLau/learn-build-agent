'use client';

import { CodeSnippet } from './code-snippet';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { BookOpen, CheckCircle2, Clock3, Play, RotateCcw, Square, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLessonDraft } from './use-lesson-draft';
import { DraftControls } from './draft-controls';
import { LessonCompletion, useRememberLesson } from './learning-progress';
import { CodeEditor } from './code-editor';
import { RunResults } from './run-results';
import type { Lesson } from '@/lib/course/types';
import type { ExecutionResult, SourceLocation, ExecutionSnapshot, TraceEvent } from '@/lib/execution/types';
import { useModelSettings, ModelModeControl } from './model-settings';
import { startExecution } from '@/lib/execution/client';
import { runExerciseChecks } from '@/lib/execution/check';
import { ExerciseFeedback, ExerciseHelp, type CheckSession } from './exercise-feedback';
import { cn } from '@/lib/utils';
import { CoursePanel, CourseResizeHandle, PracticePanels } from './course-panels';
import { AgentDemo } from './agent-demo';
import { AgentDemoSource } from './agent-demo-source';
import type { DemoSource } from '@/lib/agent-demo/sources';

export function TabButtons({ label, values, selected, onSelect }: { label: string; values: string[]; selected: string; onSelect: (value: string) => void }) {
  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? values.length - 1 : (values.indexOf(selected) + (event.key === 'ArrowRight' ? 1 : -1) + values.length) % values.length;
    onSelect(values[index]);
    (event.currentTarget.children[index] as HTMLButtonElement).focus();
  }
  return <div className="course-tabs" role="tablist" aria-label={label} onKeyDown={key}>{values.map(value => <button type="button" role="tab" aria-selected={selected === value} tabIndex={selected === value ? 0 : -1} key={value} onClick={() => onSelect(value)}>{value}</button>)}</div>;
}


export function LessonWorkspace({ lesson, demoSources, chapterContext, footer }: { lesson: Lesson; demoSources?: DemoSource[]; chapterContext?: ReactNode; footer?: ReactNode }) {
  const exercise = lesson.exercise;
  const hasDemo = lesson.id === '0.1';
  const practiceTab = hasDemo ? '在线实践' : '代码与结果';
  const models = useModelSettings();
  const draft = useLessonDraft(lesson);
  const code = draft.code;
  useRememberLesson(lesson.id);
  const [ready, setReady] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [mobileTab, setMobileTab] = useState(hasDemo ? '在线实践' : '讲解');
  const [codeTab, setCodeTab] = useState(hasDemo ? '成品体验' : '练习代码');
  const demoActive = hasDemo && codeTab === '成品体验';
  const sourceActive = hasDemo && codeTab === '成品代码';
  const practiceActive = !demoActive && !sourceActive;
  const [resultTab, setResultTab] = useState('输出');
  const [busy, setBusy] = useState<ExecutionSnapshot | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [check, setCheck] = useState<CheckSession | null>(null);
  const [revision, setRevision] = useState(0);
  const [checkLocation, setCheckLocation] = useState<SourceLocation | null>(null);
  const [preview, setPreview] = useState(false);
  const [liveEvents, setLiveEvents] = useState<TraceEvent[]>([]);
  const [location, setLocation] = useState<{code:string;source:SourceLocation} | null>(null);
  const checkStale = !!check && (check.revision !== revision || check.snapshot.lessonVersion !== lesson.version || check.report.exerciseVersion !== exercise?.version || check.report.checksVersion !== exercise?.checksVersion);
  const active = useRef<{ snapshot: ExecutionSnapshot; stop: () => void; cancelled: boolean } | null>(null);
  useEffect(() => {
    const media = matchMedia('(min-width: 900px)');
    const change = () => setDesktop(media.matches);
    const beforeNavigation = () => { if (active.current) { active.current.cancelled = true; active.current.stop(); } };
    window.addEventListener('course-before-navigation', beforeNavigation);
    change(); media.addEventListener('change', change);
    return () => { window.removeEventListener('course-before-navigation', beforeNavigation); media.removeEventListener('change', change); if (active.current) { active.current.cancelled = true; active.current.stop(); } };
  }, []);
  function editCode(next: string) { setRevision(value => value + 1); setCheckLocation(null); setLocation(null); draft.edit(next); }
  function stop() { if (active.current) { active.current.cancelled = true; active.current.stop(); } }
  function replace(next: string) {
    if (!draft.versionChanged && code !== next && code !== exercise?.starter && !window.confirm('这会替换已有改动。确定继续？')) return;
    if (!draft.replace(next)) return;
    stop(); setRevision(value => value + 1); setCheckLocation(null); setLocation(null); setPreview(false);
  }
  async function execute(purpose: 'run' | 'check') {
    if (!exercise || !draft.loaded || !ready || active.current) return;
    const modelRun = purpose === 'run' ? models.capture(lesson) : { mode: 'simulated' as const };
    const snapshot: ExecutionSnapshot = { id: crypto.randomUUID(), lessonId: lesson.id, lessonVersion: lesson.version, code, purpose, mode: modelRun.mode, model: 'identity' in modelRun ? modelRun.identity : undefined };
    const context = { snapshot, stop: () => {}, cancelled: false };
    active.current = context; setBusy(snapshot); setLiveEvents([]); setLocation(null); setCheckLocation(null); setResultTab(purpose === 'run' ? '输出' : '验收');
    const checkRevision = revision;
    try {
      if (purpose === 'run') {
        const run = startExecution({ code: snapshot.code, data: exercise.data, budget: exercise.budget, simulation: exercise.simulation, runId: snapshot.id, mode: snapshot.mode }, { model: 'model' in modelRun ? modelRun.model : undefined, onEvent: event => { if (active.current === context) setLiveEvents(events => [...events, event]); } });
        context.stop = run.stop;
        const output = await run.result;
        if (active.current === context) setResult({ ...output, snapshot });
      } else {
        const report = await runExerciseChecks(exercise, snapshot.code, {
          isCancelled: () => context.cancelled,
          onProgress: report => { if (active.current === context) setCheck({ snapshot, revision: checkRevision, report }); },
          execute: request => {
            const run = startExecution(request);
            context.stop = run.stop;
            return run.result;
          },
        });
        if (active.current === context) setCheck({ snapshot, revision: checkRevision, report });
      }
    } catch { if (active.current !== context) return; if (purpose === 'check') setCheck({ snapshot, revision: checkRevision, report: { code: snapshot.code, exerciseVersion: exercise.version, checksVersion: exercise.checksVersion, mode: 'simulated', status: 'error', rows: [], message: '检查执行器启动失败，请重试。' } }); else setResult({ snapshot, status: 'failed', error: '执行器启动失败，请重试', logs: [], elapsedMs: 0 }); }
    finally { if (active.current === context) { active.current = null; setBusy(null); } }
  }
  return <>
    <div className="mobile-switch"><TabButtons label="课时阅读视图" values={['讲解', practiceTab]} selected={mobileTab} onSelect={setMobileTab} /></div>
    <CoursePanel id={`${lesson.id}-lesson`} kind="lesson" hiddenOnMobile={mobileTab !== '讲解'}>
    <article className={cn('lesson-article', mobileTab !== '讲解' && 'mobile-hidden')} id="course-content" tabIndex={-1}>
      <div className="eyebrow">第 {lesson.chapterId} 章</div>
      <h1><span>{lesson.id}</span> {lesson.title}</h1>
      <div className="lesson-meta"><span><Clock3 size={14} />约 {lesson.minutes} 分钟</span><span><BookOpen size={14} />{lesson.status === 'published' ? '已上线' : '待上线'}</span></div>
      <div className="lesson-objective"><strong>本节目标</strong><p>{lesson.objective}</p></div>
      <p className="prerequisite">前置知识：{lesson.prerequisites.join('、') || '无'}</p>
      {chapterContext}
      {lesson.sections.map((section, index) => <section key={section.title}><h2><span>{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>{section.paragraphs.map(p => <p key={p}>{p.split(/(\*\*[^*]+\*\*)/g).map((part, index) => part.startsWith('**') && part.endsWith('**') ? <strong className="lesson-keypoint" key={index}><span className="lesson-keypoint-start">{part.slice(2, -2).slice(0, 3)}</span>{part.slice(2, -2).slice(3)}</strong> : part)}</p>)}{section.code && <pre><CodeSnippet code={section.code} /></pre>}</section>)}
      {exercise && <ExerciseHelp exercise={exercise} desktop={desktop} preview={preview} onPreview={() => setPreview(!preview)} onApply={() => replace(exercise.reference)} />}
      <div className="lesson-footer"><LessonCompletion lessonId={lesson.id} />{footer}</div>
    </article>
    </CoursePanel>
    {exercise && <><CourseResizeHandle label="调整正文与练习宽度" /><CoursePanel id={`${lesson.id}-practice`} kind="practice" hiddenOnMobile={mobileTab !== practiceTab}>
    <section className={cn('practice-panel', hasDemo && 'has-agent-demo', demoActive && 'showing-agent-demo', sourceActive && 'showing-demo-source', mobileTab !== practiceTab && 'mobile-hidden')} aria-label="代码与结果">
      <div className="practice-settings">
      <div className="practice-heading"><span><Terminal size={16} /> 在线实践</span><span className="mode-badge">{exercise.simulation ? '模拟检查与真实验证分别记录' : '模拟数据 · 无模型调用'}</span></div>
      {practiceActive && exercise.simulation && desktop && <ModelModeControl />}
      {practiceActive && <DraftControls draft={draft} lesson={lesson} desktop={desktop} onMigrate={() => replace(exercise.starter)} />}
      </div>
      {hasDemo && <TabButtons label="实践内容" values={['成品体验', '成品代码', '练习代码', '课程数据']} selected={codeTab} onSelect={setCodeTab} />}
      {hasDemo && <div className="agent-demo-view" hidden={!demoActive}><AgentDemo lesson={lesson} onViewCode={() => setCodeTab('成品代码')} /></div>}
      {hasDemo && demoSources?.length ? <div className="agent-demo-source-view" hidden={!sourceActive}><AgentDemoSource sources={demoSources} /></div> : null}
      <div className="practice-exercise-area" hidden={!practiceActive}>
      <PracticePanels lessonId={lesson.id} active={practiceActive} editor={<>
      {!hasDemo && <TabButtons label="代码与课时数据" values={exercise.data === undefined ? ['练习代码'] : ['练习代码', exercise.dataLabel ?? '课时数据']} selected={codeTab} onSelect={setCodeTab} />}
      <div className="practice-code-viewport" hidden={codeTab !== '练习代码'}>{!draft.loaded ? <div className="editor-loading">正在读回本课草稿…</div> : desktop ? <CodeEditor code={code} onChange={editCode} declarations={exercise.declarations} onReady={setReady} highlight={(checkStale ? null : checkLocation) ?? (location?.code === code ? location.source : null)} /> : <><div className="mobile-note">手机可阅读代码与示例结果。请在电脑上编辑和实践。</div><pre className="readonly-code">{code}</pre></>}</div>
      {exercise.data !== undefined && codeTab !== '练习代码' && <div className="data-preview"><p>只读预览 · 与执行器使用同一份课时数据</p><pre>{JSON.stringify(exercise.data, null, 2)}</pre></div>}
      {desktop ? <>
        <div className="run-toolbar">{busy ? <Button onClick={stop}><Square size={14} />停止{busy.purpose === 'check' ? '检查' : '运行'}</Button> : <Button disabled={!ready || !draft.loaded} onClick={() => void execute('run')}><Play size={14} />运行代码</Button>}<Button variant="outline" disabled={!ready || !draft.loaded || !!busy} title={busy ? '请先停止当前执行' : !ready ? '请等待编辑器就绪' : undefined} onClick={() => void execute('check')}><CheckCircle2 size={14} />检查练习</Button><Button variant="ghost" aria-label="恢复起点" onClick={() => replace(exercise.starter)}><RotateCcw size={14} /></Button></div>
        {!ready && <p className="run-hint">编辑器未就绪，运行与检查暂不可用。</p>}
        {checkLocation && !checkStale && <p className="run-hint">检查位置：第 {checkLocation.line} 行（当前代码快照）</p>}
        {busy && <p className="run-hint" role="status">{busy.purpose === 'check' ? '检查中' : '运行中'} · {busy.code !== code ? '当前运行使用修改前的代码' : '使用启动时的代码快照'}；请先停止当前执行再启动其他运行或检查。</p>}
      </> : null}
      </>} results={desktop ? <>
        <TabButtons label="执行结果" values={['执行轨迹', '输出', '验收']} selected={resultTab} onSelect={setResultTab} />
        <div className="result-content" aria-live="polite">
          {resultTab === '验收' ? <ExerciseFeedback session={check} stale={checkStale} onLocate={source => { setCodeTab('练习代码'); setCheckLocation(source); }} /> : <RunResults result={result} running={busy?.purpose === 'run' ? busy : null} events={liveEvents} code={code} view={resultTab === '执行轨迹' ? '执行轨迹' : '输出'} onLocate={source => { setCheckLocation(null); setCodeTab('练习代码'); setLocation({ code: (busy?.purpose === 'run' ? busy : result?.snapshot)?.code ?? '', source }); }} />}
        </div>
      </> : <div className="result-content"><h2>示例结果</h2><p>以下为参考实现的示例，不代表手机执行结果。</p><pre>{exercise.sampleOutput}</pre></div>} />
    </div>
    </section>
    {!desktop && mobileTab === practiceTab && <div className="mobile-lesson-footer"><LessonCompletion lessonId={lesson.id} />{footer}</div>}
    </CoursePanel></>}
  </>;
}
