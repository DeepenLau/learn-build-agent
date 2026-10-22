import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProjectRunControls, ProjectRunOutput } from '../../../components/course/project-console';
import { ProjectLoopScenario } from '../../../components/course/project-loop-scenario';
import type { ProjectScenario, SandboxResult, TraceEvent } from '../../execution/types';
import { startStandaloneExecution } from './transport';

function App() {
  const [input, setInput] = useState('学习者');
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [mode, setMode] = useState<'simulated' | 'real'>('simulated');
  const [configuration, setConfiguration] = useState<{ configured: boolean; identity?: { provider: string; model: string } } | null>(null);
  const [configError, setConfigError] = useState('');
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const active = useRef<ReturnType<typeof startStandaloneExecution> | null>(null);
  useEffect(() => { void fetch('/api/model-config').then(response => { if (!response.ok) throw new Error('无法读取本地模型配置'); return response.json(); }).then(setConfiguration).catch(() => setConfigError('无法读取本地模型配置；请检查服务是否启动。')); return () => active.current?.stop(); }, []);
  async function run() {
    if (active.current) return;
    setRunning(true); setResult(null); setEvents([]);
    const execution = startStandaloneExecution(input, scenario, { mode, onEvent: event => setEvents(current => [...current, event]) });
    active.current = execution;
    try { setResult(await execution.result); } finally { active.current = null; setRunning(false); }
  }
  return <main><h1>我的业务助理工程</h1><p>修改 project/ 中的 TypeScript 文件，再次运行即可看到结果。默认模拟无需密钥；真实模式只由本地服务读取环境配置。</p><label>下次运行<select aria-label="下次运行模式" value={mode} onChange={event => setMode(event.target.value as 'simulated' | 'real')}><option value="simulated">模拟响应</option><option value="real" disabled={!configuration?.configured}>真实模式</option></select></label><p role="status">{configError || (configuration?.configured ? `已读取服务端配置：${configuration.identity?.provider} / ${configuration.identity?.model}。配置读取不发模型请求。` : '未配置真实模型；模拟主线可直接运行。')}</p>{mode === 'simulated' && <><ProjectLoopScenario value={scenario} onChange={setScenario} /><p>循环场景需要工程已接通查询工具；前两个断流场景也可用于普通流式工程。</p></>}<ProjectRunControls input={input} onInput={setInput} running={running} onRun={() => void run()} onStop={() => active.current?.stop()} /><section aria-live="polite"><h2>运行结果</h2><ProjectRunOutput result={result} events={events} running={running} /></section></main>;
}

createRoot(document.getElementById('root')!).render(<App />);
