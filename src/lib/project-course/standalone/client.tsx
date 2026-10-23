import {ProjectCircuitScenario} from '../../../components/course/project-circuit-scenario';
import {ProjectRetryScenario} from '../../../components/course/project-retry-scenario';
import {ProjectEvaluationPanel} from '../../../components/course/project-evaluation-panel';
import {createBrowserRecordStorage} from '../record-storage';
import {executeStandaloneEvaluation} from './evaluation-transport';
import { ProjectHostileScenario } from '../../../components/course/project-hostile-scenario';
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProjectConversations } from '../../../components/course/project-conversations';
import type { ContextStore } from '../context-store';
import { ProjectRunControls, ProjectRunOutput } from '../../../components/course/project-console';
import { ProjectLoopScenario } from '../../../components/course/project-loop-scenario';
import type { ProjectScenario, SandboxResult, TraceEvent } from '../../execution/types';
import { startStandaloneExecution } from './transport';
import {ProjectTasks,type TaskControlsIO} from '../../../components/course/project-tasks';
import { ProjectRepairScenario } from '../../../components/course/project-repair-scenario';
import { ProjectAnalysisScenario } from '../../../components/course/project-analysis-scenario';
import { ProjectPreferences } from '../../../components/course/project-preferences';
import { ProjectReportScenario } from '../../../components/course/project-report-scenario';
import { ProjectReportControls, type ReportControlsIO } from '../../../components/course/project-report-controls';
const reportIO:ReportControlsIO={list:()=>fetch('/api/reports').then(response=>{if(!response.ok)throw new Error('report_store');return response.json();}),review:(id,binding,decision)=>fetch('/api/reports/review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,binding,decision})}).then(response=>{if(!response.ok)throw new Error('审批请求被拒绝，请刷新预览。');return response.json();})};

const taskIO:TaskControlsIO={list:()=>fetch('/api/tasks').then(response=>{if(!response.ok)throw new Error('task_store：无法读取任务列表');return response.json();}),reports:reportIO};

async function readConversations(action?: object) {
  const response = await fetch('/api/conversations', action ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) } : {});
  if (!response.ok) throw new Error('无法读取会话，请检查本地服务与工程文件。');
  return response.json();
}
function App() {
  const [hasReports,setHasReports]=useState(false);
  useEffect(()=>{void fetch('/api/capabilities').then(response=>response.json()).then(value=>setHasReports(value.reports===true)).catch(()=>{});},[]);
  const [conversations, setConversations] = useState<ReturnType<ContextStore['getSnapshot']> & { enabled: boolean }>({ record: null, status: 'loading', error: null, originalRaw: null, enabled: false });
  const [contextBusy, setContextBusy] = useState(false);
  const [input, setInput] = useState('学习者');
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [mode, setMode] = useState<'simulated' | 'real'>('simulated');
  const [configuration, setConfiguration] = useState<{ configured: boolean; identity?: { provider: string; model: string } } | null>(null);
  const [configError, setConfigError] = useState('');
  const [running, setRunning] = useState(false);
  const [evaluating,setEvaluating]=useState(false);
  const [result, setResult] = useState<SandboxResult | null>(null);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const active = useRef<ReturnType<typeof startStandaloneExecution> | null>(null);
  useEffect(() => { void fetch('/api/model-config').then(response => { if (!response.ok) throw new Error('无法读取本地模型配置'); return response.json(); }).then(setConfiguration).catch(() => setConfigError('无法读取本地模型配置；请检查服务是否启动。')); return () => active.current?.stop(); }, []);
  useEffect(() => { void readConversations().then(setConversations).catch(error => setConversations(current => ({ ...current, error: String(error.message) }))); }, []);
  async function changeConversation(action: object) {
    if (running || contextBusy) return;
    setContextBusy(true);
    try { setConversations(await readConversations(action)); setResult(null); setEvents([]); }
    catch (error) { setConversations(current => ({ ...current, error: error instanceof Error ? error.message : '会话操作失败' })); }
    finally { setContextBusy(false); }
  }
  async function run(command?:unknown,preferenceCommand=false) {
    if (active.current||evaluating) return;
    setRunning(true); setResult(null); setEvents([]);
    const execution = startStandaloneExecution(command ?? input, scenario, { mode, conversationId:(!command||preferenceCommand) && conversations.enabled ? conversations.record?.selected:undefined, onEvent: event => setEvents(current => [...current, event]) });
    active.current = execution;
    try { const outcome=await execution.result;setResult(outcome);if(!command && conversations.enabled)setConversations(await readConversations());if(command && outcome.status!=='completed')throw new Error(outcome.error??'report_failed');const delivery=(outcome.value as {delivery?:{fresh:boolean;receipt:{key:string;status:string;filename:string}}})?.delivery;if(delivery?.fresh && delivery.receipt.status==='confirmed'){const response=await fetch('/api/reports/file/'+delivery.receipt.key);if(!response.ok)throw new Error('本地报告已保存，但读取下载文件失败；请检查 .course-reports 中的原文件。');const url=URL.createObjectURL(await response.blob());try{const anchor=document.createElement('a');anchor.href=url;anchor.download=delivery.receipt.filename;anchor.click();}finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}}return outcome; } catch(error){if(command)throw error;setConversations(current=>({...current,error:error instanceof Error?error.message:'会话读取失败'}));} finally { active.current = null; setRunning(false); }
  }
  return <main><h1>我的业务助理工程</h1><p>修改 project/ 中的 TypeScript 文件，再次运行即可看到结果。默认模拟无需密钥；真实模式只由本地服务读取环境配置。</p><label>下次运行<select aria-label="下次运行模式" value={mode} onChange={event => setMode(event.target.value as 'simulated' | 'real')}><option value="simulated">模拟响应</option><option value="real" disabled={!configuration?.configured}>真实模式</option></select></label><p role="status">{configError || (configuration?.configured ? `已读取服务端配置：${configuration.identity?.provider} / ${configuration.identity?.model}。配置读取不发模型请求。` : '未配置真实模型；模拟主线可直接运行。')}</p>{mode === 'simulated' && <><details><summary>模拟修复场景（工程已接入时）</summary><ProjectRepairScenario value={scenario} onChange={setScenario} /></details><details><summary>模拟重试场景（工程已接入时）</summary><ProjectRetryScenario value={scenario} onChange={setScenario} /></details><details><summary>模拟熔断场景（工程已接入时）</summary><ProjectCircuitScenario value={scenario} onChange={setScenario} /></details><ProjectHostileScenario value={scenario} onChange={setScenario} /><ProjectAnalysisScenario value={scenario} onChange={setScenario} /><ProjectLoopScenario value={scenario} onChange={setScenario} />{hasReports && <ProjectReportScenario value={scenario} onChange={setScenario} />}<p>循环场景需要工程已接通查询工具；前两个断流场景也可用于普通流式工程。</p></>}{conversations.enabled && <ProjectConversations state={conversations} disabled={running || contextBusy || evaluating} onCreate={() => void changeConversation({ action: 'create' })} onSelect={id => void changeConversation({ action: 'select', id })} onRetry={() => void changeConversation({ action: 'retry' })} />}{result?.conversationError && <p role="alert">{result.conversationError}</p>}<ProjectRunControls disabled={contextBusy || !conversations.record || evaluating} input={input} onInput={setInput} running={running} onRun={() => void run()} onStop={() => active.current?.stop()} /><details><summary>保存与恢复业务任务（需工程已接通任务命令）</summary><ProjectTasks question={input} disabled={running||evaluating} io={taskIO} execute={command=>run(command)} /></details><details><summary>偏好与历史观察（需工程已接通记忆命令）</summary><ProjectPreferences question={input} disabled={running||contextBusy||!conversations.record||evaluating} execute={command=>run(command,true)} /></details>{hasReports && <ProjectReportControls question={input} disabled={running||evaluating} io={reportIO} execute={command=>run(command)} />}<details><summary>工程评测（需已接通评测命令）</summary><p>project/ 与 base/ 的实际源码分别运行同一组样本。此处固定模拟，与上方普通运行模式分别记录。</p><ProjectEvaluationPanel storage={createBrowserRecordStorage} execute={executeStandaloneEvaluation} disabled={running||evaluating} onBusy={setEvaluating}/></details><section aria-live="polite"><h2>运行结果</h2><ProjectRunOutput result={result} events={events} running={running} /></section></main>;
}

createRoot(document.getElementById('root')!).render(<App />);
