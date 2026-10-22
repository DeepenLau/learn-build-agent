import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProjectRunControls, ProjectRunOutput } from '../../../components/course/project-console';
import { ProjectStreamScenario } from '../../../components/course/project-stream-scenario';
import type { ProjectScenario, SandboxResult, TraceEvent } from '../../execution/types';
import { startStandaloneExecution } from './transport';

function App() {
  const [input, setInput] = useState('学习者');
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const active = useRef<ReturnType<typeof startStandaloneExecution> | null>(null);
  useEffect(() => () => active.current?.stop(), []);
  async function run() {
    if (active.current) return;
    setRunning(true); setResult(null); setEvents([]);
    const execution = startStandaloneExecution(input, scenario, { onEvent: event => setEvents(current => [...current, event]) });
    active.current = execution;
    try { setResult(await execution.result); } finally { active.current = null; setRunning(false); }
  }
  return <main><h1>我的业务助理工程</h1><p>修改 project/ 中的 TypeScript 文件，再次运行即可看到结果。当前使用本地隔离执行器与回显模拟模型，无需密钥；模拟结果不代表真实模型质量。</p><ProjectStreamScenario value={scenario} onChange={setScenario} /><p>故障场景只作用于流式模型请求。</p><ProjectRunControls input={input} onInput={setInput} running={running} onRun={() => void run()} onStop={() => active.current?.stop()} /><section aria-live="polite"><h2>运行结果</h2><ProjectRunOutput result={result} events={events} running={running} /></section></main>;
}

createRoot(document.getElementById('root')!).render(<App />);
