import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createProjectArchive } from '../src/lib/project-course/export';
import { finalProject, stageReferences } from '../src/lib/project-course/final-project';
import { resolveExperienceStage } from '../src/lib/project-course/experience';
import { detectProjectCapabilities, getHostCopy } from '../src/components/business-assistant/types';
import {
  TASK_POSITIONS,
  TaskCheckpointCard,
  isTaskTerminalPosition,
  taskStepIndex,
} from '../src/components/business-assistant/artifact-cards';
import { BusinessAssistantWorkbench } from '../src/components/business-assistant/workbench';
import type { ReportRecord } from '../src/lib/project-course/report-store';

test('resolveExperienceStage maps S1-S10 case-insensitively and falls back to final', () => {
  assert.equal(resolveExperienceStage(undefined, stageReferences), 'final');
  assert.equal(resolveExperienceStage('final', stageReferences), 'final');
  const s4 = stageReferences.find(s => s.stage === 'S4')!;
  assert.equal(resolveExperienceStage('S4', stageReferences), 'stage:' + s4.id);
  assert.equal(resolveExperienceStage('s4', stageReferences), 'stage:' + s4.id);
  const s10 = stageReferences.find(s => s.stage === 'S10')!;
  assert.equal(resolveExperienceStage('S10', stageReferences), 'stage:' + s10.id);
  assert.equal(resolveExperienceStage('S99', stageReferences), 'final');
});

test('detectProjectCapabilities reflects unlocked modules across S1 to finalProject', () => {
  const s1 = detectProjectCapabilities(stageReferences.find(s => s.stage === 'S1')!.project);
  assert.equal(s1.session, false);
  assert.equal(s1.report, false);
  assert.equal(s1.evaluation, false);

  const s4 = detectProjectCapabilities(stageReferences.find(s => s.stage === 'S4')!.project);
  assert.equal(s4.session, true);
  assert.equal(s4.preferences, true);
  assert.equal(s4.report, true);
  assert.equal(s4.task, false);

  const s7 = detectProjectCapabilities(stageReferences.find(s => s.stage === 'S7')!.project);
  assert.equal(s7.task, true);
  assert.equal(s7.mcp, true);
  assert.equal(s7.analysis, true);
  assert.equal(s7.evaluation, false);

  const finalCaps = detectProjectCapabilities(finalProject);
  assert.equal(finalCaps.session, true);
  assert.equal(finalCaps.report, true);
  assert.equal(finalCaps.task, true);
  assert.equal(finalCaps.mcp, true);
  assert.equal(finalCaps.analysis, true);
  assert.equal(finalCaps.evaluation, true);
});

const samplePendingReport: ReportRecord = {
  revision: 1,
  binding: 'a'.repeat(64),
  state: {
    status: 'pending',
    subject: {
      requestId: 'req-1',
      reportId: 'rpt-1028',
      reportVersion: 1,
      artifact: JSON.stringify({
        title: '2026 年 10 月华东线上简报',
        body: '核实销售额合计 19,900 分。',
        facts: [{ amountCents: 19900, rowIds: ['grad-east-a', 'grad-east-b'], filters: { month: '2026-10', region: '华东', channel: 'online' } }],
      }),
      parameters: { question: '2026-10华东线上销售额', format: 'json' },
      recipient: 'local-device',
      scope: 'one-report-file',
      expiresAt: Date.now() + 300_000,
      project: { projectId: finalProject.id, version: finalProject.version, sourceDigest: 'b'.repeat(64) },
    },
  },
};

const sampleConfirmedReport: ReportRecord = {
  ...samplePendingReport,
  revision: 2,
  grant: { decision: 'approved', binding: samplePendingReport.binding, at: Date.now() },
  effect: {
    key: 'c'.repeat(64),
    status: 'confirmed',
    filename: 'report-1028.json',
    message: '本地服务已写入并读回核对文件。',
  },
  state: { ...samplePendingReport.state, status: 'delivered' },
};

test('BusinessAssistantWorkbench enforces web vs standalone host boundaries', () => {
  const noopConversations = {
    enabled: true,
    state: {
      record: { schema: 1 as const, selected: 'ses-1', sessions: [{ id: 'ses-1', revision: 0, state: null, label: '会话 1' }] },
      status: 'saved' as const,
      error: null,
      originalRaw: null,
    },
    onCreate: () => {},
    onSelect: () => {},
    onRetry: () => {},
  };
  const noopModel = {
    mode: 'simulated' as const,
    canUseReal: false,
    statusLine: '模拟响应',
    detailText: '确定性模拟器',
    onChangeMode: () => {},
  };

  const webHtml = renderToStaticMarkup(createElement(BusinessAssistantWorkbench, {
    host: 'web',
    project: finalProject,
    conversations: noopConversations,
    model: noopModel,
    scenario: 'normal',
    onScenarioChange: () => {},
    running: false,
    disabled: false,
    onExecute: async () => undefined,
    onStop: () => {},
    reportIO: { list: async () => [], review: async () => undefined },
    taskIO: { list: async () => [] },
    initialReports: [samplePendingReport],
  }));

  assert.match(webHtml, /data-host="web"/);
  assert.match(webHtml, /data-xray-open="true"/);
  assert.match(webHtml, /待人工审批 · 沙箱未登记/);
  assert.match(webHtml, /批准并生成下载预览/);
  assert.match(webHtml, /:experience/);
  assert.match(webHtml, /业务对话/);
  assert.match(webHtml, /会话与账本/);
  assert.match(webHtml, /工程透视/);
  assert.match(webHtml, /窄屏只读预览/);

  const standaloneHtml = renderToStaticMarkup(createElement(BusinessAssistantWorkbench, {
    host: 'standalone',
    project: finalProject,
    conversations: noopConversations,
    model: noopModel,
    scenario: 'normal',
    onScenarioChange: () => {},
    running: false,
    disabled: false,
    onExecute: async () => undefined,
    onStop: () => {},
    reportIO: { list: async () => [], review: async () => undefined },
    taskIO: { list: async () => [] },
    initialReports: [sampleConfirmedReport],
  }));

  assert.match(standaloneHtml, /data-host="standalone"/);
  assert.match(standaloneHtml, /data-xray-open="false"/);
  assert.match(standaloneHtml, /经营业务助理/);
  assert.match(standaloneHtml, /127\.0\.0\.1:4102 · project\/ 热加载就绪/);
  assert.match(standaloneHtml, /MCP HTTP 子进程已连接/);
  assert.match(standaloneHtml, /已确认写入 · report-1028\.json/);
  assert.match(standaloneHtml, /本地磁盘/);
  assert.doesNotMatch(standaloneHtml, /有效期至/);
  assert.doesNotMatch(standaloneHtml, /查看我的工程快照/);

  const webCopy = getHostCopy('web');
  const localCopy = getHostCopy('standalone');
  assert.notEqual(webCopy.primaryApproveDeliverLabel, localCopy.primaryApproveDeliverLabel);
  assert.equal(webCopy.taskStoragePath, 'localStorage (:experience)');
  assert.equal(localCopy.taskStoragePath, '.course-tasks/records.json');
  assert.match(webCopy.deliveredReceiptBody('a.json'), /不写入宿主机磁盘/);
  assert.match(localCopy.deliveredReceiptBody('a.json'), /\.course-reports\/a\.json/);
});

test('taskStepIndex and TaskCheckpointCard map all real TaskPosition values accurately and disable resume on delivery/complete', () => {
  const expectedStep: Record<(typeof TASK_POSITIONS)[number], number> = {
    query: 2,
    blocked: 2,
    report: 3,
    'partial-report': 3,
    partial: 3,
    approval: 3,
    'needs-review': 3,
    delivery: 4,
    complete: 4,
  };

  for (const position of TASK_POSITIONS) {
    assert.equal(taskStepIndex(position), expectedStep[position], `unexpected step for ${position}`);
    const terminal = position === 'delivery' || position === 'complete';
    assert.equal(isTaskTerminalPosition(position), terminal, `unexpected terminal state for ${position}`);

    const html = renderToStaticMarkup(createElement(TaskCheckpointCard, {
      host: 'web',
      taskId: 'tsk-pos-check',
      revision: 3,
      taskValue: { id: 'tsk-pos-check', position, facts: [] },
      disabled: false,
      readonlyMobile: false,
      onResume: () => {},
      onInspect: () => {},
      onRequestApproval: () => {},
      onReviewAndResume: () => {},
    }));

    assert.match(html, /存储：localStorage \(:experience\)/);
    assert.doesNotMatch(html, /IndexedDB \(:experience\)/);

    if (terminal) {
      assert.match(html, /disabled=""[^>]*>四阶段已完成<\/button>/);
      assert.match(html, /disabled=""[^>]*>推进两阶段<\/button>/);
    } else {
      assert.match(html, />推进下一阶段<\/button>/);
      assert.doesNotMatch(html, /四阶段已完成/);
    }
  }
});

test('exported standalone server exposes live /api/source, Blueprint Studio styles.css, and confirmed disk report receipts', { timeout: 25000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), 'baw-standalone-'));
  await writeFile(join(directory, 'project.tar'), await createProjectArchive(finalProject));
  execFileSync('tar', ['-xf', 'project.tar'], { cwd: directory });
  await symlink(resolve('node_modules'), join(directory, 'node_modules'), 'dir');

  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: directory,
    env: { NODE_ENV: 'test', PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += String(chunk); });

  try {
    const url = await new Promise<string>((done, fail) => {
      const timer = setTimeout(() => fail(new Error('standalone startup timeout: ' + stderr)), 10000);
      child.stdout.on('data', chunk => {
        const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) { clearTimeout(timer); done(match[0]); }
      });
      child.once('exit', code => { clearTimeout(timer); fail(new Error(`standalone exited ${code}: ${stderr}`)); });
    });

    const sourceRes = await fetch(`${url}/api/source`);
    assert.equal(sourceRes.status, 200);
    const sourceData = await sourceRes.json() as { version: string; entry: string; sourceDigest: string; files: Record<string, string> };
    assert.equal(sourceData.version, finalProject.version);
    assert.equal(sourceData.entry, finalProject.entry);
    assert.match(sourceData.sourceDigest, /^[a-f0-9]{64}$/);
    assert.equal(sourceData.files[finalProject.entry], finalProject.files[finalProject.entry]);

    const cssRes = await fetch(`${url}/styles.css`);
    assert.equal(cssRes.status, 200);
    const cssText = await cssRes.text();
    assert.match(cssText, /--bg-canvas/);
    assert.match(cssText, /\.baw-shell/);
    assert.match(cssText, /\.baw-xray-drawer/);

    const appRes = await fetch(`${url}/app.js`);
    assert.equal(appRes.status, 200);
    const appText = await appRes.text();
    assert.match(appText, /经营业务助理/);
    assert.match(appText, /批准并交付本机文件/);

    // Verify full report prepare -> approve -> deliver confirmed receipt on disk (.course-reports/)
    const reportId = 'rpt-standalone-test';
    const prepareRes = await fetch(`${url}/api/run`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        runId: 'prepare-1',
        input: { action: 'prepare', id: reportId, requestId: 'req-1', question: '2026-10华东线上销售额' },
      }),
    });
    assert.equal(prepareRes.status, 200);
    const prepared = await prepareRes.json() as { status: string; error?: string };
    assert.equal(prepared.status, 'completed', prepared.error);

    const reportsList = await (await fetch(`${url}/api/reports`)).json() as ReportRecord[];
    const saved = reportsList.find(item => item.state.subject.reportId === reportId);
    assert.ok(saved, 'prepared report should appear in /api/reports');

    const reviewRes = await fetch(`${url}/api/reports/review`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: reportId, binding: saved.binding, decision: 'approved' }),
    });
    assert.equal(reviewRes.status, 200);

    const approveRes = await fetch(`${url}/api/run`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ runId: 'approve-1', input: { action: 'approve', id: reportId } }),
    });
    assert.equal(approveRes.status, 200);
    const approved = await approveRes.json() as { status: string; error?: string };
    assert.equal(approved.status, 'completed', approved.error);

    const deliverRes = await fetch(`${url}/api/run`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ runId: 'deliver-1', input: { action: 'deliver', id: reportId } }),
    });
    assert.equal(deliverRes.status, 200);
    const delivered = await deliverRes.json() as { status: string; error?: string; value?: { delivery?: { receipt: { status: string; filename: string } } } };
    assert.equal(delivered.status, 'completed', delivered.error);
    assert.equal(delivered.value?.delivery?.receipt.status, 'confirmed');
    const diskContent = await readFile(join(directory, '.course-reports', delivered.value!.delivery!.receipt.filename), 'utf8');
    assert.ok(diskContent.includes('19900'));
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = new Promise(done => child.once('exit', done));
      child.kill('SIGTERM');
      await exited;
    }
    await rm(directory, { recursive: true, force: true });
    assert.equal(stderr, '');
  }
});
