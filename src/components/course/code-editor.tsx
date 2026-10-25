'use client';

import { useEffect, useState, useRef } from 'react';
import { flushSync } from 'react-dom';
import Editor, { loader, type Monaco, type OnMount } from '@monaco-editor/react';
import { Button } from '@/components/ui/button';
import type { SourceLocation } from '@/lib/execution/types';

type AmdRequire = { (modules: string[], ready: () => void, failed: (error: unknown) => void): void; config: (config: unknown) => void };
type EditorWindow = Window & { require?: AmdRequire; monaco?: Monaco; MonacoEnvironment?: { getWorker: (id: string, label: string) => Promise<Worker> } };

let editorLoading: Promise<Monaco> | undefined;
export function loadEditor(): Promise<Monaco> {
  // Activity and Strict Mode may mount more than one editor while AMD is still loading.
  return editorLoading ??= initializeEditor().catch(error => { editorLoading = undefined; throw error; });
}
async function initializeEditor(): Promise<Monaco> {
  const host = window as unknown as EditorWindow;
  const environment = { getWorker: async (_id: string, label: string) => {
    const language = label === 'typescript' || label === 'javascript';
    const url = `/runtime/${language ? 'ts' : 'editor'}-language-worker.js`;
    try {
      const response = await fetch(url, { method: 'HEAD', cache: 'no-store' });
      if (!response.ok) throw new Error('语言服务资源不可用');
    } catch (error) { if (language) window.dispatchEvent(new Event('course-language-worker-error')); throw error; }
    const worker = new Worker(url);
    if (language) worker.addEventListener('error', () => window.dispatchEvent(new Event('course-language-worker-error')));
    return worker;
  } };
  if (host.monaco?.editor) { host.MonacoEnvironment = environment; return host.monaco; }
  if (!host.require) await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/monaco/vs/loader.js';
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error('编辑器资源加载失败')); };
    document.head.appendChild(script);
  });
  host.require!.config({ paths: { vs: '/monaco/vs' } });
  await new Promise<void>((resolve, reject) => host.require!(['vs/editor/editor.main'], resolve, reject));
  // Monaco 0.57 installs its own factory while the AMD bundle loads.
  host.MonacoEnvironment = environment;
  return host.monaco!;
}

export function CodeEditor({ code, onChange, declarations, onReady, highlight, filePath, files }: { code: string; onChange: (code: string) => void; declarations?: string; onReady: (ready: boolean) => void; highlight?: SourceLocation | null; filePath?: string; files?: Record<string, string> }) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [generation, setGeneration] = useState(0);
  const [diagnostics, setDiagnostics] = useState('类型诊断加载中');
  const monacoRef = useRef<Monaco | null>(null);
  const editorRef = useRef<Parameters<OnMount>[0] | null>(null);
  const languageFailed = useRef(false);
  const decorations = useRef<string[]>([]);
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    decorations.current = editor.deltaDecorations(decorations.current, highlight ? [{ range: { startLineNumber: highlight.line, startColumn: 1, endLineNumber: highlight.line, endColumn: 1 }, options: { isWholeLine: true, className: "execution-source-line" } }] : []);
    if (highlight) { editor.revealLineInCenter(highlight.line); editor.getDomNode()?.scrollIntoView({ block: 'center' }); }
  }, [highlight, code]);
  const readyRef = useRef(onReady);
  useEffect(() => { readyRef.current = onReady; }, [onReady]);
  useEffect(() => {
    let active = true;
    const languageError = () => { languageFailed.current = true; setDiagnostics('语言服务 Worker 失败，类型诊断不可用'); };
    window.addEventListener('course-language-worker-error', languageError);
    // Unmount before Activity hides the route: the React Monaco wrapper otherwise restores disposed editor effects.
    const beforeNavigation = () => flushSync(() => { setStatus('loading'); readyRef.current(false); });
    window.addEventListener('course-before-navigation', beforeNavigation);
    const timeout = setTimeout(() => { if (active) { setStatus('failed'); readyRef.current(false); } }, 15000);
    loadEditor().then(monaco => {
      if (!active) return;
      clearTimeout(timeout);
      loader.config({ monaco });
      // Monaco 0.57 lacks an ES2022 target enum; select the runtime libraries explicitly.
      monaco.typescript.typescriptDefaults.setCompilerOptions({ target: monaco.typescript.ScriptTarget.ES2020, lib: ['es2022', 'dom'], allowNonTsExtensions: true, strict: true });
      // The sandbox wraps the script in async: top-level return/await/for-await are valid there.
      monaco.typescript.typescriptDefaults.setDiagnosticsOptions({ diagnosticCodesToIgnore: [1108, 1375, 1378, 1431, 1432] });
      monaco.typescript.typescriptDefaults.setExtraLibs(declarations ? [{ content: declarations, filePath: 'file:///course.d.ts' }] : []);
      monacoRef.current = monaco;
      // Activity restores effects while retaining state; recreate the disposed Monaco instance.
      setGeneration(value => value + 1);
      setStatus('loaded');
    }).catch(() => { if (active) { setStatus('failed'); readyRef.current(false); } });
    return () => { window.removeEventListener('course-before-navigation', beforeNavigation); window.removeEventListener('course-language-worker-error', languageError); active = false; clearTimeout(timeout); editorRef.current = null; decorations.current = []; readyRef.current(false); setStatus('loading'); };
  }, [attempt, declarations]);
  useEffect(() => {
    const monaco = monacoRef.current;
    if (!monaco || !files || !filePath) return;
    // Cached models override extra libs after checkpoint restores; keep their undo history.
    for (const [path, content] of Object.entries(files)) {
      const model = monaco.editor.getModel(monaco.Uri.parse(path));
      if (!model || model === editorRef.current?.getModel() || model.getValue() === content) continue;
      model.pushStackElement();
      model.pushEditOperations(null, [{ range: model.getFullModelRange(), text: content, forceMoveMarkers: true }], () => null);
      model.pushStackElement();
    }
    monaco.typescript.typescriptDefaults.setExtraLibs([...(declarations ? [{ content: declarations, filePath: 'file:///course.d.ts' }] : []), ...Object.entries(files).filter(([path]) => path !== filePath).map(([path, content]) => ({ content, filePath: path }))]);
  }, [files, filePath, generation, declarations]);
  async function verifyLanguageService(retry = false) {
    languageFailed.current = false;
    if (retry && monacoRef.current) monacoRef.current.typescript.typescriptDefaults.setCompilerOptions({ ...monacoRef.current.typescript.typescriptDefaults.getCompilerOptions() });
    setDiagnostics('类型诊断加载中');
    try {
      const model = editorRef.current?.getModel();
      if (!model || !monacoRef.current) return;
      const load = async () => { const worker = await monacoRef.current!.typescript.getTypeScriptWorker(); await (await worker(model.uri)).getSemanticDiagnostics(model.uri.toString()); };
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try { await Promise.race([load(), new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('语言服务超时')), 8000); })]); } finally { clearTimeout(timeout); }
      if (!languageFailed.current) setDiagnostics('TypeScript 类型诊断可用');
    } catch { languageFailed.current = true; setDiagnostics('语言服务 Worker 失败，类型诊断不可用'); }
  }
  return <div className="editor-frame">
    <div className="editor-state" role="status">{status === 'ready' ? '编辑器可用' : status === 'failed' ? '编辑器加载失败，正文仍可阅读' : '编辑器加载中…'}</div>
    <div className="editor-surface">
    {status === 'failed' ? <div className="editor-loading"><p>请检查网络后重试。</p><Button onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }}>重试编辑器</Button></div> : status === 'loading' ? <div className="editor-loading">正在加载本地编辑器资源…</div> : <Editor key={generation} height="100%" path={filePath} language="typescript" theme="vs-dark" value={code} onChange={value => onChange(value ?? '')} onMount={(editor, monaco) => { editorRef.current = editor; monacoRef.current = monaco; setStatus('ready'); readyRef.current(true); void verifyLanguageService(); }} onValidate={markers => { if (status === 'ready' && !languageFailed.current) setDiagnostics(markers.filter(m => m.severity === 8).length ? `发现 ${markers.filter(m => m.severity === 8).length} 处类型或语法问题` : 'TypeScript 类型诊断可用'); }} options={{ minimap: { enabled: false }, fontSize: 13, lineHeight: 23, scrollBeyondLastLine: false, padding: { top: 18 }, automaticLayout: true, ariaLabel: 'TypeScript 练习代码', tabSize: 2 }} />}
    </div>
    {status === 'ready' && <div className="editor-state">{diagnostics}{diagnostics.includes('失败') && <Button variant="ghost" onClick={() => void verifyLanguageService(true)}>重试语言服务</Button>}</div>}
  </div>;
}
