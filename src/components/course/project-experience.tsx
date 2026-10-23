'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { startExecution } from '@/lib/execution/client';
import type { ProjectSource, SandboxResult, TraceEvent } from '@/lib/execution/types';
import { projectModelBudget } from '@/lib/models/project';
import type { ProjectDraft } from '@/lib/project-course/drafts';
import { createBrowserRecordStorage } from '@/lib/project-course/record-storage';
import { browserPreferenceStore } from '@/lib/project-course/preference-browser';
import { browserReportStore } from '@/lib/project-course/report-browser';
import { browserTaskStore } from '@/lib/project-course/task-browser';
import { createExperienceContext, createExperienceEvaluationStorage, experienceSources, readPersonalProject, type ExperienceStageSource, type PersonalProjectRead } from '@/lib/project-course/experience';
import { CourseLink } from './course-link';
import { useModelSettings } from './model-settings';
import { ProjectModelControls } from './project-model-controls';
import { ProjectConversations } from './project-conversations';
import { ProjectRunControls, ProjectRunOutput } from './project-console';
import { ProjectPreferences } from './project-preferences';
import { ProjectReportControls } from './project-report-controls';
import { ProjectTasks } from './project-tasks';
import { ProjectExport } from './project-export';
import { ProjectEvaluation } from './project-evaluation';

type Snapshot = { label: string; signature: string; project: ProjectSource; input: unknown; mode: 'simulated' | 'real'; model?: { provider: string; model: string } };
function subscribeDesktop(listener: () => void) {
  const query = matchMedia('(min-width: 900px)');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function ProjectExperience({ finalProject, stages }: { finalProject: ProjectSource; stages: readonly ExperienceStageSource[] }) {
  const models = useModelSettings();
  const [context] = useState(() => createExperienceContext());
  const conversations = useSyncExternalStore(context.subscribe, context.getSnapshot, context.getServerSnapshot);
  const [preferences] = useState(() => browserPreferenceStore('experience'));
  const [reports] = useState(() => browserReportStore('experience'));
  const [tasks] = useState(() => browserTaskStore('experience'));
  const [draftStorage] = useState(() => createBrowserRecordStorage());
  const [evaluationStorage] = useState(() => { const storage = createExperienceEvaluationStorage(); return () => storage; });
  const [personal, setPersonal] = useState<PersonalProjectRead | null>(null);
  const [personalDraft, setPersonalDraft] = useState<ProjectDraft>();
  const [reading, setReading] = useState(false);
  const [selection, setSelection] = useState('final');
  const choices = useMemo(() => experienceSources(finalProject, stages, personalDraft), [finalProject, stages, personalDraft]);
  const selected = choices.find(item => item.key === selection) ?? choices[0];
  const selectedStage = stages.find(stage => 'stage:' + stage.id === selected.key);
  const signature = useMemo(() => JSON.stringify(selected.project), [selected.project]);
  const [selectedFile, setSelectedFile] = useState(finalProject.entry);
  const file = Object.hasOwn(selected.project.files, selectedFile) ? selectedFile : selected.project.entry;
  const [input, setInput] = useState('2026-10华东线上销售额');
  const [running, setRunning] = useState(false);
  const [evaluating, setEvaluating] = useState(false), [reviewing, setReviewing] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [notice, setNotice] = useState('');
  const active = useRef<ReturnType<typeof startExecution> | null>(null);
  const busy = useRef(false), mounted = useRef(true);
  const desktop = useSyncExternalStore(subscribeDesktop, () => matchMedia('(min-width: 900px)').matches, () => false);
  const occupied = running || reading || reviewing || evaluating;
  const disabled = !desktop || occupied || !conversations.record;
  const onEvaluationBusy = useCallback((value: boolean) => { busy.current = value; if (mounted.current) setEvaluating(value); }, []);
  const reportIO = useMemo(() => ({ list: () => reports.list(), review: async (...args: Parameters<typeof reports.review>) => {
    if (busy.current) throw new Error('请先等待当前运行或评测结束。');
    busy.current = true; setReviewing(true);
    try { return await reports.review(...args); }
    finally { busy.current = false; if (mounted.current) setReviewing(false); }
  } }), [reports]);
  const taskIO = useMemo(() => ({ list: () => tasks.list(selected.project.id), reports: reportIO }), [tasks, selected.project.id, reportIO]);

  useEffect(() => {
    mounted.current = true;
    context.load();
    const stop = () => active.current?.stop();
    window.addEventListener('course-before-navigation', stop);
    return () => { mounted.current = false; window.removeEventListener('course-before-navigation', stop); stop(); };
  }, [context]);

  async function readMine() {
    if (busy.current) return;
    busy.current = true; setReading(true);
    try {
      const read = await readPersonalProject(draftStorage);
      if (!mounted.current) return;
      setPersonal(read);
      if (read.status === 'ready') { setPersonalDraft(read.draft); setSelection('personal'); }
    } finally { busy.current = false; if (mounted.current) setReading(false); }
  }
  function downloadOriginal() {
    if (personal?.status !== 'failed' || personal.originalRaw === null) return;
    try {
      const url = URL.createObjectURL(new Blob([personal.originalRaw], { type: 'application/json;charset=utf-8' }));
      try { const link = document.createElement('a'); link.href = url; link.download = 'personal-project-original.json'; link.click(); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch { setNotice('原文下载未启动，请重试。'); }
  }
  async function run(command?: unknown): Promise<SandboxResult | undefined> {
    if (busy.current || !desktop || !conversations.record) return;
    busy.current = true; setRunning(true); setResult(null); setEvents([]); setNotice('');
    const model = models.captureProject(), conversation = context.capture();
    const captured: Snapshot = { label: selected.label, signature, project: structuredClone(selected.project), input: structuredClone(command ?? input), mode: model.mode, model: model.identity };
    setSnapshot(captured);
    const task = tasks.handler(captured.project, { mode: captured.mode, model: model.identity ?? null, configured: captured.mode === 'simulated' || !!model.identity });
    try {
      const execution = startExecution({ project: captured.project, input: captured.input, conversation, mode: captured.mode, scenario: 'normal', budget: projectModelBudget }, {
        task, preference: preferences.handler(captured.project.id, conversation.id), report: reports.handler(captured.project), model: model.model,
        onEvent: event => { if (mounted.current) setEvents(current => [...current, event]); },
      });
      active.current = execution;
      const completed = await execution.result;
      if (!mounted.current) return completed;
      setResult(completed);
      if (completed.status === 'completed' && completed.conversation && !context.commit(completed.conversation)) setNotice('会话已切换或更新，本次结果没有写入其它会话。');
      if (command !== undefined && completed.status !== 'completed') throw new Error(completed.error ?? '报告或任务操作未完成。');
      return completed;
    } catch (error) {
      await task.close?.();
      if (mounted.current) setNotice(error instanceof Error ? error.message : '体验运行未完成，请重试。');
      if (command !== undefined) throw error;
    } finally { active.current = null; busy.current = false; if (mounted.current) setRunning(false); }
  }

  return <section className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8" aria-label="业务助理体验">
    <header className="space-y-3"><h1>体验业务助理</h1><p>选择成品或阶段参考，运行同一份 TypeScript 工程。体验区单独保存会话、偏好、报告、任务和评测记录，个人工程与学习记录保持原样。</p></header>
    <div className="flex flex-wrap items-center gap-3">
      <label className="flex min-w-0 max-w-full items-center gap-2"><span className="shrink-0">当前工程</span><select className="min-w-0 max-w-full rounded border bg-background px-3 py-2" aria-label="体验工程版本" disabled={occupied} value={selected.key} onChange={event => { if (!busy.current) { const choice = choices.find(item => item.key === event.target.value); setSelection(event.target.value); if (choice?.input !== undefined) setInput(choice.input); } }}>{choices.map(item => <option key={item.key} value={item.key}>{item.label} · {item.project.version}</option>)}</select></label>
      <Button variant="outline" disabled={occupied} onClick={() => void readMine()}>{reading ? '正在读取个人工程…' : '查看我的工程快照'}</Button>
      <CourseLink href="/project/first-model-request">从第一课开始编写</CourseLink>
      <ProjectExport project={selected.project} label="下载所选工程" />
    </div>
    {personal?.status === 'missing' && <p>{personalDraft ? '当前存储中没有个人工程，仍保留上次读取的只读快照。' : '尚未保存个人工程。第一课会从最小起点开始。'}</p>}
    {personal?.status === 'failed' && <div role="alert"><p>{personal.error}</p>{personal.originalRaw !== null && <Button variant="outline" onClick={downloadOriginal}>导出个人工程原文</Button>}</div>}
    {selected.key === 'personal' && <p>这里运行的是已保存的个人源码快照，体验记录单独保存。课程中的修改保存后可再次读取；继续编辑请回到课程工作区。</p>}
    {selectedStage && <p><CourseLink href={`/project/${selectedStage.id}`}>查看 {selectedStage.stage} 的阶段验收与代码导读</CourseLink></p>}
    <details><summary>查看所选工程源码 · {selected.project.version}</summary><label className="block my-3">文件<select className="ml-2 rounded border bg-background px-2 py-1" aria-label="体验源码文件" value={file} onChange={event => setSelectedFile(event.target.value)}>{Object.keys(selected.project.files).map(path => <option key={path} value={path}>{path}</option>)}</select></label><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded border p-3">{selected.project.files[file]}</pre></details>
    <ProjectModelControls />
    <ProjectConversations state={conversations} disabled={disabled} onCreate={() => { if (!busy.current) context.create(); }} onSelect={id => { if (!busy.current) context.select(id); }} onRetry={context.retry} />
    {!desktop && <p>手机可查看源码和已有记录。请在电脑上运行与操作。</p>}
    {desktop && <ProjectRunControls input={input} onInput={setInput} running={running} disabled={disabled} onRun={() => void run()} onStop={() => active.current?.stop()} />}
    <p className="text-sm text-muted-foreground">下面的操作在所选工程接通对应命令后可用。切换源码会保留体验记录；旧报告和任务仍绑定原源码，请选回对应版本处理。</p>
    <fieldset disabled={disabled} className="min-w-0 space-y-3" aria-label="体验业务操作">
      <details><summary>偏好与历史观察</summary><ProjectPreferences key={selected.key} question={input} disabled={disabled} execute={command => run(command)} /></details>
      <details><summary>报告预览与审批</summary><ProjectReportControls ownerScope key={selected.key} question={input} disabled={disabled} io={reportIO} execute={command => run(command)} /></details>
      <details><summary>业务任务与恢复</summary><ProjectTasks ownerScope key={selected.key} question={input} disabled={disabled} io={taskIO} execute={command => run(command)} /></details>
    </fieldset>
    <details><summary>工程评测与版本比较</summary><p>所选工程接通评测命令后，可与基准源码运行同一组样本。评测固定使用模拟响应，记录单独保存在体验区。</p><ProjectEvaluation project={selected.project} checkpoints={choices.map(choice => ({ id: choice.key, label: choice.label, draft: { project: choice.project } }))} disabled={!desktop || occupied} onBusy={onEvaluationBusy} storage={evaluationStorage} /></details>
    {notice && <p role="status">{notice}</p>}
    <section aria-live="polite"><h2>运行结果</h2>
      {snapshot && <p>{snapshot.label} · {snapshot.project.version} · {snapshot.mode === 'real' ? `真实模式 · ${snapshot.model?.provider ?? '未配置'} / ${snapshot.model?.model ?? '未配置'}` : '模拟响应'} · 输入：{typeof snapshot.input === 'string' ? snapshot.input : JSON.stringify(snapshot.input)}</p>}
      {snapshot && snapshot.signature !== signature && <p>当前选择已变化，以下结果仍来自上次运行的源码。</p>}
      <ProjectRunOutput result={result} events={events} running={running}>{events.length > 0 && <details><summary>完整执行轨迹</summary><ol>{events.map(event => <li key={event.id}><details><summary>{event.sequence}. {event.label}</summary><pre className="whitespace-pre-wrap break-all">{JSON.stringify(event, null, 2)}</pre></details></li>)}</ol></details>}</ProjectRunOutput>
    </section>
  </section>;
}
