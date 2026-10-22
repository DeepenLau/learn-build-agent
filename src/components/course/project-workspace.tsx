'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Play, Square } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { startExecution } from '@/lib/execution/client';
import type { ProjectSource, SandboxResult, SourceLocation, TraceEvent } from '@/lib/execution/types';
import { minimalProject } from '@/lib/project-course/minimal';
import { CodeEditor } from './code-editor';
import { PracticePanels } from './course-panels';
import { ProjectSourceSnapshot } from './project-source-snapshot';

function subscribe(callback: () => void) {
  const query = matchMedia('(min-width: 900px)');
  query.addEventListener('change', callback);
  return () => query.removeEventListener('change', callback);
}

export function ProjectWorkspace() {
  const [project, setProject] = useState<ProjectSource>(minimalProject);
  const [file, setFile] = useState(minimalProject.entry);
  const [ready, setReady] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<{ id: string; project: ProjectSource; revision: number } | null>(null);
  const [location, setLocation] = useState<SourceLocation | null>(null);
  const active = useRef<ReturnType<typeof startExecution> | null>(null);
  const desktop = useSyncExternalStore(subscribe, () => matchMedia('(min-width: 900px)').matches, () => false);
  useEffect(() => () => active.current?.stop(), []);
  const stale = !!snapshot && snapshot.revision !== revision;
  const snapshotCode = stale && location?.file ? snapshot?.project.files[location.file] : undefined;
  function locate(source: SourceLocation) {
    if (!source.file || !snapshot || !Object.hasOwn(snapshot.project.files, source.file)) return;
    setFile(source.file); setLocation(source);
  }
  const files = Object.fromEntries(Object.entries(project.files).map(([path, content]) => [`file:///project/${project.id}/${path}`, content]));
  async function run() {
    if (active.current) return;
    const captured = { id: crypto.randomUUID(), project: structuredClone(project), revision };
    setResult(null); setEvents([]); setRunning(true); setSnapshot(captured); setLocation(null);
    const execution = startExecution({ project: captured.project, runId: captured.id, data: '学习者' }, { onEvent: event => setEvents(current => [...current, event]) });
    active.current = execution;
    try { setResult(await execution.result); }
    finally { active.current = null; setRunning(false); }
  }
  return <section className="space-y-5">
    <header><p className="text-sm text-muted-foreground">我的工程 · {project.id} · {project.version}</p><h1 className="text-2xl font-semibold">运行一个多文件工程</h1></header>
    <p>先运行代码，观察输出。再打开 <code>src/greeting.ts</code>，把「你好」改成「欢迎」，重新运行。入口文件会导入你的修改。</p>
    <p className="text-sm text-muted-foreground">界面和隔离执行器已经提供，本次只改问候函数。工程尚未调用模型，也不会保存草稿；刷新页面会回到起点。</p>
    <label className="flex items-center gap-3">当前文件<select className="rounded border bg-background px-3 py-2" aria-label="工程文件" value={file} onChange={event => { setFile(event.target.value); setLocation(null); }}>{Object.keys(project.files).map(path => <option key={path}>{path}</option>)}</select></label>
    <div className="overflow-hidden rounded-lg border bg-background min-[900px]:h-[650px]">
      <PracticePanels lessonId="project-minimal" editor={<>
        <div className="practice-code-viewport">{desktop ? snapshotCode !== undefined && location ? <ProjectSourceSnapshot code={snapshotCode} source={location} onReturn={() => setLocation(null)} /> : <CodeEditor highlight={location?.file === file && !stale ? location : null} code={project.files[file]} filePath={`file:///project/${project.id}/${file}`} files={files} onChange={code => { if (code === project.files[file]) return; setRevision(value => value + 1); setLocation(null); setProject(current => ({ ...current, files: { ...current.files, [file]: code } })); }} onReady={setReady} /> : <><p className="mobile-note">手机可阅读源码。请在电脑上编辑和运行。</p><pre className="readonly-code">{project.files[file]}</pre></>}</div>
        {desktop && <div className="run-toolbar">{running ? <Button onClick={() => active.current?.stop()}><Square size={14} />停止运行</Button> : <Button disabled={!ready} onClick={() => void run()}><Play size={14} />运行工程</Button>}</div>}
      </>} results={<div className="result-content" aria-live="polite">
        <h2 className="font-semibold">运行结果</h2>
        {stale && <p className="stale-result">结果已过期：工程已修改，以下结果来自启动时的版本。</p>}
        {!desktop ? <><p>参考工程的示例结果，未在手机执行。</p><pre>{JSON.stringify({ message: '你好，学习者。' }, null, 2)}</pre></> : <>
          <p>{running ? '运行中' : result ? { completed: '运行完成', failed: '运行失败', limited: '已达到上限', stopped: '已停止' }[result.status] : '尚未运行'}</p>
          <pre>{events.filter(event => event.kind === 'log').map(event => String(event.output)).join('\n')}</pre>
          {result?.value !== undefined && <pre>{JSON.stringify(result.value, null, 2)}</pre>}
          {result?.error && <p className="error-message">{result.error}</p>}
          {result?.source?.file && <Button variant="outline" onClick={() => locate(result.source!)}>定位错误：{result.source.file}:{result.source.line}:{result.source.column}</Button>}
          {events.length > 0 && <details open><summary>执行轨迹 · {snapshot?.id}</summary><ol className="space-y-2">{events.map(event => <li key={event.id} className="text-sm"><span>{event.sequence}. {event.label}</span>{event.source?.file && <Button variant="ghost" size="sm" onClick={() => locate(event.source!)}>定位 {event.source.file}:{event.source.line}:{event.source.column}</Button>}</li>)}</ol></details>}
          {location && !stale && <p role="status" className="text-sm text-muted-foreground">已定位 {location.file} 第 {location.line} 行，第 {location.column} 列。</p>}
        </>}
      </div>} />
    </div>
  </section>;
}
