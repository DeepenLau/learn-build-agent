import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement, type ComponentType, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConversationalLessonWorkspace } from '../src/components/course/conversational-workspace/conversational-lesson-workspace';
import { MobileLessonReader } from '../src/components/course/conversational-workspace/mobile-reader';
import { SandboxConsole } from '../src/components/course/conversational-workspace/sandbox-console';
import { ModelProvider } from '../src/components/course/model-settings';
import { ProjectContextProvider } from '../src/components/course/project-context-provider';
import { ProjectProgressV2Provider } from '../src/components/course/project-progress-v2-provider';
import { ProjectReportControls } from '../src/components/course/project-report-controls';
import { ProjectTasks } from '../src/components/course/project-tasks';
import { createInitialLessonConversationRecord } from '../src/lib/project-course/conversation-store';
import { getProjectLesson } from '../src/lib/project-course/lessons';
import { projectNavigation } from '../src/lib/project-course/navigation-data';
import { projectLessonsProgressMeta } from '../src/lib/project-course/progress-meta';
import { resolveWorkspaceCapabilities } from '../src/lib/project-course/workspace-helpers';

const ProgressProvider = ProjectProgressV2Provider as ComponentType<{
  lessonsMeta: typeof projectLessonsProgressMeta;
  children?: ReactNode;
}>;
const ModelProviderCmp = ModelProvider as ComponentType<{ children?: ReactNode }>;
const ContextProviderCmp = ProjectContextProvider as ComponentType<{ children?: ReactNode }>;

function renderWorkspace(lessonId: string) {
  const lesson = getProjectLesson(lessonId)!;
  return renderToStaticMarkup(
    createElement(
      ProgressProvider,
      { lessonsMeta: projectLessonsProgressMeta },
      createElement(
        ModelProviderCmp,
        null,
        createElement(
          ContextProviderCmp,
          null,
          createElement(ConversationalLessonWorkspace, {
            lesson,
            navigation: projectNavigation,
          }),
        ),
      ),
    ),
  );
}

test('single-round S1 lesson renders single-rail header, guided criteria, flat files, and no legacy double-workspace copy', () => {
  const html = renderWorkspace('first-model-request');
  assert.match(html, /bp-top-rail/);
  assert.match(html, /S1 · 核心 01\/53/);
  assert.match(html, /发出一次模型请求/);
  assert.match(html, /运行与轨迹/);
  assert.match(html, /验收套件/);
  assert.match(html, /id="project-checks"/);
  assert.doesNotMatch(html, /业务账本/);
  assert.doesNotMatch(html, /工程评测/);
  assert.doesNotMatch(html, /我的工程|本课示例|工程检查点/);
  // Guided lesson displays criterion labels directly
  assert.match(html, /data-criterion-id=/);
  // <= 4 files: no file tree toggle button
  assert.doesNotMatch(html, /展开或收起分组文件树/);
});

test('challenge two-round lesson initially folds criterion names while showing challenge badge', () => {
  const html = renderWorkspace('structured-answer-challenge');
  assert.match(html, /独立拟定挑战/);
  assert.match(html, /本步需独立拟定/);
  assert.doesNotMatch(html, /data-criterion-id=/);
});

test('diagnostic lesson hides diff switcher and shows diagnostic round question and scenario selector', () => {
  const html = renderWorkspace('model-failure-evidence');
  assert.match(html, /诊断观察课/);
  assert.match(html, /只读完整源码/);
  assert.doesNotMatch(html, /本次 Diff/);
  assert.match(html, /诊断问题（1\/2）/);
  assert.match(html, /aria-label="模拟故障场景"/);
});

test('E0 optional lesson renders E0 badge and does not break single-rail layout', () => {
  const html = renderWorkspace('configure-openai');
  assert.match(html, /E0 · 选修/);
  assert.match(html, /只读完整源码/);
});

test('S9 multi-file evaluation lesson renders file tree button, ledger tab, eval tab, and S10 mirrorControl lesson renders mirror switch and checklist', () => {
  const evalHtml = renderWorkspace('evaluation-replay');
  assert.match(evalHtml, /展开或收起分组文件树/);
  assert.match(evalHtml, /业务账本/);
  assert.match(evalHtml, /工程评测/);

  const gradMirrorHtml = renderWorkspace('graduate-under-failure');
  assert.match(gradMirrorHtml, /关闭镜像（backup: null）/);
  assert.match(gradMirrorHtml, /资料要求扩大查询/);

  const deliveryHtml = renderWorkspace('deliver-and-restart-project');
  assert.match(deliveryHtml, /本地终端交付核对清单/);
});

test('MobileLessonReader renders three-segment read-only switcher and reference dialog toggle', () => {
  const lesson = getProjectLesson('validate-model-fields')!;
  const html = renderToStaticMarkup(
    createElement(MobileLessonReader, {
      lesson,
      navigation: projectNavigation,
      record: createInitialLessonConversationRecord(lesson),
    }),
  );
  assert.match(html, /导学对话/);
  assert.match(html, /代码变更/);
  assert.match(html, /示例结果/);
  assert.match(html, /窄屏为只读阅读回看模式/);
  assert.match(html, /展开参考对话回看/);
});

test('SandboxConsole evaluation tab exposes explicit 清空本类测试记录 control', () => {
  const lesson = getProjectLesson('evaluation-replay')!;
  const html = renderToStaticMarkup(
    createElement(
      ContextProviderCmp,
      null,
      createElement(SandboxConsole, {
        lesson,
        capabilities: resolveWorkspaceCapabilities(lesson),
        mountedProject: lesson.reference,
        mountedSnapshotLabel: '参考实现',
        isDiagnostic: true,
        conversationCompleted: false,
        lessonStatus: 'unstarted',
        modelMode: 'simulated',
        activeTab: 'eval',
        onChangeTab: () => {},
        ledgerTab: 'reports',
        onChangeLedgerTab: () => {},
        expanded: false,
        onToggleExpand: () => {},
        businessInput: lesson.input,
        onChangeBusinessInput: () => {},
        scenario: 'normal',
        onChangeScenario: () => {},
        mirrorDisabled: false,
        onChangeMirrorDisabled: () => {},
        running: false,
        result: null,
        events: [],
        runMeta: null,
        sessionNotice: '',
        activeTraceEventId: null,
        onRunSandbox: async () => undefined,
        onStopSandbox: () => {},
        onLocateTraceEvent: () => {},
        onLocateSource: () => {},
        onFocusReplayFrame: () => {},
        checks: null,
        checksTargetLabel: '参考实现',
        checking: false,
        onRunChecks: async () => {},
        onStopChecks: () => {},
        onLocateCheckRow: () => {},
        evalBaselineId: 'evaluation-baseline',
        onChangeEvalBaselineId: () => {},
        evalPlanMode: 'default',
        onChangeEvalPlanMode: () => {},
        evaluating: false,
        onEvaluatingChange: () => {},
      }),
    ),
  );
  assert.match(html, /id="project-checks"/);
  assert.match(html, /清空本类测试记录/);
  assert.match(html, /内置对照基准/);
});

test('ProjectReportControls and ProjectTasks expose zero retired legacy terms', () => {
  const reportHtml = renderToStaticMarkup(
    createElement(ProjectReportControls, {
      question: '2026-10华东线上销售额',
      disabled: false,
      io: { list: async () => [], review: async () => undefined },
      execute: async () => undefined,
    }),
  );
  assert.doesNotMatch(reportHtml, /工程草稿|工程检查点|我的工程|本课示例/);
  assert.match(reportHtml, /学习进度/);

  const taskHtml = renderToStaticMarkup(
    createElement(ProjectTasks, {
      question: '2026-10华东线上销售额',
      disabled: false,
      io: {
        list: async () => [],
        reports: { list: async () => [], review: async () => undefined },
      },
      execute: async () => undefined,
    }),
  );
  assert.doesNotMatch(taskHtml, /工程草稿|工程检查点|我的工程|本课示例/);
  assert.match(taskHtml, /任务检查点/);
  assert.match(taskHtml, /学习进度/);
});

test('SandboxConsole renders text and command suggestedInputs, disables them while busy, and omits strip when empty', () => {
  const renderConsole = (lessonId: string, running = false) => {
    const lesson = getProjectLesson(lessonId)!;
    return renderToStaticMarkup(
      createElement(
        ContextProviderCmp,
        null,
        createElement(SandboxConsole, {
          lesson,
          capabilities: resolveWorkspaceCapabilities(lesson),
          mountedProject: lesson.reference,
          mountedSnapshotLabel: '参考实现',
          isDiagnostic: lesson.conversation.mode === 'diagnostic',
          conversationCompleted: false,
          lessonStatus: 'unstarted',
          modelMode: 'simulated',
          activeTab: 'runtime',
          onChangeTab: () => {},
          ledgerTab: 'sessions',
          onChangeLedgerTab: () => {},
          expanded: false,
          onToggleExpand: () => {},
          businessInput: lesson.input,
          onChangeBusinessInput: () => {},
          scenario: 'normal',
          onChangeScenario: () => {},
          mirrorDisabled: false,
          onChangeMirrorDisabled: () => {},
          running,
          result: null,
          events: [],
          runMeta: null,
          sessionNotice: '',
          activeTraceEventId: null,
          onRunSandbox: async () => undefined,
          onStopSandbox: () => {},
          onLocateTraceEvent: () => {},
          onLocateSource: () => {},
          onFocusReplayFrame: () => {},
          checks: null,
          checksTargetLabel: '参考实现',
          checking: false,
          onRunChecks: async () => {},
          onStopChecks: () => {},
          onLocateCheckRow: () => {},
          evalBaselineId: 'evaluation-baseline',
          onChangeEvalBaselineId: () => {},
          evalPlanMode: 'default',
          onChangeEvalPlanMode: () => {},
          evaluating: false,
          onEvaluatingChange: () => {},
        }),
      ),
    );
  };

  const textHtml = renderConsole('compare-sales-months');
  assert.match(textHtml, /试试这些输入：/);
  assert.match(textHtml, /data-suggested-kind="text"/);
  assert.match(textHtml, /比较两月华东线上/);

  const commandHtml = renderConsole('generate-sales-report');
  assert.match(commandHtml, /data-suggested-kind="command"/);
  assert.match(commandHtml, /预览报告/);
  assert.match(commandHtml, />命令</);

  const busyHtml = renderConsole('compare-sales-months', true);
  assert.match(busyHtml, /disabled=""[^>]*data-suggested-kind="text"|data-suggested-kind="text"[^>]*disabled=""/);

  const emptyHtml = renderConsole('stream-text');
  assert.doesNotMatch(emptyHtml, /试试这些输入：/);
});
