import type { ReactNode } from 'react';
import type { ProjectScenario, ProjectSource, SandboxResult, TraceEvent } from '../../lib/execution/types';
import type { ContextStore } from '../../lib/project-course/context-store';
import type { ReportDecision, ReportRecord } from '../../lib/project-course/report-store';

export type WorkbenchHostKind = 'web' | 'standalone';
export type XrayTab = 'trace' | 'source' | 'fault' | 'eval';
export type MobileTab = 'chat' | 'ledger' | 'xray';

export interface ProjectCapabilities {
  session: boolean;
  preferences: boolean;
  report: boolean;
  task: boolean;
  mcp: boolean;
  analysis: boolean;
  resilience: boolean;
  evaluation: boolean;
}

export function detectProjectCapabilities(project: ProjectSource | null | undefined): ProjectCapabilities {
  const files = project?.files ?? {};
  const has = (path: string) => Object.hasOwn(files, path);
  return {
    session: has('src/conversation.ts') || has('src/context-session.ts'),
    preferences: has('src/memory.ts') || has('src/memory-contract.ts'),
    report: has('src/report-approval.ts') || has('src/report.ts'),
    task: has('src/task-run.ts') || has('src/task-contract.ts'),
    mcp: has('src/mcp-transport.ts') || has('src/mcp-client.ts'),
    analysis: has('src/analysis-tool.ts') || has('src/analysis-run.ts'),
    resilience: has('src/retry-run.ts') || has('src/circuit-read.ts') || has('src/hostile-evidence.ts'),
    evaluation: has('src/evaluation.ts') || has('src/evaluation-rules.ts'),
  };
}

export function prioritizedSourceFiles(project: ProjectSource): string[] {
  const keys = Object.keys(project.files);
  const preferred = [
    project.entry,
    'src/sales-query.ts',
    'src/report-approval.ts',
    'src/task-run.ts',
    'src/mcp-transport.ts',
    'src/analysis-tool.ts',
    'src/analysis-repair-tool.ts',
    'src/retry-run.ts',
    'src/circuit-read.ts',
    'src/hostile-evidence.ts',
    'src/evaluation.ts',
  ];
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const path of preferred) {
    if (Object.hasOwn(project.files, path) && !seen.has(path)) {
      seen.add(path);
      ordered.push(path);
    }
  }
  for (const path of keys) {
    if (!seen.has(path)) {
      seen.add(path);
      ordered.push(path);
    }
  }
  return ordered;
}

export interface StageOption {
  key: string;
  stageCode: string;
  label: string;
  version: string;
  lessonHref: string;
  lessonLabel: string;
  defaultInput?: string;
}

export interface ConversationStateView {
  enabled: boolean;
  state: ReturnType<ContextStore['getSnapshot']>;
  busy?: boolean;
  onCreate: () => void | Promise<void>;
  onSelect: (id: string) => void | Promise<void>;
  onRetry: () => void | Promise<void>;
}

export interface ModelStatusView {
  mode: 'simulated' | 'real';
  canUseReal: boolean;
  statusLine: string;
  detailText: string;
  realBadgeLabel?: string;
  onChangeMode: (mode: 'simulated' | 'real') => void;
  configAction?: ReactNode;
}

export interface ReportHostIO {
  list: () => Promise<ReportRecord[]>;
  review: (id: string, binding: string, decision: ReportDecision) => Promise<unknown>;
}

export interface TaskListItem {
  id: string;
  revision: number;
}

export interface TaskHostIO {
  list: () => Promise<TaskListItem[]>;
}

export interface ParsedFactRow {
  rowIds: string[];
  amountCents?: number;
  month?: string;
  region?: string;
  channel?: string;
  dataset?: string;
  status?: string;
  quantity?: number;
}

export interface BusinessTurn {
  id: string;
  sessionId: string;
  createdAt: string;
  prompt: string;
  intentLabel?: string;
  scopeBadge?: string;
  mode: 'simulated' | 'real';
  scenario: ProjectScenario;
  running?: boolean;
  result: SandboxResult | null;
  events: TraceEvent[];
  reportId?: string;
  taskId?: string;
}

export interface BusinessAssistantHostCopy {
  ledgerStorageTag: string;
  taskStoragePath: string;
  pendingReportBadge: string;
  approvedReportBadge: string;
  primaryApproveDeliverLabel: string;
  deliveredLedgerPill: string;
  deliveredReportBadge: (filename?: string, status?: string) => string;
  deliveredReceiptTitle: (status?: string) => string;
  deliveredReceiptBody: (filename?: string, message?: string) => string;
  mcpTransportLabel: string;
  sourceHeaderTitle: string;
  sourceHeaderBadge?: string;
  sourceHeaderDescription: string;
  welcomeHostSummary: string;
}

export function getHostCopy(host: WorkbenchHostKind): BusinessAssistantHostCopy {
  if (host === 'standalone') {
    return {
      ledgerStorageTag: '本地磁盘',
      taskStoragePath: '.course-tasks/records.json',
      pendingReportBadge: '待人工审批 · 尚未写入磁盘',
      approvedReportBadge: '已批准版本 · 待写本机文件',
      primaryApproveDeliverLabel: '批准并交付本机文件',
      deliveredLedgerPill: '已写入',
      deliveredReportBadge: (filename, status) =>
        status === 'confirmed'
          ? `已确认写入 · ${filename ?? 'report.json'}`
          : status === 'unknown'
            ? `写入结果未知 · ${filename ?? '请核对本地文件'}`
            : `待重试交付 · ${filename ?? ''}`,
      deliveredReceiptTitle: status =>
        status === 'confirmed'
          ? '本机交付回执（confirmed）：'
          : '本机交付状态：',
      deliveredReceiptBody: (filename, message) =>
        filename
          ? `本地宿主已写入并读回核对 .course-reports/${filename}，重复点击将直接复用原回执。${message ? ` ${message}` : ''}`
          : message || '请核对 .course-reports/ 目录中的实际文件。',
      mcpTransportLabel: 'MCP HTTP 子进程只读查询',
      sourceHeaderTitle: '本地工程目录状态',
      sourceHeaderBadge: 'project/ 热加载',
      sourceHeaderDescription: '本地修改 project/ 下的 TypeScript 文件后，再次提问即重新加载执行。',
      welcomeHostSummary: '本地独立 Node 服务（127.0.0.1:4102）· 隔离 QuickJS 子进程与真实 MCP 进程',
    };
  }
  return {
    ledgerStorageTag: ':experience',
    taskStoragePath: 'localStorage (:experience)',
    pendingReportBadge: '待人工审批 · 沙箱未登记',
    approvedReportBadge: '已批准版本 · 待生成预览',
    primaryApproveDeliverLabel: '批准并生成下载预览',
    deliveredLedgerPill: '已登记',
    deliveredReportBadge: (_filename, status) =>
      status === 'unknown'
        ? '沙箱回执未知 · 请检查下载'
        : '已登记沙箱回执 · 可下载预览',
    deliveredReceiptTitle: () => '沙箱预览回执（requested）：',
    deliveredReceiptBody: (filename, message) =>
      `已在浏览器 :experience 独立账本登记批准绑定，并生成 ${filename ?? 'report.json'} 浏览器预览下载（不写入宿主机磁盘）。${message ? ` ${message}` : ''}`,
    mcpTransportLabel: '内存 MCP 协议',
    sourceHeaderTitle: '阶段参考版本（S1 至 S10）',
    sourceHeaderDescription: '切换 S1 至 S10 阶段参考版本，对照前台业务能力与当前解锁源码。',
    welcomeHostSummary: '浏览器隔离 QuickJS 沙箱 · 数据写入独立 :experience 命名空间，不影响课程记录',
  };
}

export function extractFactsFromValue(value: unknown): ParsedFactRow[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const obj = value as Record<string, unknown>;
  const rawList = Array.isArray(obj.facts)
    ? obj.facts
    : obj.report && typeof obj.report === 'object' && Array.isArray((obj.report as Record<string, unknown>).facts)
      ? (obj.report as Record<string, unknown>).facts as unknown[]
      : [];
  const rows: ParsedFactRow[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    const filters = rec.filters && typeof rec.filters === 'object' && !Array.isArray(rec.filters)
      ? rec.filters as Record<string, unknown>
      : {};
    const rowIds = Array.isArray(rec.rowIds)
      ? rec.rowIds.map(String)
      : typeof rec.source === 'string'
        ? [rec.source]
        : typeof rec.id === 'string'
          ? [rec.id]
          : [];
    rows.push({
      rowIds,
      amountCents: typeof rec.amountCents === 'number' ? rec.amountCents : undefined,
      month: typeof filters.month === 'string' ? filters.month : typeof rec.month === 'string' ? rec.month : undefined,
      region: typeof filters.region === 'string' ? filters.region : typeof rec.region === 'string' ? rec.region : undefined,
      channel: typeof filters.channel === 'string' ? filters.channel : typeof rec.channel === 'string' ? rec.channel : undefined,
      dataset: typeof rec.dataset === 'string' ? rec.dataset : undefined,
      status: typeof rec.status === 'string' ? rec.status : undefined,
      quantity: typeof rec.quantity === 'number' ? rec.quantity : undefined,
    });
  }
  return rows;
}

export function extractErrorsFromValue(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj.errors)) return [];
  return obj.errors.map(item => {
    if (typeof item === 'string') return item;
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const code = typeof rec.code === 'string' ? `${rec.code}: ` : '';
      const msg = typeof rec.message === 'string' ? rec.message : JSON.stringify(rec);
      return code + msg;
    }
    return String(item);
  });
}

export function extractAnswerText(result: SandboxResult | null): string | null {
  if (!result) return null;
  const val = result.value;
  if (typeof val === 'string' && val.trim()) return val;
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    if (typeof obj.answer === 'string' && obj.answer.trim()) return obj.answer;
    if (typeof obj.message === 'string' && obj.message.trim()) return obj.message;
    if (typeof obj.summary === 'string' && obj.summary.trim()) return obj.summary;
    if (obj.report && typeof obj.report === 'object' && !Array.isArray(obj.report)) {
      const rep = obj.report as Record<string, unknown>;
      if (typeof rep.body === 'string' && rep.body.trim()) return rep.body;
    }
    if ('record' in obj || 'task' in obj || 'delivery' in obj || 'facts' in obj) {
      return null;
    }
  }
  if (result.status === 'completed' && result.outputText?.trim()) {
    const trimmed = result.outputText.trim();
    if (!trimmed.startsWith('{') && !trimmed.includes('{"answer":')) return trimmed;
  }
  return null;
}

export function formatCents(cents: number): string {
  const formatted = cents.toLocaleString('en-US');
  const yuan = (cents / 100).toFixed(2);
  return `${formatted} 分（¥${yuan}）`;
}

export function shortRecordId(prefix: 'RPT' | 'TSK', rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6).toUpperCase();
  return `${prefix}-${clean || '0000'}`;
}
