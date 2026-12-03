import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BusinessAssistantWorkbench } from '../../../components/business-assistant/workbench';
import { ProjectEvaluationPanel } from '../../../components/course/project-evaluation-panel';
import type { ProjectScenario, ProjectSource, SandboxResult, TraceEvent } from '../../execution/types';
import type { ContextStore } from '../context-store';
import { createBrowserRecordStorage } from '../record-storage';
import type { ReportDecision, ReportRecord } from '../report-store';
import { executeStandaloneEvaluation } from './evaluation-transport';
import { startStandaloneExecution } from './transport';

interface LoadedProject extends ProjectSource {
  sourceDigest?: string;
}

const fallbackProject: LoadedProject = {
  id: 'business-assistant',
  version: 'local',
  entry: 'src/main.ts',
  files: { 'src/main.ts': '// 正在读取本地 project/ 源码…' },
};

const reportIO = {
  list: async (): Promise<ReportRecord[]> => {
    const response = await fetch('/api/reports');
    if (!response.ok) throw new Error('report_store：无法读取本地报告记录');
    return response.json();
  },
  review: async (id: string, binding: string, decision: ReportDecision) => {
    const response = await fetch('/api/reports/review', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, binding, decision }),
    });
    if (!response.ok) throw new Error('审批请求被拒绝，请刷新预览。');
    return response.json();
  },
};

const taskIO = {
  list: async (): Promise<{ id: string; revision: number }[]> => {
    const response = await fetch('/api/tasks');
    if (!response.ok) throw new Error('task_store：无法读取本地任务列表');
    return response.json();
  },
};

async function readConversations(action?: object) {
  const response = await fetch(
    '/api/conversations',
    action
      ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) }
      : {},
  );
  if (!response.ok) throw new Error('无法读取本地会话，请检查服务与工程文件。');
  return response.json();
}

async function readProjectFromDisk(): Promise<LoadedProject> {
  const response = await fetch('/api/source');
  if (!response.ok) throw new Error('无法读取本地 project/ 工程文件。');
  return response.json();
}

function StandaloneApp() {
  const [project, setProject] = useState<LoadedProject>(fallbackProject);
  const [conversations, setConversations] = useState<ReturnType<ContextStore['getSnapshot']> & { enabled: boolean }>({
    record: null,
    status: 'loading',
    error: null,
    originalRaw: null,
    enabled: false,
  });
  const [contextBusy, setContextBusy] = useState(false);
  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [mode, setMode] = useState<'simulated' | 'real'>('simulated');
  const [configuration, setConfiguration] = useState<{ configured: boolean; identity?: { provider: string; model: string } } | null>(null);
  const [configError, setConfigError] = useState('');
  const [hostAddress, setHostAddress] = useState('127.0.0.1:4102');
  const [hasMcp, setHasMcp] = useState(true);
  const [running, setRunning] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [notice, setNotice] = useState('');
  const active = useRef<ReturnType<typeof startStandaloneExecution> | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.host) {
      setHostAddress(window.location.host);
    }
    void fetch('/api/model-config')
      .then(response => {
        if (!response.ok) throw new Error('无法读取本地模型配置');
        return response.json();
      })
      .then(setConfiguration)
      .catch(() => setConfigError('无法读取本地模型配置，请检查服务是否启动。'));

    void fetch('/api/capabilities')
      .then(response => (response.ok ? response.json() : null))
      .then((caps: { mcp?: boolean; host?: string } | null) => {
        if (caps?.host) setHostAddress(caps.host);
        if (typeof caps?.mcp === 'boolean') setHasMcp(caps.mcp);
      })
      .catch(() => {});

    void readProjectFromDisk()
      .then(setProject)
      .catch(() => {});

    void readConversations()
      .then(setConversations)
      .catch(error => setConversations(current => ({ ...current, error: String(error.message) })));

    return () => active.current?.stop();
  }, []);

  async function changeConversation(action: object) {
    if (running || contextBusy) return;
    setContextBusy(true);
    try {
      setConversations(await readConversations(action));
    } catch (error) {
      setConversations(current => ({
        ...current,
        error: error instanceof Error ? error.message : '会话操作失败',
      }));
    } finally {
      setContextBusy(false);
    }
  }

  async function execute(command: unknown, onLiveEvent?: (event: TraceEvent) => void): Promise<SandboxResult | undefined> {
    if (active.current || evaluating) return undefined;
    setRunning(true);
    setNotice('');

    const execution = startStandaloneExecution(command, mode === 'real' ? 'normal' : scenario, {
      mode,
      conversationId: conversations.enabled ? conversations.record?.selected : undefined,
      onEvent: onLiveEvent,
    });
    active.current = execution;

    try {
      const outcome = await execution.result;
      if (conversations.enabled) {
        setConversations(await readConversations());
      }
      void readProjectFromDisk().then(setProject).catch(() => {});

      const delivery = (outcome.value as {
        delivery?: { fresh: boolean; receipt: { key: string; status: string; filename: string } };
      })?.delivery;

      if (delivery?.fresh && delivery.receipt.status === 'confirmed') {
        const response = await fetch('/api/reports/file/' + delivery.receipt.key);
        if (!response.ok) {
          setNotice('本地报告已写入 .course-reports/，但浏览器读取下载文件失败，请直接检查本地目录。');
        } else {
          const url = URL.createObjectURL(await response.blob());
          try {
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = delivery.receipt.filename;
            anchor.click();
          } finally {
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
        }
      }

      return outcome;
    } catch (error) {
      const message = error instanceof Error ? error.message : '本地运行失败，请检查服务日志。';
      setNotice(message);
      throw error;
    } finally {
      active.current = null;
      setRunning(false);
    }
  }

  const evaluationSlot = useMemo(
    () => (
      <ProjectEvaluationPanel
        storage={createBrowserRecordStorage}
        execute={executeStandaloneEvaluation}
        disabled={running || evaluating}
        onBusy={setEvaluating}
      />
    ),
    [running, evaluating],
  );

  const modelStatus = {
    mode,
    canUseReal: Boolean(configuration?.configured),
    statusLine:
      configError ||
      (configuration?.configured
        ? `已读取父进程 .env：${configuration.identity?.provider} / ${configuration.identity?.model}（读取配置不发请求）`
        : '未配置 .env 真实模型，当前使用确定性模拟主线。'),
    detailText:
      mode === 'real'
        ? '仅父进程持有模型凭据，QuickJS 与 MCP 子进程均以 env: {} 无凭据隔离运行。'
        : '本地默认模拟主线；配置 .env 后可使用 pnpm start:configured 启动真实调用。',
    realBadgeLabel: configuration?.identity
      ? `真实调用 · ${configuration.identity.provider} / ${configuration.identity.model}`
      : '真实调用 · 本地 .env',
    onChangeMode: setMode,
  };

  return (
    <BusinessAssistantWorkbench
      host="standalone"
      project={project}
      projectDigest={project.sourceDigest}
      sourceRefreshKey={project.sourceDigest ?? project.version}
      standaloneAddress={hostAddress}
      standaloneMcpLabel={hasMcp ? 'MCP HTTP 子进程已连接' : '本地函数模式'}
      defaultInput="2026-10华东线上销售额"
      conversations={{
        enabled: conversations.enabled,
        state: conversations,
        busy: contextBusy,
        onCreate: () => changeConversation({ action: 'create' }),
        onSelect: id => changeConversation({ action: 'select', id }),
        onRetry: () => changeConversation({ action: 'retry' }),
      }}
      model={modelStatus}
      scenario={scenario}
      onScenarioChange={setScenario}
      running={running}
      disabled={contextBusy || !conversations.record || evaluating}
      onExecute={execute}
      onStop={() => active.current?.stop()}
      reportIO={reportIO}
      taskIO={taskIO}
      hostNotice={notice}
      evaluationSlot={evaluationSlot}
    />
  );
}

createRoot(document.getElementById('root')!).render(<StandaloneApp />);
