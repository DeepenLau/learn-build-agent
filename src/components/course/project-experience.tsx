'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Activity, Download, PanelLeft } from 'lucide-react';
import { ReadOnlyCodeView } from '@/components/code-view';
import { BusinessAssistantWorkbench } from '@/components/business-assistant/workbench';
import type { StageOption } from '@/components/business-assistant/types';
import { startExecution } from '@/lib/execution/client';
import type { ProjectScenario, ProjectSource, SandboxResult, TraceEvent } from '@/lib/execution/types';
import { providers } from '@/lib/models/config';
import { projectModelBudget } from '@/lib/models/project';
import { browserPreferenceStore } from '@/lib/project-course/preference-browser';
import { browserReportStore } from '@/lib/project-course/report-browser';
import { browserTaskStore } from '@/lib/project-course/task-browser';
import {
  createExperienceContext,
  createExperienceEvaluationStorage,
  experienceSources,
  resolveExperienceStage,
  type ExperienceStageSource,
} from '@/lib/project-course/experience';
import { AppTopRail } from './app-top-rail';
import { CourseLink } from './course-link';
import { ModelSettings, useModelSettings } from './model-settings';
import { ProjectEvaluation } from './project-evaluation';

function subscribeDesktop(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const query = window.matchMedia('(min-width: 900px)');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function ProjectExperience({
  finalProject,
  stages,
  initialStage,
}: {
  finalProject: ProjectSource;
  stages: readonly ExperienceStageSource[];
  initialStage?: string;
}) {
  const models = useModelSettings();
  const [context] = useState(() => createExperienceContext());
  const conversations = useSyncExternalStore(
    context.subscribe,
    context.getSnapshot,
    context.getServerSnapshot,
  );
  const [preferences] = useState(() => browserPreferenceStore('experience'));
  const [reports] = useState(() => browserReportStore('experience'));
  const [tasks] = useState(() => browserTaskStore('experience'));
  const [evaluationStorage] = useState(() => {
    const storage = createExperienceEvaluationStorage();
    return () => storage;
  });

  const choices = useMemo(() => experienceSources(finalProject, stages), [finalProject, stages]);
  const [selection, setSelection] = useState(() => resolveExperienceStage(initialStage, stages));
  const selected = choices.find(item => item.key === selection) ?? choices[0];
  const selectedStage = stages.find(stage => 'stage:' + stage.id === selected.key);

  const stageOptions: StageOption[] = useMemo(
    () => [
      {
        key: 'final',
        stageCode: '成品',
        label: '最终成品 · 毕业完整版',
        version: finalProject.version,
        lessonHref: '/project/first-model-request',
        lessonLabel: '进入 S1 首课 →',
        defaultInput: '2026-10华东线上销售额',
      },
      ...stages.map(item => ({
        key: 'stage:' + item.id,
        stageCode: item.stage,
        label: `${item.stage} · ${item.label}`,
        version: item.project.version,
        lessonHref: `/project/${item.id}`,
        lessonLabel: `进入 ${item.stage} 课时 →`,
        defaultInput: item.input,
      })),
    ],
    [finalProject.version, stages],
  );

  const [scenario, setScenario] = useState<ProjectScenario>('normal');
  const [running, setRunning] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');

  const active = useRef<ReturnType<typeof startExecution> | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  const desktop = useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia('(min-width: 900px)').matches,
    () => false,
  );

  const occupied = running || reviewing || evaluating;
  const disabled = !desktop || occupied || !conversations.record;

  const onEvaluationBusy = useCallback((value: boolean) => {
    busy.current = value;
    if (mounted.current) setEvaluating(value);
  }, []);

  const reportIO = useMemo(
    () => ({
      list: () => reports.list(),
      review: async (...args: Parameters<typeof reports.review>) => {
        if (busy.current) throw new Error('请先等待当前运行或评测结束。');
        busy.current = true;
        setReviewing(true);
        try {
          return await reports.review(...args);
        } finally {
          busy.current = false;
          if (mounted.current) setReviewing(false);
        }
      },
    }),
    [reports],
  );

  const taskIO = useMemo(
    () => ({ list: () => tasks.list(selected.project.id) }),
    [tasks, selected.project.id],
  );

  // Hydrate experience context & sync ?stage=Sn query param on client mount + popstate
  useEffect(() => {
    mounted.current = true;
    context.load();

    const syncFromUrl = () => {
      const param = new URLSearchParams(window.location.search).get('stage');
      if (param) {
        setSelection(resolveExperienceStage(param, stages));
      }
    };
    syncFromUrl();

    const stop = () => active.current?.stop();
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('course-before-navigation', stop);
    return () => {
      mounted.current = false;
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('course-before-navigation', stop);
      stop();
    };
  }, [context, stages]);

  function handleSelectStage(nextKey: string) {
    if (busy.current) return;
    setSelection(nextKey);
    setNotice('');
    try {
      const url = new URL(window.location.href);
      const stageMatch = stages.find(item => 'stage:' + item.id === nextKey);
      if (stageMatch) {
        url.searchParams.set('stage', stageMatch.stage);
      } else {
        url.searchParams.delete('stage');
      }
      window.history.replaceState(null, '', url.toString());
    } catch {
      /* ignore URL sync errors */
    }
  }

  async function handleExportProject() {
    if (exporting) return;
    setExporting(true);
    setNotice('');
    try {
      const response = await fetch('/api/project-export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: selected.project.id,
          version: selected.project.version,
          entry: selected.project.entry,
          files: selected.project.files,
        }),
      });
      if (!response.ok) throw new Error('工程导出失败，请稍后重试。');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'my-business-assistant.tar';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice(`已导出 ${selected.label}（${selected.project.version}），解压后按 README.md 安装并启动。`);
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : '工程导出失败，请重试。');
    } finally {
      setExporting(false);
    }
  }

  async function execute(command: unknown, onLiveEvent?: (event: TraceEvent) => void): Promise<SandboxResult | undefined> {
    if (busy.current || !desktop || !conversations.record) return undefined;
    busy.current = true;
    setRunning(true);
    setNotice('');

    const model = models.captureProject();
    const conversation = context.capture();
    const capturedProject = structuredClone(selected.project);
    const task = tasks.handler(capturedProject, {
      mode: model.mode,
      model: model.identity ?? null,
      configured: model.mode === 'simulated' || Boolean(model.identity),
    });

    try {
      const execution = startExecution(
        {
          project: capturedProject,
          input: structuredClone(command),
          conversation,
          mode: model.mode,
          scenario: model.mode === 'real' ? 'normal' : scenario,
          budget: projectModelBudget,
        },
        {
          task,
          preference: preferences.handler(capturedProject.id, conversation.id),
          report: reports.handler(capturedProject),
          model: model.model,
          onEvent: event => {
            if (mounted.current) onLiveEvent?.(event);
          },
        },
      );
      active.current = execution;
      const completed = await execution.result;
      if (!mounted.current) return completed;
      if (completed.status === 'completed' && completed.conversation && !context.commit(completed.conversation)) {
        setNotice('会话已切换或更新，本次结果未写入其它会话。');
      }
      return completed;
    } catch (caught) {
      await task.close?.();
      if (mounted.current) {
        setNotice(caught instanceof Error ? caught.message : '体验运行未完成，请重试。');
      }
      throw caught;
    } finally {
      active.current = null;
      busy.current = false;
      if (mounted.current) setRunning(false);
    }
  }

  const currentStageOption = stageOptions.find(item => item.key === selected.key) ?? stageOptions[0];

  const modelStatus = {
    mode: models.mode,
    canUseReal: Boolean(models.config),
    statusLine: models.config
      ? `${providers[models.config.provider].label} / ${models.config.model}${models.verified.length ? ` · 已收到 ${models.verified.join('、')}` : ' · 尚未发起真实调用'}`
      : '未配置临时密钥，当前使用确定性模拟响应。',
    detailText: models.mode === 'real'
      ? '网页体验区通过页面内存临时密钥经本站后端转发（ADR 0003），刷新页面即清空，不写入浏览器存储或导出包。'
      : '当前使用确定性教学模拟器，可在下方选择故障场景验证容错边界。',
    realBadgeLabel: models.config ? `真实调用 · ${models.config.model}` : '真实调用 · 临时密钥',
    onChangeMode: models.setMode,
    configAction: <ModelSettings />,
  };

  return (
    <BusinessAssistantWorkbench
      host="web"
      project={selected.project}
      stages={stageOptions}
      selectedStageKey={selected.key}
      onSelectStage={handleSelectStage}
      defaultInput={selected.input ?? '2026-10华东线上销售额'}
      conversations={{
        enabled: true,
        state: conversations,
        onCreate: () => { if (!busy.current) context.create(); },
        onSelect: id => { if (!busy.current) context.select(id); },
        onRetry: context.retry,
      }}
      model={modelStatus}
      scenario={scenario}
      onScenarioChange={setScenario}
      running={running}
      disabled={disabled}
      onExecute={execute}
      onStop={() => active.current?.stop()}
      reportIO={reportIO}
      taskIO={taskIO}
      hostNotice={notice}
      renderTopBar={controls => (
        <AppTopRail
          leading={
            <button
              type="button"
              className="baw-btn baw-btn-ghost baw-btn-icon baw-hide-mobile"
              onClick={controls.toggleLeft}
              aria-label={controls.leftOpen ? '收起会话与账本栏' : '展开会话与账本栏'}
              title={controls.leftOpen ? '收起会话与账本栏' : '展开会话与账本栏'}
            >
              <PanelLeft size={16} aria-hidden="true" />
            </button>
          }
          brandHref="/"
          brandLabel="Agent Lab"
          brandMark="{}"
          left={
            <>
              <span className="baw-hide-mobile text-muted-foreground">/</span>
              <span className="baw-hide-mobile text-sm font-medium text-foreground">成品体验</span>
              <span className="baw-divider-v baw-hide-mobile" aria-hidden="true" />
              <select
                className="baw-stage-select"
                aria-label="体验工程版本"
                disabled={occupied}
                value={selected.key}
                onChange={event => handleSelectStage(event.target.value)}
              >
                {stageOptions.map(option => (
                  <option key={option.key} value={option.key}>
                    {option.label} · {option.version}
                  </option>
                ))}
              </select>
            </>
          }
          right={
            <>
              <button
                type="button"
                className="baw-btn baw-hide-mobile"
                disabled={exporting || occupied}
                onClick={() => void handleExportProject()}
              >
                <Download size={14} aria-hidden="true" />
                <span>{exporting ? '导出中…' : '下载所选工程'}</span>
              </button>
              <CourseLink
                href={selectedStage ? `/project/${selectedStage.id}` : '/project/first-model-request'}
                className="baw-btn baw-btn-ghost baw-hide-mobile"
              >
                {currentStageOption.lessonLabel}
              </CourseLink>
              <button
                type="button"
                className={`baw-btn baw-btn-xray baw-hide-mobile${controls.xrayOpen ? ' active' : ''}`}
                aria-expanded={controls.xrayOpen}
                onClick={controls.toggleXray}
              >
                <Activity size={14} aria-hidden="true" />
                <span>工程透视</span>
                {controls.faultArmed ? <span className="baw-dot baw-dot-amber" title="已注入模拟故障" /> : null}
              </button>
            </>
          }
          showThemeToggle
        />
      )}
      renderCodeView={({ code, filePath, focusLine, onLineClick }) => (
        <ReadOnlyCodeView
          code={code}
          filePath={filePath}
          focusLines={focusLine ? { start: focusLine, end: focusLine } : null}
          onLineClick={onLineClick}
        />
      )}
      evaluationSlot={
        <ProjectEvaluation
          project={selected.project}
          checkpoints={choices.map(choice => ({
            id: choice.key,
            label: choice.label,
            draft: { project: choice.project },
          }))}
          disabled={!desktop || occupied}
          onBusy={onEvaluationBusy}
          storage={evaluationStorage}
        />
      }
    />
  );
}
