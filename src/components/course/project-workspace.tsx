'use client';
import {ProjectCircuitScenario} from './project-circuit-scenario';
import {ProjectRetryScenario} from './project-retry-scenario';
import {browserTaskStore,temporaryTaskStore} from '../../lib/project-course/task-browser';
import {ProjectEvaluation} from './project-evaluation';
import { ProjectHostileScenario } from './project-hostile-scenario';
import { ProjectGraduationScenario } from './project-graduation-scenario';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { ChevronRight, FileCode2 } from 'lucide-react';
import { startExecution } from '@/lib/execution/client';
import type { ProjectScenario, ProjectSource, SandboxResult, SourceLocation, TraceEvent } from '@/lib/execution/types';
import { zodDeclarations } from '@/lib/execution/generated/zod-declarations';
import { minimalProject } from '@/lib/project-course/minimal';
import { CodeEditor } from './code-editor';
import { CoursePanel, CourseResizeHandle, PracticePanels } from './course-panels';
import { ProjectGuide } from './project-guide';
import type {ProjectNavigationItem} from '@/lib/project-course/navigation';
import {ProjectLessonNavigation} from './project-lesson-navigation';
import { locateReference, projectRunInput, type ProjectLesson } from '@/lib/project-course/guide';
import { projectLessons } from '@/lib/project-course/lessons';
import { runProjectChecks } from '@/lib/project-course/guide-checks';
import type { CheckReport, CheckRow } from '@/lib/execution/check';
import { projectCheckIsCurrent } from '@/lib/project-course/progress';
import { ProjectLearningRecord, useProjectProgress } from './project-progress';
import { ProjectSourceSnapshot } from './project-source-snapshot';
import { ProjectExport } from './project-export';
import { useProjectConversations } from './project-context-provider';
import { ProjectConversations } from './project-conversations';
import { ProjectRunControls, ProjectRunOutput } from './project-console';
import { ProjectLoopScenario } from './project-loop-scenario';
import { ProjectStreamScenario } from './project-stream-scenario';
import { useProjectDraft } from './project-draft-provider';
import { ProjectDraftControls } from './project-draft-controls';
import { useModelSettings } from './model-settings';
import { ProjectModelControls } from './project-model-controls';
import { ProjectModelScenario } from './project-model-scenario';
import { projectModelBudget } from '@/lib/models/project';
import type { ModelSource } from '@/lib/models/sources';
import { ProjectMcpSources } from './project-mcp-sources';
import { ProjectQueryScenario } from './project-query-scenario';
import { ProjectMcpScenario } from './project-mcp-scenario';
import type { McpSource } from '@/lib/mcp/sources';
import { ProjectModelSources } from './project-model-sources';
import {ProjectTasks,type TaskControlsIO} from './project-tasks';
import { ProjectRepairScenario } from './project-repair-scenario';
import { ProjectAnalysisScenario } from './project-analysis-scenario';
import { ProjectPreferences } from './project-preferences';
import { browserPreferenceStore, temporaryPreferenceStore } from '@/lib/project-course/preference-browser';
import { ProjectReportScenario } from './project-report-scenario';
import { ProjectReportControls } from './project-report-controls';
import { browserReportStore } from '@/lib/project-course/report-browser';
const reportIO = {list:()=>browserReportStore().list(), review:(...args:Parameters<ReturnType<typeof browserReportStore>['review']>)=>browserReportStore().review(...args)};

function subscribe(callback: () => void) {
  const query = matchMedia('(min-width: 900px)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

export function ProjectWorkspace({ navigation = [], lesson, modelSources, mcpSources }: { navigation?: ProjectNavigationItem[]; lesson?: ProjectLesson; modelSources?: ModelSource[]; mcpSources?: McpSource[] }) {
  const models = useModelSettings();
  const conversations = useProjectConversations();
  const [sessionNotice, setSessionNotice] = useState('');
  const workspaceId = lesson ? `project-${lesson.id}` : 'project-minimal';
  const progress = useProjectProgress();
  const initial = lesson?.starter ?? minimalProject;
  const draft = useProjectDraft({ lessonId: lesson?.id ?? 'minimal', stage: lesson?.stage ?? 'S1', kind: 'starter', project: initial });
  const project = draft.record?.current.project ?? initial;
  const revision = draft.record?.current.revision ?? 0;
  const taskIO=useMemo<TaskControlsIO>(()=>({list:()=>browserTaskStore().list(project.id),reports:reportIO}),[project.id]);
  const [selectedFile, setFile] = useState(initial.entry);
  const file = Object.hasOwn(project.files, selectedFile) ? selectedFile : project.entry;
  const [ready, setReady] = useState(false);
  const input = draft.record ? projectRunInput(draft.record.current, projectLessons) : '';
  const inputLesson = projectLessons.find(item => item.id === draft.record?.current.base.lessonId);
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [snapshot, setSnapshot] = useState<{ id: string; project: ProjectSource; revision: number; input: string; command?:unknown; scenario: ProjectScenario; mode: 'simulated' | 'real'; model?: { provider: 'openai' | 'deepseek'; model: string }; kind: 'current' | 'reference' } | null>(null);
  const [location, setLocation] = useState<SourceLocation | null>(null);
  const [guideLocation, setGuideLocation] = useState<SourceLocation | null>(null);
  const [guideMessage, setGuideMessage] = useState('');
  const [localReport, setLocalReport] = useState<CheckReport | null>(null);
  const checks = localReport ?? (lesson ? progress.record.checks[lesson.id] : undefined) ?? null;
  const [checkSource, setCheckSource] = useState<{ project: ProjectSource; source: SourceLocation } | null>(null);
  const [checkpointMessage, setCheckpointMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const [evaluating,setEvaluating]=useState(false);
  const batch = useRef<AbortController | null>(null);
  const active = useRef<ReturnType<typeof startExecution> | null>(null);
  const resultsPane = useRef<HTMLDivElement>(null);
  const desktop = useSyncExternalStore(subscribe, () => matchMedia('(min-width: 900px)').matches, () => false);
  useEffect(() => {
    const stop = () => { batch.current?.abort(); active.current?.stop(); };
    window.addEventListener('course-before-navigation', stop);
    return () => { window.removeEventListener('course-before-navigation', stop); stop(); };
  }, []);
  const checkStale = !!checks && !!lesson && (!draft.record || !progress.loaded || !projectCheckIsCurrent(checks, lesson, { project, revision }));
  const stale = !!snapshot && (snapshot.kind === 'reference' || snapshot.revision !== revision || snapshot.input !== input || snapshot.mode === 'simulated' && snapshot.scenario !== scenario);
  const snapshotCode = stale && location?.file ? snapshot?.project.files[location.file] : undefined;
  function locate(source: SourceLocation) {
    if (!source.file || !snapshot || !Object.hasOwn(snapshot.project.files, source.file)) return;
    setFile(source.file); setLocation(source); setGuideLocation(null); setGuideMessage('');
  }
  const files = useMemo(() => Object.fromEntries(Object.entries(project.files).map(([path, content]) => [`file:///project/${project.id}/${path}`, content])), [project.id, project.files]);
  async function run(reference?: ProjectSource, command?:unknown) {
    if (evaluating || active.current || batch.current || !draft.record || (!conversations.record && !command)) return;
    const conversation = reference ? { id: 'reference', revision: 0, state: null } : conversations.record ? conversations.store.capture() : undefined;
    setSessionNotice('');
    resultsPane.current?.scrollTo({ top: 0 });
    const modelRun = models.captureProject();
    const captured = { mode: modelRun.mode, model: modelRun.identity, id: crypto.randomUUID(), project: structuredClone(reference ?? project), revision, input: reference ? lesson?.input ?? input : input, ...(command===undefined?{}:{command:structuredClone(command)}), scenario: modelRun.mode === 'simulated' ? scenario : 'normal' as const, kind: reference ? 'reference' as const : 'current' as const };
    setResult(null); setEvents([]); setRunning(true); setSnapshot(captured); setLocation(null); setCheckSource(null); setGuideLocation(null); setGuideMessage('');
    const execution = startExecution({ project: captured.project, runId: captured.id, input: captured.command ?? captured.input, conversation, scenario: captured.scenario, budget: projectModelBudget, mode: captured.mode }, { task:(reference?temporaryTaskStore():browserTaskStore()).handler(captured.project,{mode:captured.mode,model:captured.model??null,configured:captured.mode==='simulated'||!!captured.model}), preference:(reference?temporaryPreferenceStore():browserPreferenceStore()).handler(captured.project.id,conversation?.id??'temporary'), report:browserReportStore().handler(captured.project), model: modelRun.model, onEvent: event => setEvents(current => [...current, event]) });
    active.current = execution;
    try {
      const completed = await execution.result;
      setResult(completed);
      if(command && completed.status!=='completed')throw new Error(completed.error??'report_failed');
      if (!reference && completed.status === 'completed' && completed.conversation) {
        if (!conversations.store.commit(completed.conversation)) setSessionNotice('会话已切换或更新，本次结果没有写入其它会话。');
      } else if (!command && !reference && completed.status === 'completed') setSessionNotice('本次工程尚未保存完整对话轮；会话内容未变。');
      return completed;
    }
    finally { active.current = null; setRunning(false); }
  }
  function openGuide(file: string, snippet: string) {
    const source = locateReference(project, file, snippet);
    if (Object.hasOwn(project.files, file)) setFile(file);
    setLocation(null); setGuideLocation(source ?? null);
    setGuideMessage(source ? `已定位当前工程 ${file} 第 ${source.line} 行。` : '当前工程的写法不同，无法精确定位；参考片段和完整文件仍保留在导读中。');
  }
  function locateCheck(row: CheckRow) {
    if (!row.source?.file || !checks?.snapshot || !Object.hasOwn(checks.snapshot.project.files, row.source.file)) return;
    setFile(row.source.file); setLocation(null); setGuideMessage('');
    if (checkStale) { setCheckSource({ project: checks.snapshot.project, source: row.source }); setGuideLocation(null); }
    else { setCheckSource(null); setGuideLocation(row.source); }
  }
  async function check() {
    const current = draft.store.getSnapshot().record?.current;
    if (!lesson || active.current || batch.current || !current) return;
    const controller = new AbortController(); batch.current = controller;
    setChecking(true); setLocalReport(null); setCheckpointMessage(''); setCheckSource(null);
    try {
      await progress.store.load();
      const report = await runProjectChecks(lesson, current, {
        signal: controller.signal,
        onProgress: report => setLocalReport(report),
        execute: async (request, options) => {
          const execution = startExecution(request, options); active.current = execution;
          try { return await execution.result; } finally { active.current = null; }
        },
      });
      setLocalReport(report); await progress.store.recordCheck(report);
      const latest = draft.store.getSnapshot().record?.current;
      if (report.status === 'passed' && latest && projectCheckIsCurrent(report, lesson, latest)) {
        const saved = await draft.store.saveCheckpoint(`${lesson.title} · 通过规则 ${report.checksVersion}`, lesson.id);
        setCheckpointMessage(saved ? '本次通过的工程已保存为代码检查点，阅读标记保持不变。' : '本次检查通过，但代码检查点保存失败；报告仍保留，请导出当前工程备份。');
      }
    } finally { if (batch.current === controller) { batch.current = null; setChecking(false); } }
  }
  return <>
    <CoursePanel id={`${workspaceId}-lesson`} kind="lesson"><article className="lesson-article" id="course-content">
      <ProjectLessonNavigation items={navigation} currentId={lesson?.id}/>
      <p className="text-sm text-muted-foreground">页面沿用你上次编辑的工程与运行输入。导读中的“起点”指本课参考起点，可在下方“工程草稿与检查点”中对照，或保留当前工程后切换。</p>
      {lesson ? <ProjectGuide lesson={lesson} onLocate={openGuide} onCheck={() => void check()} onReference={() => void run(lesson.reference)} checks={checks} checking={checking} disabled={!desktop || !ready || !progress.loaded || running || checking || evaluating} stale={checkStale} onCheckLocate={locateCheck} /> : <><h1>运行一个多文件工程</h1><p>先运行代码，观察输出。再打开 <code>src/greeting.ts</code>，把「你好」改成「欢迎」，重新运行。入口文件会导入你的修改。</p><section><p>界面和隔离执行器已经提供，本次只改问候函数。工程尚未调用模型；下一课会接通模型请求。</p></section></>}
      {modelSources && <ProjectModelSources sources={modelSources} />}
      {mcpSources && <ProjectMcpSources sources={mcpSources} http={lesson?.mcpHttp} />}
      {checkpointMessage && <p role="status">{checkpointMessage}</p>}
      {lesson && <ProjectLearningRecord lesson={lesson} />}
      <ProjectDraftControls draft={draft} lesson={lesson} editable={desktop && !running && !checking && !evaluating} onSwitch={() => { setFile(draft.store.getSnapshot().record!.current.project.entry); setLocation(null); setGuideLocation(null); setGuideMessage(''); setLocalReport(null); setCheckSource(null); setCheckpointMessage(''); }} />
      <details><summary>工程评测与版本比较</summary><p>当前源码接通评测命令后，可与代码检查点运行同一组样本。回看其它课时仍可使用。</p><ProjectEvaluation project={project} checkpoints={draft.record?.checkpoints??[]} disabled={!desktop||running||checking||!ready||evaluating} onBusy={setEvaluating} /></details>
    </article></CoursePanel>
    <CourseResizeHandle label="调整导读与工程宽度" />
    <CoursePanel id={`${workspaceId}-practice`} kind="practice"><section className="practice-panel">
    <header className="practice-heading project-practice-heading">
      <div className="project-practice-title"><h2>代码与运行结果</h2><span role="status">{draft.status === 'saved' ? '已保存' : draft.status === 'saving' ? '正在保存' : draft.status === 'loading' ? '读取中' : '未保存'}</span></div>
      <details className="project-workspace-settings">
        <summary>{models.mode === 'real' ? '真实调用' : '模拟响应'} · 工程设置</summary>
        <div className="project-workspace-settings-content">
          <p className="text-sm text-muted-foreground">我的工程 · {project.version} · 修订 {revision}</p>
          <ProjectModelControls /><ProjectExport project={project} />
          <ProjectConversations state={conversations} disabled={!desktop || running || checking || evaluating} onCreate={() => { if (conversations.store.create()) { setResult(null); setEvents([]); setSnapshot(null); setSessionNotice(''); } }} onSelect={id => { if (conversations.store.select(id)) { setResult(null); setEvents([]); setSnapshot(null); setSessionNotice(''); } }} onRetry={conversations.store.retry} />
        </div>
      </details>
    </header>
    {conversations.status === 'memory' && <p role="alert" className="px-4 text-sm">会话尚未保存，请展开工程设置备份或重试。{conversations.error}</p>}
    {sessionNotice && <p role="status" className="px-4 text-sm">{sessionNotice}</p>}
    <label className="practice-settings flex items-center gap-3 px-4">当前文件<select className="rounded border bg-background px-3 py-2" aria-label="工程文件" value={file} onChange={event => { setFile(event.target.value); setLocation(null); setGuideLocation(null); setCheckSource(null); setGuideMessage(''); }}>{Object.keys(project.files).map(path => <option key={path}>{path}</option>)}</select></label>
    {lesson?.modelErrors && models.mode === 'simulated' && <div className="practice-settings px-4"><ProjectModelScenario value={scenario} onChange={setScenario} /></div>}
    {lesson?.queryCache && <p className="practice-settings px-4">带“实验 ”前缀的输入运行已提供观察脚本；读取与等待在当前代码中执行，没有连接数据库。普通问题仍经过模型与同一查询工具。</p>}
    {lesson?.queryCache && models.mode === 'simulated' && <div className="practice-settings px-4"><ProjectQueryScenario value={scenario} onChange={setScenario} /></div>}
    {lesson?.mcp && <p className="practice-settings px-4">网页 MCP：SDK 内存协议模拟。{lesson.mcpHttp ? '下载工程按 mcp-transport.ts 选择实际 HTTP 或 stdio 服务，运行同一查询。' : '下载工程通过实际 stdio 服务运行同一查询。'}</p>}
    {lesson?.streaming && !lesson?.modelErrors && models.mode === 'simulated' && <div className="practice-settings px-4">{lesson.check.startsWith('graduation-') ? <ProjectGraduationScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('circuit-') ? <ProjectCircuitScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('retry-') ? <ProjectRetryScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('repair-') ? <ProjectRepairScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('hostile-') ? <ProjectHostileScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('analysis-') ? <ProjectAnalysisScenario value={scenario} onChange={setScenario} /> : lesson.check.startsWith('report-') ? <ProjectReportScenario value={scenario} onChange={setScenario} /> : lesson.mcp ? <ProjectMcpScenario value={scenario} onChange={setScenario} http={lesson.mcpHttp} /> : (lesson.check.startsWith('loop-') || lesson.check.startsWith('sales-')) ? <ProjectLoopScenario value={scenario} onChange={setScenario} /> : <ProjectStreamScenario value={scenario} onChange={setScenario} />}</div>}
    {guideMessage && <p role="status" className="px-4 text-sm text-muted-foreground">{guideMessage}</p>}
      <PracticePanels lessonId={workspaceId} editor={<>
        <div className="practice-code-viewport">{!draft.record ? <p className="editor-loading">正在读取工程草稿…</p> : desktop ? checkSource ? <ProjectSourceSnapshot code={checkSource.project.files[checkSource.source.file!]} source={checkSource.source} onReturn={() => setCheckSource(null)} /> : snapshotCode !== undefined && location ? <ProjectSourceSnapshot code={snapshotCode} source={location} onReturn={() => setLocation(null)} /> : <CodeEditor declarations={zodDeclarations} highlight={guideLocation?.file === file ? guideLocation : location?.file === file && !stale ? location : null} code={project.files[file]} filePath={`file:///project/${project.id}/${file}`} files={files} onChange={code => { setLocation(null); setGuideLocation(null); setCheckSource(null); setGuideMessage(''); draft.store.edit(file, code); }} onReady={setReady} /> : <><p className="mobile-note">手机可阅读源码。请在电脑上编辑和运行。</p><pre className="readonly-code">{project.files[file]}</pre></>}</div>
        {desktop && draft.record && <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-1 border-t px-4 py-1 text-xs text-muted-foreground" aria-label="工程输入说明">
            <span>{inputLesson && inputLesson.id !== lesson?.id ? `工程沿用「${inputLesson.title}」，输入随工程保存。` : '输入随工程保存，切换课时继续使用。'}</span>
            {lesson && <Button size="xs" variant="ghost" disabled={running || checking || evaluating || input === lesson.input} onClick={() => draft.store.editInput(lesson.input)}>使用本课示例输入</Button>}
          </div>
          <ProjectRunControls input={input} onInput={value => draft.store.editInput(value)} running={running || checking} disabled={!ready || !conversations.record || evaluating} onRun={() => void run()} onStop={() => { batch.current?.abort(); active.current?.stop(); }} />
        </>}
      </>} results={<div ref={resultsPane} className="result-content project-result-content" aria-live="polite">
        <div className="project-result-heading"><h2>运行结果</h2>{snapshot && <span className="project-result-mode">{snapshot.mode === 'real' ? '真实调用' : '模拟响应'}</span>}</div>

        {snapshot?.kind === 'reference' ? <p className="stale-result">参考工程使用临时会话与临时偏好，不读取或更新个人记录；你的工程文件未被替换。</p> : stale && <p className="stale-result">结果已过期：工程、输入或场景已修改，以下结果来自启动时的版本。</p>}
        {!desktop ? <><p>参考工程的示例结果，未在手机执行。</p><pre>{typeof lesson?.sampleOutput === 'string' ? lesson.sampleOutput : JSON.stringify(lesson?.sampleOutput ?? { message: '你好，学习者。' }, null, 2)}</pre></> : <>
          <ProjectRunOutput result={result} events={events} running={running}>
          {result?.source?.file && <Button variant="outline" onClick={() => locate(result.source!)}>定位错误：{result.source.file}:{result.source.line}:{result.source.column}</Button>}
          {events.length > 0 && <details key={snapshot?.id} className="project-trace">
            <summary><ChevronRight size={16} aria-hidden="true" /><span>执行轨迹</span><span className="project-trace-count">{events.length} 条记录</span></summary>
            <ol>{events.map(event => <li key={event.id} data-kind={event.kind}>
              <details className="project-trace-event">
                <summary><ChevronRight size={14} aria-hidden="true" /><span className="project-trace-number">{event.sequence}</span><span>{event.label}</span><time title="从本次运行开始计时">+{event.elapsedMs.toLocaleString()} ms</time></summary>
                <div className="project-trace-payload">
                  {event.input !== undefined && <><h4>输入 / 参数</h4><pre>{JSON.stringify(event.input, null, 2)}</pre></>}
                  {event.output !== undefined && <><h4>返回内容</h4><pre>{JSON.stringify(event.output, null, 2)}</pre></>}
                  {event.error && <p className="error-message">{event.error}</p>}
                </div>
              </details>
              {event.source?.file && <Button className="project-trace-source" variant="ghost" size="sm" aria-label={`定位 ${event.source.file}:${event.source.line}:${event.source.column}`} onClick={() => locate(event.source!)}><FileCode2 size={14} aria-hidden="true" /><span>{event.source.file}:{event.source.line}:{event.source.column}</span></Button>}
            </li>)}</ol>
          </details>}
          {snapshot && <details className="project-run-info"><summary>运行信息</summary><dl>
            <dt>运行模式</dt><dd data-run-mode={snapshot.mode}>本次{snapshot.mode === 'real' ? `真实模式 · ${snapshot.model?.provider ?? '未配置'} / ${snapshot.model?.model ?? '未配置'}` : '模拟响应'}</dd>
            <dt>运行输入</dt><dd>{snapshot.command===undefined?snapshot.input:JSON.stringify(snapshot.command)}</dd>
            <dt>运行场景</dt><dd>{snapshot.scenario}</dd>
            <dt>工程版本</dt><dd>{snapshot.project.version} · 修订 {snapshot.revision}</dd>
            <dt>运行标识</dt><dd>{snapshot.id}</dd>
          </dl></details>}

          {location && !stale && <p role="status" className="text-sm text-muted-foreground">已定位 {location.file} 第 {location.line} 行，第 {location.column} 列。</p>}
          </ProjectRunOutput>
        </>}
        <details className="project-business-actions"><summary>工程业务操作</summary><p>下面的操作运行当前个人源码，需要工程已接通对应命令。回看早期课时不会移除已经写好的能力。</p>
          <ProjectTasks ownerScope question={input} disabled={!desktop||running||checking||!ready||evaluating} io={taskIO} execute={command=>run(undefined,command)} />
          <ProjectPreferences question={input} disabled={!desktop||running||checking||!ready||!conversations.record||evaluating} execute={command=>run(undefined,command)} />
          <ProjectReportControls ownerScope question={input} disabled={!desktop||running||checking||!ready||evaluating} io={reportIO} execute={command=>run(undefined,command)} />
        </details>
      </div>} />
    </section></CoursePanel>
  </>;
}
