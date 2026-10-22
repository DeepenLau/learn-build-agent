import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProjectRunControls, ProjectRunOutput } from '../../../components/course/project-console';
import type { SandboxResult } from '../../execution/types';

function App() {
  const [input, setInput] = useState('学习者');
  const [runId, setRunId] = useState('');
  const [result, setResult] = useState<SandboxResult | null>(null);
  async function run() {
    const id = crypto.randomUUID(); setRunId(id); setResult(null);
    try {
      const response = await fetch('/api/run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId: id, input }) });
      if (!response.ok) throw new Error('运行服务拒绝了请求，请检查终端与工程文件。');
      setResult(await response.json());
    } catch (error) { setResult({ status: 'failed', logs: [], error: error instanceof Error ? error.message : '运行连接失败', elapsedMs: 0 }); }
    finally { setRunId(''); }
  }
  async function stop() {
    await fetch('/api/stop', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ runId }) });
  }
  return <main><h1>我的业务助理工程</h1><p>修改 project/ 中的 TypeScript 文件，再次运行即可看到结果。当前使用本地隔离执行器与回显模拟模型，无需密钥；模拟结果不代表真实模型质量。</p><ProjectRunControls input={input} onInput={setInput} running={!!runId} onRun={() => void run()} onStop={() => void stop()} /><section aria-live="polite"><h2>运行结果</h2><ProjectRunOutput result={result} events={result?.events ?? []} running={!!runId} /></section></main>;
}

createRoot(document.getElementById('root')!).render(<App />);
