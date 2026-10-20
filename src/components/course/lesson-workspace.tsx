'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { BookOpen, CheckCircle2, Clock3, Play, RotateCcw, Square, Terminal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CodeEditor } from './code-editor';
import { RunResults } from './run-results';
import type { Lesson } from '@/lib/course/types';
import type { CheckResult, ExecutionResult, ExecutionSnapshot, TraceEvent, SourceLocation } from '@/lib/execution/types';
import { useModelSettings, ModelModeControl } from './model-settings';
import { startExecution } from '@/lib/execution/client';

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


export function LessonWorkspace({ lesson, footer }: { lesson: Lesson; footer?: ReactNode }) {
  const exercise = lesson.exercise;
  const models = useModelSettings();
  const [code, setCode] = useState(exercise?.starter ?? '');
  const [ready, setReady] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const [mobileTab, setMobileTab] = useState('讲解');
  const [codeTab, setCodeTab] = useState('练习代码');
  const [resultTab, setResultTab] = useState('输出');
  const [busy, setBusy] = useState<ExecutionSnapshot | null>(null);
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [check, setCheck] = useState<{ snapshot: ExecutionSnapshot; status: string; rows: CheckResult[] } | null>(null);
  const [preview, setPreview] = useState(false);
  const [liveEvents, setLiveEvents] = useState<TraceEvent[]>([]);
  const [location, setLocation] = useState<{code:string;source:SourceLocation} | null>(null);
  const active = useRef<{ snapshot: ExecutionSnapshot; stop: () => void; cancelled: boolean } | null>(null);
  useEffect(() => {
    const media = matchMedia('(min-width: 900px)');
    const change = () => setDesktop(media.matches);
    const beforeNavigation = () => { if (active.current) { active.current.cancelled = true; active.current.stop(); } };
    window.addEventListener('course-before-navigation', beforeNavigation);
    window.addEventListener('popstate', beforeNavigation, true);
    change(); media.addEventListener('change', change);
    return () => { window.removeEventListener('course-before-navigation', beforeNavigation); window.removeEventListener('popstate', beforeNavigation, true); media.removeEventListener('change', change); if (active.current) { active.current.cancelled = true; active.current.stop(); } };
  }, []);
  function stop() { if (active.current) { active.current.cancelled = true; active.current.stop(); } }
  function replace(next: string) {
    if (code !== next && code !== exercise?.starter && !window.confirm('这会替换已有改动。确定继续？')) return;
    stop(); setCode(next); setPreview(false);
  }
  async function execute(purpose: 'run' | 'check') {
    if (!exercise || !ready || active.current) return;
    const modelRun = purpose === 'run' ? models.capture(lesson) : { mode: 'simulated' as const };
    const snapshot: ExecutionSnapshot = { id: crypto.randomUUID(), lessonId: lesson.id, lessonVersion: lesson.version, code, purpose, mode: modelRun.mode, model: 'identity' in modelRun ? modelRun.identity : undefined };
    const context = { snapshot, stop: () => {}, cancelled: false };
    active.current = context; setBusy(snapshot); setLiveEvents([]); setLocation(null); setResultTab(purpose === 'run' ? '输出' : '验收');
    if (purpose === 'check') setCheck({ snapshot, status: '检查中', rows: [] });
    try {
      if (purpose === 'run') {
        const run = startExecution({ code: snapshot.code, data: exercise.data, budget: exercise.budget, simulation: exercise.simulation, runId: snapshot.id, mode: snapshot.mode }, { model: 'model' in modelRun ? modelRun.model : undefined, onEvent: event => { if (active.current === context) setLiveEvents(events => [...events, event]); } });
        context.stop = run.stop;
        const output = await run.result;
        if (active.current === context) setResult({ ...output, snapshot });
      } else {
        const rows: CheckResult[] = [];
        for (const rule of exercise.checks) {
          if (context.cancelled) break;
          const run = startExecution({ code: snapshot.code, data: rule.data ?? exercise.data, budget: exercise.budget, simulation: exercise.simulation });
          context.stop = run.stop;
          const output = await run.result;
          rows.push({ id: rule.id, label: rule.label, passed: output.status === 'completed' && JSON.stringify(output.value) === JSON.stringify(rule.expected), actual: output.value, expected: rule.expected, error: output.error });
          if (active.current === context) setCheck({ snapshot, status: output.status === 'stopped' ? '已停止' : output.status === 'failed' || output.status === 'limited' ? '检查异常' : rows.every(r => r.passed) ? '通过' : '未通过', rows: [...rows] });
          if (output.status !== 'completed') break;
        }
      }
    } catch { if (purpose === 'check') setCheck({ snapshot, status: '检查异常', rows: [] }); else setResult({ snapshot, status: 'failed', error: '执行器启动失败，请重试', logs: [], elapsedMs: 0 }); }
    finally { if (active.current === context) { active.current = null; setBusy(null); } }
  }
  return <>
    <div className="mobile-switch"><TabButtons label="课时阅读视图" values={['讲解', '代码与结果']} selected={mobileTab} onSelect={setMobileTab} /></div>
    <article className={`lesson-article ${mobileTab !== '讲解' ? 'mobile-hidden' : ''}`}>
      <div className="eyebrow">第 {lesson.chapterId} 章</div>
      <h1><span>{lesson.id}</span> {lesson.title}</h1>
      <div className="lesson-meta"><span><Clock3 size={14} />约 {lesson.minutes} 分钟</span><span><BookOpen size={14} />{lesson.status === 'published' ? '已上线' : '待上线'}</span></div>
      <div className="lesson-objective"><strong>本节目标</strong><p>{lesson.objective}</p></div>
      <p className="prerequisite">前置知识：{lesson.prerequisites.join('、') || '无'}</p>
      {lesson.sections.map((section, index) => <section key={section.title}><h2><span>{String(index + 1).padStart(2, '0')}</span>{section.title}</h2>{section.paragraphs.map(p => <p key={p}>{p}</p>)}{section.code && <pre><code>{section.code}</code></pre>}</section>)}
      {exercise && <section><h2><CheckCircle2 size={18} />本节完成条件</h2><ul>{exercise.checks.map(rule => <li key={rule.id}>{rule.label}</li>)}</ul><details><summary>查看提示</summary>{exercise.hints.map((hint, index) => <p key={hint}>{index + 1}. {hint}</p>)}</details>{desktop && <><Button variant="outline" onClick={() => setPreview(!preview)}>查看参考实现</Button>{preview && <div className="reference-preview"><p>参考实现预览（尚未替换草稿）</p><pre>{exercise.reference}</pre><Button onClick={() => replace(exercise.reference)}>应用参考实现</Button></div>}</>}</section>}
      {footer}
    </article>
    {exercise && <section className={`practice-panel ${mobileTab !== '代码与结果' ? 'mobile-hidden' : ''}`} aria-label="代码与结果">
      <div className="practice-heading"><span><Terminal size={16} /> 在线实践</span><span className="mode-badge">{exercise.simulation ? '模拟检查与真实验证分别记录' : '模拟数据 · 无模型调用'}</span></div>
      {exercise.simulation && desktop && <ModelModeControl />}
      <TabButtons label="代码与课时数据" values={exercise.data === undefined ? ['练习代码'] : ['练习代码', exercise.dataLabel ?? '课时数据']} selected={codeTab} onSelect={setCodeTab} />
      <div hidden={codeTab !== '练习代码'}>{desktop ? <CodeEditor code={code} onChange={setCode} declarations={exercise.declarations} onReady={setReady} highlight={location?.code === code ? location.source : null} /> : <><div className="mobile-note">手机可阅读代码与示例结果。请在电脑上编辑和实践。</div><pre className="readonly-code">{code}</pre></>}</div>
      {exercise.data !== undefined && codeTab !== '练习代码' && <div className="data-preview"><p>只读预览 · 与执行器使用同一份课时数据</p><pre>{JSON.stringify(exercise.data, null, 2)}</pre></div>}
      {desktop ? <>
        <div className="run-toolbar">{busy ? <Button onClick={stop}><Square size={14} />停止{busy.purpose === 'check' ? '检查' : '运行'}</Button> : <Button disabled={!ready} onClick={() => void execute('run')}><Play size={14} />运行代码</Button>}<Button variant="outline" disabled={!ready || !!busy} title={busy ? '请先停止当前执行' : !ready ? '请等待编辑器就绪' : undefined} onClick={() => void execute('check')}><CheckCircle2 size={14} />检查练习</Button><Button variant="ghost" aria-label="恢复起点" onClick={() => replace(exercise.starter)}><RotateCcw size={14} /></Button></div>
        {!ready && <p className="run-hint">编辑器未就绪，运行与检查暂不可用。</p>}
        {busy && <p className="run-hint" role="status">{busy.purpose === 'check' ? '检查中' : '运行中'} · {busy.code !== code ? '当前运行使用修改前的代码' : '使用启动时的代码快照'}</p>}
        <TabButtons label="执行结果" values={['执行轨迹', '输出', '验收']} selected={resultTab} onSelect={setResultTab} />
        <div className="result-content" aria-live="polite">
          {resultTab === '验收' ? check ? <><div className="result-title"><CheckCircle2 size={17} />{check.snapshot.code !== code ? '结果过期，需重新检查' : busy?.purpose === 'check' ? '检查中' : check.status}</div><p className="result-meta">模拟检查 · 规则 v{exercise.checksVersion} · {check.snapshot.id.slice(0, 8)}</p>{check.rows.map(row => <div className="check-row" key={row.id}><span>{row.passed ? '✓' : '×'} {row.label}</span>{!row.passed && <pre>{row.error ?? `实际：${JSON.stringify(row.actual)}\n预期：${JSON.stringify(row.expected)}`}</pre>}</div>)}</> : <Empty>尚未检查。检查练习会重新执行当前代码。</Empty> : <RunResults result={result} running={busy?.purpose === 'run' ? busy : null} events={liveEvents} code={code} view={resultTab === '执行轨迹' ? '执行轨迹' : '输出'} onLocate={source => setLocation({ code: (busy?.purpose === 'run' ? busy : result?.snapshot)?.code ?? '', source })} />}
        </div>
      </> : <div className="result-content"><h2>示例结果</h2><p>以下为参考实现的示例，不代表手机执行结果。</p><pre>{exercise.sampleOutput}</pre></div>}
    </section>}
  </>;
}
function Empty({ children }: { children: ReactNode }) { return <div className="empty-result"><Terminal size={25} /><p>{children}</p></div>; }
