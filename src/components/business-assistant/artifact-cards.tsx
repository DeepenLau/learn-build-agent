'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, FileCheck2, FileCode2, FileText, X } from 'lucide-react';
import type { AnalysisArtifact, AnalysisResult, AnalysisSnapshot } from '../../lib/analysis/types';
import type { SandboxResult, SourceLocation, TraceEvent } from '../../lib/execution/types';
import type { ReportDecision, ReportRecord } from '../../lib/project-course/report-store';
import {
  extractFactsFromValue,
  formatCents,
  getHostCopy,
  shortRecordId,
  type WorkbenchHostKind,
} from './types';
import { LightweightCodePane } from './code-pane';

const asRecord = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

function parseArtifactJson(raw: string): { title?: string; body?: string; facts?: ReturnType<typeof extractFactsFromValue> } | null {
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Record<string, unknown>;
    const report = obj.report && typeof obj.report === 'object' && !Array.isArray(obj.report)
      ? (obj.report as Record<string, unknown>)
      : obj;
    return {
      title: typeof report.title === 'string' ? report.title : undefined,
      body: typeof report.body === 'string' ? report.body : typeof report.summary === 'string' ? report.summary : undefined,
      facts: extractFactsFromValue(report),
    };
  } catch {
    return null;
  }
}

export function ReportApprovalCard({
  host,
  record,
  disabled,
  readonlyMobile,
  popped,
  onApproveAndDeliver,
  onAction,
  onJumpSource,
}: {
  host: WorkbenchHostKind;
  record: ReportRecord;
  disabled: boolean;
  readonlyMobile: boolean;
  popped: boolean;
  onApproveAndDeliver: (record: ReportRecord) => void | Promise<void>;
  onAction: (record: ReportRecord, action: 'approve' | 'reject' | 'revoke' | 'cancel' | 'request' | 'deliver' | 'inspect', decision?: ReportDecision) => void | Promise<void>;
  onJumpSource?: (file: string, line: number) => void;
}) {
  const copy = getHostCopy(host);
  const subject = record.state.subject;
  const parsed = parseArtifactJson(subject.artifact);
  const decision = record.grant?.decision;
  const effect = record.effect;
  const isDelivered = Boolean(effect && (effect.status === 'confirmed' || effect.status === 'requested' || effect.status === 'unknown'));
  const isApproved = !isDelivered && decision === 'approved';
  const isRejected = !isDelivered && (decision === 'rejected' || decision === 'revoked' || decision === 'cancelled');
  const isSettled = isDelivered || isApproved;

  const badge = isDelivered ? (
    <span className={`baw-pill baw-pill-agent${popped ? ' baw-pop-once' : ''}`}>
      {copy.deliveredReportBadge(effect?.filename, effect?.status)}
    </span>
  ) : isApproved ? (
    <span className={`baw-pill baw-pill-agent${popped ? ' baw-pop-once' : ''}`}>
      {copy.approvedReportBadge}
    </span>
  ) : isRejected ? (
    <span className="baw-pill baw-pill-danger">
      {decision === 'rejected' ? '已拒绝此版本' : decision === 'revoked' ? '已撤销批准' : '已取消交付'}
    </span>
  ) : (
    <span className="baw-pill baw-pill-amber">{copy.pendingReportBadge}</span>
  );

  // Once approved/delivered, clear pending expiration countdown completely.
  const validityText = isDelivered
    ? '核准归档 · 绑定已锁定'
    : isApproved
      ? '人工核准 · 已签字绑定'
      : isRejected
        ? '审批状态 · 已关闭'
        : `有效期至 ${new Date(subject.expiresAt).toLocaleTimeString('zh-CN', { hour12: false })}`;

  const caveatText = isSettled
    ? '人工审读已通过 · 事实与绑定摘要已锁定。'
    : isRejected
      ? '该版本已关闭，未执行文件写入。'
      : '程序已核对事实字段；正文中的解释与表达仍需人工审读。';

  return (
    <section className="baw-artifact-card" aria-label="经营报告审批单">
      <div className="baw-artifact-head">
        <div className="baw-artifact-title">
          <FileText size={15} aria-hidden="true" />
          <span>经营报告审批单 · {subject.parameters.question}</span>
        </div>
        {badge}
      </div>

      <div className="baw-artifact-body">
        <div className="baw-artifact-meta baw-mono">
          <span>标识：{shortRecordId('RPT', subject.reportId)} (v{subject.reportVersion})</span>
          <span>接收方：{subject.recipient}</span>
          <span>范围：{subject.scope}</span>
          <span>版本：{subject.project.version}</span>
          <span>{validityText}</span>
        </div>

        <div className="baw-report-doc">
          {parsed?.title ? <h3>{parsed.title}</h3> : null}
          {parsed?.body ? <p>{parsed.body}</p> : null}
          {parsed?.facts && parsed.facts.length > 0 ? (
            <div className="baw-facts-ledger" aria-label="报告核对事实">
              {parsed.facts.map((fact, idx) => (
                <div key={idx} className="baw-facts-row">
                  <div className="baw-fact-left">
                    {fact.rowIds.map(id => (
                      <span key={id} className="baw-fact-id">{id}</span>
                    ))}
                    <span>
                      {[fact.month, fact.region, fact.channel].filter(Boolean).join(' · ') || '已核对记录'}
                    </span>
                  </div>
                  {fact.amountCents !== undefined ? (
                    <span className="baw-fact-amount">{formatCents(fact.amountCents)}</span>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}
          <details style={{ marginTop: 8 }}>
            <summary style={{ cursor: 'pointer', fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
              查看待审批 JSON 原文
            </summary>
            <pre className="baw-json-pre" style={{ marginTop: 6 }}>{subject.artifact}</pre>
          </details>
        </div>

        {isDelivered && effect ? (
          <div className="baw-notice emerald baw-receipt-in" role="status">
            <strong>{copy.deliveredReceiptTitle(effect.status)}</strong>
            <span>{copy.deliveredReceiptBody(effect.filename, effect.message)}</span>
          </div>
        ) : null}
      </div>

      <div className="baw-artifact-foot">
        <span className="baw-caveat">{caveatText}</span>
        <div className="baw-artifact-actions">
          {readonlyMobile ? (
            <span className="baw-pill baw-pill-neutral">只读预览 · 请在桌面端执行审批</span>
          ) : isDelivered ? (
            <>
              <button
                type="button"
                className="baw-btn baw-btn-sm"
                disabled={disabled}
                onClick={() => void onAction(record, 'inspect')}
              >
                刷新报告记录
              </button>
              {onJumpSource ? (
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  onClick={() => onJumpSource('src/report-approval.ts', 1)}
                >
                  查看审批守卫源码
                </button>
              ) : null}
            </>
          ) : (
            <>
              <button
                type="button"
                className="baw-btn baw-btn-primary baw-btn-sm"
                disabled={disabled}
                onClick={() => void onApproveAndDeliver(record)}
              >
                {copy.primaryApproveDeliverLabel}
              </button>
              {!isApproved && !isRejected ? (
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  disabled={disabled}
                  onClick={() => void onAction(record, 'approve', 'approved')}
                >
                  仅批准
                </button>
              ) : null}
              {isApproved ? (
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  disabled={disabled}
                  onClick={() => void onAction(record, 'revoke', 'revoked')}
                >
                  撤销批准
                </button>
              ) : null}
              {!isRejected ? (
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  disabled={disabled}
                  onClick={() => void onAction(record, 'reject', 'rejected')}
                >
                  拒绝
                </button>
              ) : (
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  disabled={disabled}
                  onClick={() => void onAction(record, 'request')}
                >
                  重新请求审批
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export const TASK_POSITIONS = [
  'query',
  'report',
  'partial-report',
  'partial',
  'approval',
  'delivery',
  'complete',
  'needs-review',
  'blocked',
] as const;

export type RealTaskPosition = (typeof TASK_POSITIONS)[number];

export function taskStepIndex(position: string): number {
  if (position === 'saved' || position === 'start' || position === 'init') return 1;
  if (position === 'query' || position === 'queried' || position === 'blocked') return 2;
  if (
    position === 'report' ||
    position === 'partial-report' ||
    position === 'approval' ||
    position === 'awaiting-approval' ||
    position === 'pending' ||
    position === 'partial' ||
    position === 'needs-review'
  ) {
    return 3;
  }
  if (
    position === 'delivery' ||
    position === 'complete' ||
    position === 'delivered' ||
    position === 'completed' ||
    position === 'done'
  ) {
    return 4;
  }
  return 2;
}

export function isTaskTerminalPosition(position: string): boolean {
  return taskStepIndex(position) >= 4;
}

export function TaskCheckpointCard({
  host,
  taskId,
  revision,
  taskValue,
  linkedReport,
  disabled,
  readonlyMobile,
  onResume,
  onInspect,
  onRequestApproval,
  onReviewAndResume,
}: {
  host: WorkbenchHostKind;
  taskId: string;
  revision: number;
  taskValue: Record<string, unknown>;
  linkedReport?: ReportRecord;
  disabled: boolean;
  readonlyMobile: boolean;
  onResume: (taskId: string, steps: number) => void | Promise<void>;
  onInspect: (taskId: string) => void | Promise<void>;
  onRequestApproval: (taskId: string) => void | Promise<void>;
  onReviewAndResume: (taskId: string, report: ReportRecord, decision: ReportDecision) => void | Promise<void>;
}) {
  const copy = getHostCopy(host);
  const position = typeof taskValue.position === 'string' ? taskValue.position : 'query';
  const retry = asRecord(taskValue.retry);
  const isHandoff = retry.status === 'handoff';
  const handoff = asRecord(retry.handoff);
  const stepNum = taskStepIndex(position);
  const isTerminal = isTaskTerminalPosition(position);
  const facts = extractFactsFromValue(taskValue);
  const totalFactsCents = facts.reduce((sum, item) => sum + (item.amountCents ?? 0), 0);

  return (
    <section className="baw-artifact-card" aria-label="持久业务任务检查点">
      <div className="baw-artifact-head">
        <div className="baw-artifact-title">
          <FileCheck2 size={15} aria-hidden="true" />
          <span>持久任务检查点 · <span className="baw-mono">{shortRecordId('TSK', taskId)}</span></span>
        </div>
        {isHandoff ? (
          <span className="baw-pill baw-pill-amber">自动重试已交接人工（handoff）</span>
        ) : position === 'partial' ? (
          <span className="baw-pill baw-pill-amber">部分结果 · 待人工处理</span>
        ) : position === 'needs-review' ? (
          <span className="baw-pill baw-pill-amber">交付待人工核对</span>
        ) : (
          <span className="baw-pill baw-pill-agent baw-mono">
            修订 rev {revision} · 位置 {position}
          </span>
        )}
      </div>

      <div className="baw-artifact-body">
        <div className="baw-task-stepper" aria-label="四步任务状态轨">
          <div className={`baw-step-node ${stepNum >= 1 ? 'done' : ''}`}>
            <strong>1. 保存问题</strong>
            已锁定问题与授权摘要
          </div>
          <div className={`baw-step-node ${stepNum > 2 ? 'done' : stepNum === 2 ? 'current' : ''}`}>
            <strong>2. 查询事实</strong>
            {facts.length > 0 ? `已冻结 ${totalFactsCents.toLocaleString('en-US')} 分（免重查）` : '核对并冻结销售事实'}
          </div>
          <div className={`baw-step-node ${isHandoff ? 'handoff' : stepNum > 3 ? 'done' : stepNum === 3 ? 'current' : ''}`}>
            <strong>3. 生成待审报告</strong>
            {isHandoff ? '退避耗尽已转人工交接' : stepNum >= 3 ? '报告绑定已写入账本' : '等待生成报告草稿'}
          </div>
          <div className={`baw-step-node ${stepNum >= 4 ? 'done' : ''}`}>
            <strong>4. 审批与交付</strong>
            {position === 'complete' || position === 'completed' || position === 'delivered' || position === 'done'
              ? '已复用回执完成交付'
              : position === 'delivery'
                ? '已批准并进入交付阶段'
                : '等待人工批准后交付'}
          </div>
        </div>

        {isHandoff ? (
          <div className="baw-notice danger" role="status">
            <strong>人工交接单（{String(handoff.code ?? 'handoff')}）：</strong>
            {String(handoff.reason ?? '自动重试已达上限。')} 已冻结前序事实与首错诊断，继续不会重跑已耗尽的自动链。
          </div>
        ) : null}

        {position === 'partial' ? (
          <div className="baw-notice amber" role="status">
            当前为部分结果，已保存已有事实与缺项，尚未生成或交付已批准文件。
          </div>
        ) : null}

        {position === 'needs-review' ? (
          <div className="baw-notice amber" role="status">
            交付回执状态未知，需要人工打开实际文件核对内容与标识；本记录不会自动重复写入。
          </div>
        ) : null}

        {linkedReport ? (
          <div className="baw-notice" style={{ background: 'var(--baw-canvas)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
              <strong>关联报告账本 · {shortRecordId('RPT', linkedReport.state.subject.reportId)}</strong>
              <span className="baw-mono" style={{ fontSize: 12, color: 'var(--baw-fg-muted)' }}>
                状态：{String(linkedReport.state.status)} · 决定：{linkedReport.grant?.decision ?? '尚未决定'}
              </span>
            </div>
            {!readonlyMobile ? (
              <div className="baw-artifact-actions">
                {(['approved', 'rejected', 'revoked', 'cancelled'] as const).map(decision => (
                  <button
                    key={decision}
                    type="button"
                    className={decision === 'approved' ? 'baw-btn baw-btn-primary baw-btn-sm' : 'baw-btn baw-btn-sm'}
                    disabled={disabled}
                    onClick={() => void onReviewAndResume(taskId, linkedReport, decision)}
                  >
                    {{ approved: '批准任务报告', rejected: '拒绝任务报告', revoked: '撤销批准', cancelled: '取消交付' }[decision]}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <details>
          <summary style={{ cursor: 'pointer', fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
            查看任务检查点 JSON 与已保存事实
          </summary>
          <pre className="baw-json-pre" style={{ marginTop: 6 }}>{JSON.stringify(taskValue, null, 2)}</pre>
        </details>
      </div>

      <div className="baw-artifact-foot">
        <span className="baw-caveat baw-mono">存储：{copy.taskStoragePath}</span>
        <div className="baw-artifact-actions">
          {readonlyMobile ? (
            <span className="baw-pill baw-pill-neutral">桌面端可恢复推进</span>
          ) : (
            <>
              <button
                type="button"
                className="baw-btn baw-btn-primary baw-btn-sm"
                disabled={disabled || isTerminal}
                onClick={() => void onResume(taskId, 1)}
              >
                {isTerminal ? '四阶段已完成' : '推进下一阶段'}
              </button>
              <button
                type="button"
                className="baw-btn baw-btn-sm"
                disabled={disabled || isTerminal}
                onClick={() => void onResume(taskId, 2)}
              >
                推进两阶段
              </button>
              <button
                type="button"
                className="baw-btn baw-btn-sm"
                disabled={disabled}
                onClick={() => void onRequestApproval(taskId)}
              >
                重新请求审批
              </button>
              <button
                type="button"
                className="baw-btn baw-btn-sm"
                disabled={disabled}
                onClick={() => void onInspect(taskId)}
              >
                读取检查点
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function parseAnalysisSnapshot(value: unknown): AnalysisSnapshot | undefined {
  const data = asRecord(value);
  if (
    typeof data.id !== 'string' ||
    data.file !== 'analysis.ts' ||
    typeof data.code !== 'string' ||
    data.code.length > 4096 ||
    typeof data.dataDigest !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.dataDigest) ||
    typeof data.sourceDigest !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.sourceDigest)
  ) {
    return undefined;
  }
  return data as unknown as AnalysisSnapshot;
}

function parseAnalysisArtifact(value: unknown, id: string): AnalysisArtifact | undefined {
  const data = asRecord(value);
  if (
    data.id !== id ||
    data.mediaType !== 'application/json' ||
    typeof data.name !== 'string' ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}\.json$/.test(data.name) ||
    typeof data.content !== 'string' ||
    data.content.length > 32000 ||
    typeof data.sha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.sha256)
  ) {
    return undefined;
  }
  try { JSON.parse(data.content); } catch { return undefined; }
  return data as unknown as AnalysisArtifact;
}

function parseAnalysisLocation(value: unknown, code: string): SourceLocation | undefined {
  const data = asRecord(value);
  const lines = code.split('\n');
  if (
    data.file !== 'analysis.ts' ||
    !Number.isSafeInteger(data.line) ||
    Number(data.line) < 1 ||
    Number(data.line) > lines.length ||
    !Number.isSafeInteger(data.column) ||
    Number(data.column) < 1 ||
    Number(data.column) > lines[Number(data.line) - 1].length + 1
  ) {
    return undefined;
  }
  return data as unknown as SourceLocation;
}

export function AnalysisArtifactCards({
  events,
  running,
  result,
}: {
  events: TraceEvent[];
  running: boolean;
  result: SandboxResult | null;
}) {
  const [inspecting, setInspecting] = useState<{ snapshot: AnalysisSnapshot; line: number } | null>(null);
  const urls = useRef(new Set<string>());
  useEffect(() => {
    const active = urls.current;
    return () => {
      for (const url of active) URL.revokeObjectURL(url);
      active.clear();
    };
  }, []);

  const starts = events
    .filter(event => event.kind === 'analysis-start')
    .flatMap(event => {
      const source = parseAnalysisSnapshot(event.output);
      return source ? [{ event, source }] : [];
    });

  if (!starts.length) return null;

  function downloadArtifact(file: AnalysisArtifact) {
    const url = URL.createObjectURL(new Blob([file.content], { type: file.mediaType }));
    urls.current.add(url);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      urls.current.delete(url);
    }, 1000);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {starts.map(({ event, source }) => {
        const raw = asRecord(events.find(item => item.kind === 'analysis-result' && item.operationId === source.id)?.output);
        const completedSnapshot = parseAnalysisSnapshot(raw.snapshot);
        const complete = completedSnapshot?.id === source.id &&
          completedSnapshot.sourceDigest === source.sourceDigest &&
          ['completed', 'failed', 'limited', 'stopped'].includes(String(raw.status))
          ? (raw as unknown as AnalysisResult)
          : undefined;
        const file = parseAnalysisArtifact(complete?.artifact, source.id);
        const failure = asRecord(complete?.failure);
        const position = parseAnalysisLocation(failure.source, source.code);
        const status = complete?.status ?? (running ? 'running' : result?.status ?? 'incomplete');
        const binding = asRecord(source.repairOf);
        const original = starts.find(
          item => item.source.id === binding.id &&
            item.source.sourceDigest === binding.baseDigest &&
            item.source.dataDigest === source.dataDigest,
        )?.source;
        const patchLines = original
          ? Array.from(
            { length: Math.max(original.code.split('\n').length, source.code.split('\n').length) },
            (_, idx) => {
              const before = original.code.split('\n')[idx];
              const after = source.code.split('\n')[idx];
              return before === after ? '' : `第 ${idx + 1} 行\n- ${before ?? ''}\n+ ${after ?? ''}`;
            },
          ).filter(Boolean).join('\n')
          : '';
        const isViewingCode = inspecting?.snapshot.id === source.id;

        return (
          <section key={source.id} className="baw-artifact-card" aria-label="受限分析 JSON 产物">
            <div className="baw-artifact-head">
              <div className="baw-artifact-title">
                <FileCode2 size={15} aria-hidden="true" />
                <span className="baw-mono">{file?.name ?? `analysis.ts · ${source.sourceDigest.slice(0, 10)}`}</span>
              </div>
              <span className={`baw-pill ${status === 'completed' ? 'baw-pill-agent' : status === 'running' ? 'baw-pill-neutral' : 'baw-pill-amber'}`}>
                {status === 'completed'
                  ? (Array.isArray(source.regressions) ? `当前数据 + ${source.regressions.length} 项回归核对通过` : '受限分析完成')
                  : ({ failed: '执行失败', limited: '达到资源上限', stopped: '已停止', running: '分析中', incomplete: '未完成' }[status] ?? status)}
              </span>
            </div>

            <div className="baw-artifact-body">
              <div className="baw-artifact-meta baw-mono">
                {file ? <span>SHA-256：{file.sha256.slice(0, 16)}…{file.sha256.slice(-8)}</span> : <span>片段摘要：{source.sourceDigest.slice(0, 14)}</span>}
                <span>调用：{event.callId ?? 'analyze_sales'}</span>
                {original ? <span>单行修复：repair_analysis</span> : null}
              </div>

              {typeof failure.message === 'string' ? (
                <div className="baw-notice danger">
                  <strong>{{ compile: '编译错误', runtime: '运行异常', resource: '资源限制', cancel: '已取消' }[String(failure.kind)] ?? '分析失败'}：</strong>
                  {failure.message}
                </div>
              ) : null}

              {original && patchLines ? (
                <details>
                  <summary style={{ cursor: 'pointer', fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>
                    查看本次 repair_analysis 单行补丁差异
                  </summary>
                  <pre className="baw-json-pre" style={{ marginTop: 6 }}>{patchLines}</pre>
                </details>
              ) : null}

              {isViewingCode ? (
                <div className="baw-code-stage">
                  <div className="baw-code-head">
                    <span className="baw-mono">analysis.ts（独立 QuickJS 子沙箱快照）</span>
                    <button type="button" className="baw-btn baw-btn-sm" onClick={() => setInspecting(null)}>
                      收起片段
                    </button>
                  </div>
                  <div className="baw-code-viewport">
                    <LightweightCodePane code={source.code} filePath="analysis.ts" focusLine={inspecting.line} />
                  </div>
                </div>
              ) : null}

              {file ? <pre className="baw-json-pre">{file.content}</pre> : null}
            </div>

            <div className="baw-artifact-foot">
              <span className="baw-caveat">独立 QuickJS 子沙箱执行，产物通过浏览器 Blob 下载，与报告审批仓库分离。</span>
              <div className="baw-artifact-actions">
                <button
                  type="button"
                  className="baw-btn baw-btn-sm"
                  onClick={() => setInspecting(isViewingCode ? null : { snapshot: source, line: position?.line ?? 1 })}
                >
                  {position ? `定位 analysis.ts:${position.line}` : isViewingCode ? '隐藏分析代码' : '查看分析片段'}
                </button>
                {file ? (
                  <button
                    type="button"
                    className="baw-btn baw-btn-primary baw-btn-sm"
                    onClick={() => downloadArtifact(file)}
                  >
                    <Download size={13} aria-hidden="true" />
                    下载 {file.name}
                  </button>
                ) : null}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

const PREF_CHOICES = {
  report_length: [['brief', '简短（brief）'], ['detailed', '详细（detailed）']],
  report_format: [['paragraphs', '段落（paragraphs）'], ['bullets', '要点（bullets）']],
  answer_language: [['zh', '中文（zh）'], ['en', '英文（en）']],
} as const;

export function PreferencesModal({
  open,
  question,
  disabled,
  onClose,
  onExecute,
  onEntriesUpdated,
}: {
  open: boolean;
  question: string;
  disabled: boolean;
  onClose: () => void;
  onExecute: (command: unknown) => Promise<SandboxResult | undefined>;
  onEntriesUpdated?: (count: number) => void;
}) {
  const [prefKey, setPrefKey] = useState<keyof typeof PREF_CHOICES>('report_length');
  const [prefValue, setPrefValue] = useState<string>('brief');
  const [keywords, setKeywords] = useState('销售,报告');
  const [ttl, setTtl] = useState(7 * 86400000);
  const [consent, setConsent] = useState(false);
  const [entries, setEntries] = useState<Record<string, unknown>[]>([]);
  const [completeList, setCompleteList] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function act(action: 'remember' | 'list-memory' | 'recall-memory' | 'correct-memory' | 'remember-observation') {
    if (disabled || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const common = {
        id: crypto.randomUUID(),
        keywords: keywords.split(/[,，]/).map(word => word.trim()).filter(Boolean),
        explicit: consent,
        reusable: consent,
        ttlMs: ttl,
      };
      const input =
        action === 'list-memory'
          ? { action }
          : action === 'recall-memory'
            ? { action, query: question }
            : action === 'remember-observation'
              ? { action, ...common, question }
              : action === 'correct-memory'
                ? {
                  action,
                  ...common,
                  kind: 'preference',
                  key: prefKey,
                  value: prefValue,
                  oldIds: entries
                    .filter(entry => entry.kind === 'preference' && entry.key === prefKey && !entry.supersededBy)
                    .map(entry => entry.id),
                }
                : { action, ...common, kind: 'preference', key: prefKey, value: prefValue };

      const result = await onExecute(input);
      if (!result || result.status !== 'completed') {
        throw new Error(result?.error ?? '偏好命令尚未完成');
      }
      const memory = asRecord(asRecord(result.value).memory);
      if (typeof memory.status !== 'string') {
        throw new Error('当前工程版本尚未接通记忆命令入口。');
      }
      setMessage(`核心返回：${memory.status}${memory.error ? ` · ${String(memory.error)}` : ''}。`);
      setCompleteList(action === 'list-memory');
      const nextEntries = Array.isArray(memory.entries)
        ? memory.entries.map(asRecord)
        : memory.entry
          ? [asRecord(memory.entry)]
          : [];
      setEntries(nextEntries);
      if (action === 'list-memory' || action === 'remember' || action === 'correct-memory') {
        const activeCount = nextEntries.filter(item => !item.supersededBy).length;
        onEntriesUpdated?.(activeCount);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '偏好操作失败');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <div
      className="baw-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="baw-pref-title"
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="baw-modal-card">
        <div className="baw-modal-head">
          <span id="baw-pref-title">跨会话偏好与历史观察</span>
          <button type="button" className="baw-btn baw-btn-ghost baw-btn-icon" aria-label="关闭偏好弹窗" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div className="baw-modal-body">
          <p style={{ margin: 0, color: 'var(--baw-fg-muted)' }}>
            普通问答不会自动保存偏好。勾选明确同意后，才会调用当前工程的 <span className="baw-mono">remember / correct-memory</span> 命令；记忆与会话、报告审批及任务检查点分开保存。
          </p>

          <div className="baw-form-row">
            <label className="baw-form-field">
              偏好键
              <select
                aria-label="偏好键"
                value={prefKey}
                onChange={event => {
                  const next = event.target.value as keyof typeof PREF_CHOICES;
                  setPrefKey(next);
                  setPrefValue(PREF_CHOICES[next][0][0]);
                }}
              >
                <option value="report_length">报告长度</option>
                <option value="report_format">报告格式</option>
                <option value="answer_language">回答语言</option>
              </select>
            </label>
            <label className="baw-form-field">
              偏好值
              <select aria-label="偏好值" value={prefValue} onChange={event => setPrefValue(event.target.value)}>
                {PREF_CHOICES[prefKey].map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </label>
            <label className="baw-form-field">
              有效期
              <select aria-label="偏好有效期" value={ttl} onChange={event => setTtl(Number(event.target.value))}>
                <option value={60000}>1 分钟</option>
                <option value={7 * 86400000}>7 天</option>
                <option value={30 * 86400000}>30 天</option>
              </select>
            </label>
          </div>

          <label className="baw-form-field">
            检索关键词（逗号分隔，不要填写密钥或隐私）
            <input
              type="text"
              aria-label="记忆关键词"
              value={keywords}
              onChange={event => setKeywords(event.target.value)}
            />
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 550 }}>
            <input
              type="checkbox"
              aria-label="明确保存可复用信息"
              checked={consent}
              onChange={event => setConsent(event.target.checked)}
            />
            这是我明确希望跨会话复用的表达偏好
          </label>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
            <button type="button" className="baw-btn baw-btn-primary baw-btn-sm" disabled={disabled || busy || !consent} onClick={() => void act('remember')}>
              保存偏好
            </button>
            <button type="button" className="baw-btn baw-btn-sm" disabled={disabled || busy} onClick={() => void act('list-memory')}>
              读取全部记忆
            </button>
            <button type="button" className="baw-btn baw-btn-sm" disabled={disabled || busy} onClick={() => void act('recall-memory')}>
              按当前问题召回
            </button>
            <button type="button" className="baw-btn baw-btn-sm" disabled={disabled || busy || !consent || !completeList} onClick={() => void act('correct-memory')}>
              纠正这个偏好键
            </button>
            <button type="button" className="baw-btn baw-btn-sm" disabled={disabled || busy || !consent} onClick={() => void act('remember-observation')}>
              查询并保留历史观察
            </button>
          </div>

          <p style={{ margin: 0, fontSize: 12, color: 'var(--baw-fg-muted)' }}>
            纠正旧偏好前先点击「读取全部记忆」，核心会关联该键的全部旧条目并拒绝遗漏冲突。
          </p>

          {message ? <div className="baw-notice emerald" role="status">{message}</div> : null}
          {error ? <div className="baw-notice danger" role="alert">{error}</div> : null}

          {entries.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--baw-border)', paddingTop: 10 }}>
              <strong style={{ fontSize: 12.5, color: 'var(--baw-fg-muted)' }}>最近一次记忆命令结果</strong>
              {entries.map(entry => (
                <details key={String(entry.id)} style={{ borderBottom: '1px solid var(--baw-border)', paddingBottom: 6 }}>
                  <summary style={{ cursor: 'pointer', fontSize: 12.5 }}>
                    <span className="baw-mono">{String(entry.kind)} · {String(entry.key)}</span>
                    {entry.supersededBy ? <span className="baw-pill baw-pill-neutral" style={{ marginLeft: 8 }}>已被纠正</span> : null}
                  </summary>
                  <pre className="baw-json-pre" style={{ marginTop: 6 }}>{JSON.stringify(entry, null, 2)}</pre>
                </details>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
