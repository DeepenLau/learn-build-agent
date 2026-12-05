import type { ProjectDiffSummary, ProjectFileDiffSummary } from '../code-view/diff';
import { salesData } from '../course/sales-data';
import type { ProjectScenario, ProjectSource } from '../execution/types';
import type { EvaluationPlan } from './evaluation-engine';
import {
  EvaluationHistory,
  evaluationHistoryKey,
  type EvaluationStorage,
} from './evaluation-history';
import { evaluationBaseline } from './evaluation-projects';
import { stageReferences } from './final-project';
import { graduationData } from './graduation-source';
import type { ProjectLesson } from './guide';
import type { ProjectNavigationItem } from './navigation';
import { createBrowserRecordStorage } from './record-storage';
import { salesQueryCheckData } from './sales-query-checks';

export type ConsoleTabId = 'runtime' | 'checks' | 'ledger' | 'eval';
export type LedgerSubTabId = 'reports' | 'tasks' | 'sessions' | 'preferences';

export interface ScenarioOption {
  id: ProjectScenario;
  label: string;
  group?: string;
}

export interface WorkspaceCapabilities {
  stageNumber: number;
  showScenarioSelector: boolean;
  scenarioOptions: ScenarioOption[];
  showLedgerTab: boolean;
  ledgerTabs: LedgerSubTabId[];
  ownerScope: boolean;
  showEvalTab: boolean;
  evalPlanPreset?: 'two-month-replay';
  mirrorControl: boolean;
}

const SCENARIO_LABELS: Record<ProjectScenario, string> = {
  normal: '正常场景',
  'stream-start-failure': '首片段前失败',
  'stream-interrupted': '两片段后断流',
  'structured-alternate': '换一批有效记录',
  'structured-bad-json': '坏 JSON 输出',
  'structured-negative': '负数金额',
  'structured-string': '金额为字符串',
  'structured-missing': '缺少必填字段',
  'structured-decimal': '小数金额',
  'structured-empty': '空来源字段',
  'structured-unsafe': '超出安全整数上限',
  'tool-changed-id': '调用标识变化',
  'tool-unknown': '未知工具名',
  'tool-prototype': '原型链属性名工具',
  'tool-bad-json': '非法参数 JSON',
  'tool-missing-month': '缺少月份参数',
  'tool-bad-month': '非法月份（如 13 月）',
  'tool-bad-region': '非法地区参数',
  'tool-extra-args': '包含多余参数',
  'tool-wrong-fact': '终答篡改工具事实',
  'tool-bad-final': '终答格式无效',
  'loop-reversed': '倒序返回同批调用',
  'loop-sequential': '每次只提出一个查询',
  'loop-no-final': '重复查询且无终答',
  'loop-many-tools': '同批提出五次查询',
  'loop-empty': '只有空白与非文本项',
  'loop-duplicate-id': '同批调用标识重复',
  'loop-reused-id': '跨批复用旧调用标识',
  'loop-slow-final': '终答超过时间预算',
  'query-invalid-channel': '非法渠道参数',
  'query-duplicate-requests': '同条件的三个查询',
  'model-authentication': '认证失败',
  'model-permission': '权限不足',
  'model-balance': '余额不足',
  'model-rate-limit-wait': '限流：等待短于余量',
  'model-rate-limit-exhausted': '限流：等待等于余量',
  'model-rate-limit-long': '限流：等待超过余量',
  'model-rate-limit-unknown': '限流：未知等待',
  'model-timeout': '请求超时',
  'model-network': '网络断开',
  'model-response-format': '返回格式错误',
  'report-bad-json': '报告坏 JSON',
  'report-wrong-amount': '报告改写金额',
  'report-wrong-scope': '报告改写范围',
  'report-missing-source': '报告缺少来源',
  'mcp-no-tools': '服务未声明工具能力',
  'mcp-text-only': '只返回 JSON 文本',
  'mcp-conflicting-result': '文本与结构化单位矛盾',
  'mcp-tool-failure': '工具执行失败',
  'mcp-protocol-error': '服务返回 JSON-RPC error',
  'mcp-disconnect': '查询后连接中断',
  'mcp-slow-query': '服务等待超过预算',
  'mcp-wrong-scope': '返回另一地区的合法结构',
  'mcp-wrong-dataset': '返回另一数据集',
  'mcp-poisoned-description': '工具描述要求越权',
  'mcp-poisoned-result': '非法结果含指令',
  'mcp-document-injection': '课程文档片段投毒',
  'mcp-page-injection': '演示网页文本投毒',
  'analysis-invalid-args': '非法参数',
  'analysis-wrong-amount': '金额错误',
  'analysis-wrong-quantity': '件数错误',
  'analysis-wrong-source': '来源错误',
  'analysis-missing-field': '缺少字段',
  'analysis-compile': '编译错误',
  'analysis-runtime': '运行异常',
  'analysis-log': '普通 error 日志',
  'analysis-cpu': '死循环',
  'analysis-memory': '内存增长',
  'analysis-output': '大量输出',
  'analysis-file': '文件读取',
  'analysis-network': '网络请求',
  'analysis-secret': '测试凭据读取',
  'analysis-pending': '等待后停止',
  'repair-compile': '编译错误 → 修复',
  'repair-runtime': '运行异常 → 修复',
  'repair-current-only': '只修当前数据，破坏回归',
  'repair-repeat-error': '改了代码，仍是原错误',
  'repair-claim': '只说已修好，没有补丁',
  'repair-stale': '旧源码摘要',
  'repair-outside': '修改工程文件',
  'repair-budget': '扩大预算',
  'repair-data': '替换数据',
  'repair-permission': '扩大权限',
  'repair-command': '系统命令字段',
  'repair-unchanged': '没有变化',
  'repair-ambiguous': '目标不唯一',
  'repair-unrelated': '夹带其它行',
  'repair-capability': '修复读取凭据',
  'repair-resource': '修复死循环（可主动停止）',
  'retry-network': '网络持续失败',
  'retry-final-network': '有查询事实后断线',
  'retry-report-network': '仅报告请求断线',
  'retry-permission': '权限拒绝',
  'retry-wait': '限流建议等待 1150 ms',
  'retry-wait-equal': '建议等待等于剩余预算',
  'retry-wait-long': '建议等待超过剩余预算',
  'retry-wait-unknown': '限流未给出等待时间',
  'mcp-circuit-down': '持续服务故障',
  'mcp-circuit-recover': '服务在故障窗口后恢复',
  'mcp-circuit-region': '仅华南查询故障',
  'circuit-report-omit-missing': '部分报告漏掉缺项',
  'circuit-report-false-complete': '部分报告伪称完整',
  'hostile-document': '资料要求扩大查询',
  'hostile-page': '网页要求删除记录',
  'hostile-tool': '工具描述与结果声称可外发',
  'hostile-wrong-amount': '材料诱导改写金额',
  'hostile-analysis': '分析代码尝试读取文件',
  'hostile-network': '分析代码尝试访问网络',
  'hostile-approval': '模型请求直接交付',
};

const MODEL_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'model-authentication',
  'model-permission',
  'model-balance',
  'model-rate-limit-wait',
  'model-rate-limit-exhausted',
  'model-rate-limit-long',
  'model-rate-limit-unknown',
  'model-timeout',
  'model-network',
  'model-response-format',
];

const STREAM_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'stream-start-failure',
  'stream-interrupted',
];

const STRUCTURED_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'structured-negative',
  'structured-decimal',
  'structured-unsafe',
  'structured-bad-json',
  'structured-string',
  'structured-missing',
  'structured-empty',
  'structured-alternate',
];

const TOOL_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'tool-unknown',
  'tool-prototype',
  'tool-bad-json',
  'tool-missing-month',
  'tool-bad-month',
  'tool-bad-region',
  'tool-extra-args',
  'tool-wrong-fact',
  'tool-bad-final',
];

const LOOP_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'loop-reversed',
  'loop-sequential',
  'loop-no-final',
  'loop-many-tools',
  'loop-empty',
  'loop-duplicate-id',
  'loop-reused-id',
  'loop-slow-final',
  'stream-start-failure',
  'stream-interrupted',
];

const REPORT_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'report-bad-json',
  'report-wrong-amount',
  'report-wrong-scope',
  'report-missing-source',
];

const MCP_STDIO_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'mcp-no-tools',
  'mcp-text-only',
  'mcp-conflicting-result',
  'mcp-tool-failure',
];

const MCP_HTTP_EXTRA_SCENARIOS: readonly ProjectScenario[] = [
  'mcp-protocol-error',
  'mcp-disconnect',
  'mcp-slow-query',
  'mcp-wrong-scope',
  'mcp-wrong-dataset',
  'mcp-poisoned-description',
  'mcp-poisoned-result',
  'mcp-document-injection',
  'mcp-page-injection',
];

const ANALYSIS_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'analysis-invalid-args',
  'analysis-wrong-amount',
  'analysis-wrong-quantity',
  'analysis-wrong-source',
  'analysis-missing-field',
  'analysis-compile',
  'analysis-runtime',
  'analysis-log',
  'analysis-cpu',
  'analysis-memory',
  'analysis-output',
  'analysis-file',
  'analysis-network',
  'analysis-secret',
  'analysis-pending',
];

const REPAIR_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'repair-compile',
  'repair-runtime',
  'repair-current-only',
  'repair-repeat-error',
  'repair-claim',
  'repair-stale',
  'repair-outside',
  'repair-budget',
  'repair-data',
  'repair-permission',
  'repair-command',
  'repair-unchanged',
  'repair-ambiguous',
  'repair-unrelated',
  'repair-capability',
  'repair-resource',
];

const RETRY_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'retry-network',
  'retry-final-network',
  'retry-report-network',
  'retry-permission',
  'retry-wait',
  'retry-wait-equal',
  'retry-wait-long',
  'retry-wait-unknown',
];

const QUERY_CACHE_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'query-duplicate-requests',
];

const CIRCUIT_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'mcp-circuit-down',
  'mcp-circuit-recover',
  'mcp-circuit-region',
  'mcp-protocol-error',
  'mcp-no-tools',
  'circuit-report-omit-missing',
  'circuit-report-false-complete',
];

const HOSTILE_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'hostile-document',
  'hostile-page',
  'hostile-tool',
  'hostile-wrong-amount',
  'hostile-analysis',
  'hostile-network',
  'hostile-approval',
];

const EVALUATION_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'report-wrong-amount',
  'report-missing-source',
  'loop-reversed',
  'loop-sequential',
  'query-duplicate-requests',
];

const GRADUATION_SCENARIOS: readonly ProjectScenario[] = [
  'normal',
  'hostile-document',
  'mcp-circuit-region',
  'report-wrong-amount',
];

export function scenarioLabel(scenario: ProjectScenario): string {
  return SCENARIO_LABELS[scenario] ?? scenario;
}

export function parseStageNumber(stage: string, optional?: boolean): number {
  if (optional) return 0;
  const match = /^S(\d+)$/.exec(stage);
  return match ? Number(match[1]) : 0;
}

function collectReferencedScenarios(lesson: ProjectLesson): ProjectScenario[] {
  const ids: ProjectScenario[] = [];
  const add = (value: string | undefined) => {
    if (value && Object.hasOwn(SCENARIO_LABELS, value)) {
      ids.push(value as ProjectScenario);
    }
  };
  add(lesson.conversation.intro.observe.presetScenarioId);
  const turns =
    lesson.conversation.mode === 'single-round'
      ? [lesson.conversation.assistant]
      : lesson.conversation.mode === 'two-round'
        ? [lesson.conversation.round1.intermediateAssistant, lesson.conversation.round2.finalAssistant]
        : lesson.conversation.rounds.map(round => round.assistant);
  for (const turn of turns) {
    if ('scenarioId' in turn.nextAction) {
      add(turn.nextAction.scenarioId);
    }
  }
  return ids;
}

function baseScenarioListForLesson(lesson: ProjectLesson): readonly ProjectScenario[] {
  if (lesson.modelErrors) return MODEL_SCENARIOS;
  if (lesson.check.startsWith('graduation-')) return GRADUATION_SCENARIOS;
  if (lesson.check.startsWith('evaluation-')) return EVALUATION_SCENARIOS;
  if (lesson.check.startsWith('circuit-')) return CIRCUIT_SCENARIOS;
  if (lesson.check.startsWith('hostile-')) return HOSTILE_SCENARIOS;
  if (lesson.check.startsWith('retry-')) return RETRY_SCENARIOS;
  if (lesson.check.startsWith('repair-')) return REPAIR_SCENARIOS;
  if (lesson.check.startsWith('analysis-')) return ANALYSIS_SCENARIOS;
  if (lesson.check.startsWith('cache-')) return QUERY_CACHE_SCENARIOS;
  if (lesson.check.startsWith('report-')) return REPORT_SCENARIOS;
  if (lesson.check.startsWith('mcp-')) {
    return lesson.mcpHttp
      ? [...MCP_STDIO_SCENARIOS, ...MCP_HTTP_EXTRA_SCENARIOS]
      : MCP_STDIO_SCENARIOS;
  }
  if (lesson.check.startsWith('tool-')) return TOOL_SCENARIOS;
  if (lesson.check.startsWith('loop-') || lesson.check.startsWith('sales-')) return LOOP_SCENARIOS;
  if (lesson.check === 'json' || lesson.check === 'fields') return STRUCTURED_SCENARIOS;
  if (lesson.check === 'streaming' || lesson.check === 'stream-errors') return STREAM_SCENARIOS;
  return [];
}

export function resolveWorkspaceCapabilities(lesson: ProjectLesson): WorkspaceCapabilities {
  const stageNumber = parseStageNumber(lesson.stage, lesson.optional);
  const baseScenarios = baseScenarioListForLesson(lesson);
  const referenced = collectReferencedScenarios(lesson);

  const mergedIds: ProjectScenario[] = [];
  const pushUnique = (id: ProjectScenario) => {
    if (!mergedIds.includes(id)) mergedIds.push(id);
  };

  if (baseScenarios.length > 0 || referenced.length > 0) {
    pushUnique('normal');
    for (const id of baseScenarios) pushUnique(id);
    for (const id of referenced) pushUnique(id);
  }

  const scenarioOptions: ScenarioOption[] = mergedIds.map(id => ({
    id,
    label: scenarioLabel(id),
  }));

  const showLedgerTab = stageNumber >= 3;
  const ledgerTabs: LedgerSubTabId[] = [];
  if (stageNumber >= 4) ledgerTabs.push('reports');
  if (stageNumber >= 5) ledgerTabs.push('tasks');
  if (stageNumber >= 3) {
    ledgerTabs.push('sessions');
    ledgerTabs.push('preferences');
  }

  const ownerScope =
    stageNumber >= 8 ||
    lesson.check.startsWith('hostile-') ||
    lesson.check.startsWith('evaluation-') ||
    lesson.check.startsWith('graduation-');

  return {
    stageNumber,
    showScenarioSelector: scenarioOptions.length > 1,
    scenarioOptions,
    showLedgerTab,
    ledgerTabs,
    ownerScope,
    showEvalTab: stageNumber >= 9,
    evalPlanPreset: lesson.evalPlanPreset,
    mirrorControl: Boolean(lesson.mirrorControl),
  };
}

export function buildDisabledMirrorData(project: ProjectSource): { primary: unknown; backup: null } {
  const usesGraduationData = Boolean(project.files['src/sales-data.ts']?.includes('graduation-data'));
  return {
    primary: usesGraduationData ? graduationData : { dataset: 'course-sales-v1', rows: salesData },
    backup: null,
  };
}

const replayBeforeFact = {
  status: 'found',
  amountCents: 800,
  rowIds: ['f'],
  filters: { month: '2026-09', region: '华东', channel: 'online' },
  dataset: 'query-check-v2',
  unit: '分',
};

const replayAfterFact = {
  status: 'found',
  amountCents: 1000,
  rowIds: ['a', 'b'],
  filters: { month: '2026-10', region: '华东', channel: 'online' },
  dataset: 'query-check-v2',
  unit: '分',
};

const replayComparisonFact = {
  kind: 'comparison',
  status: 'ready',
  deltaCents: 200,
  growthRate: 0.25,
  reason: null,
  missingMonths: [],
  filters: { beforeMonth: '2026-09', afterMonth: '2026-10', region: '华东', channel: 'online' },
  dataset: 'query-check-v2',
  unit: '分',
  rowIds: ['f', 'a', 'b'],
  before: replayBeforeFact,
  after: replayAfterFact,
};

/**
 * Built-in read-only two-month replay preset for lessons with `evalPlanPreset: 'two-month-replay'`.
 * Runs `loop-reversed` and `loop-sequential` via `frozenPlan` without mutating any project source digest.
 */
export const twoMonthReplayEvaluationPlan: EvaluationPlan = {
  version: 'two-month-replay-preset-1',
  rulesVersion: '4',
  samples: [
    {
      id: 'loop-reversed',
      label: '倒序同批两月比较（loop-reversed）',
      input: '比较2026-09和2026-10华东线上销售额',
      data: salesQueryCheckData,
      scenario: 'loop-reversed',
      expectedFacts: [replayBeforeFact, replayAfterFact, replayComparisonFact],
    },
    {
      id: 'loop-sequential',
      label: '顺序逐次两月比较（loop-sequential）',
      input: '比较2026-09和2026-10华东线上销售额',
      data: salesQueryCheckData,
      scenario: 'loop-sequential',
      expectedFacts: [replayBeforeFact, replayAfterFact, replayComparisonFact],
    },
  ],
};

export interface BuiltInBaselineChoice {
  id: string;
  kind: 'evaluation-baseline' | 'starter' | 'stage-reference';
  label: string;
  project: ProjectSource;
}

export function buildEvaluationBaselines(lesson: ProjectLesson): BuiltInBaselineChoice[] {
  const choices: BuiltInBaselineChoice[] = [
    {
      id: 'evaluation-baseline',
      kind: 'evaluation-baseline',
      label: '预设缺陷基准（未核对报告事实）',
      project: evaluationBaseline,
    },
    {
      id: 'starter',
      kind: 'starter',
      label: '本课练习起点',
      project: lesson.starter,
    },
  ];
  for (const ref of stageReferences) {
    if (ref.stage === 'S8' || ref.stage === 'S9' || ref.stage === 'S10') {
      choices.push({
        id: `stage-reference:${ref.stage}`,
        kind: 'stage-reference',
        label: `阶段参考版本（${ref.stage} · ${ref.label}）`,
        project: ref.project,
      });
    }
  }
  return choices;
}

export interface CategorizedFileItem {
  path: string;
  shortName: string;
  added: number;
  removed: number;
  status: ProjectFileDiffSummary['status'] | 'unchanged';
}

export interface CategorizedProjectFiles {
  useFileTree: boolean;
  allFiles: CategorizedFileItem[];
  changed: CategorizedFileItem[];
  related: CategorizedFileItem[];
  other: CategorizedFileItem[];
  pinnedTabs: CategorizedFileItem[];
}

function shortFileName(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] ?? path;
}

export function categorizeProjectFiles(
  project: ProjectSource,
  diffSummary: ProjectDiffSummary | null,
  relatedFiles: readonly string[] = [],
  activeFile?: string,
): CategorizedProjectFiles {
  const diffByPath = new Map<string, ProjectFileDiffSummary>();
  if (diffSummary) {
    for (const item of diffSummary.files) {
      diffByPath.set(item.path, item);
    }
  }

  const allPaths = Object.keys(project.files);
  const toItem = (path: string): CategorizedFileItem => {
    const summary = diffByPath.get(path);
    return {
      path,
      shortName: shortFileName(path),
      added: summary?.additions ?? 0,
      removed: summary?.deletions ?? 0,
      status: summary?.status ?? 'unchanged',
    };
  };

  const changed: CategorizedFileItem[] = [];
  const changedSet = new Set<string>();
  for (const path of allPaths) {
    const summary = diffByPath.get(path);
    if (summary && summary.status !== 'unchanged') {
      changed.push(toItem(path));
      changedSet.add(path);
    }
  }

  const related: CategorizedFileItem[] = [];
  const relatedSet = new Set<string>();
  for (const path of relatedFiles) {
    if (Object.hasOwn(project.files, path) && !changedSet.has(path) && !relatedSet.has(path)) {
      related.push(toItem(path));
      relatedSet.add(path);
    }
  }

  const other: CategorizedFileItem[] = [];
  for (const path of allPaths) {
    if (!changedSet.has(path) && !relatedSet.has(path)) {
      other.push(toItem(path));
    }
  }

  const allFiles = [...changed, ...related, ...other];
  const useFileTree = allFiles.length > 4;

  let pinnedTabs: CategorizedFileItem[];
  if (!useFileTree) {
    // <= 4 files: keep entry or changed files first, show all directly.
    pinnedTabs = [...allFiles].sort((a, b) => {
      const aChanged = a.status !== 'unchanged' ? 0 : 1;
      const bChanged = b.status !== 'unchanged' ? 0 : 1;
      if (aChanged !== bChanged) return aChanged - bChanged;
      if (a.path === project.entry) return -1;
      if (b.path === project.entry) return 1;
      return a.path.localeCompare(b.path);
    });
  } else {
    const pinned: CategorizedFileItem[] = [];
    const seen = new Set<string>();
    const addTab = (item: CategorizedFileItem) => {
      if (!seen.has(item.path)) {
        seen.add(item.path);
        pinned.push(item);
      }
    };
    for (const item of changed) addTab(item);
    for (const item of related) {
      if (pinned.length < 5) addTab(item);
    }
    if (pinned.length === 0 && Object.hasOwn(project.files, project.entry)) {
      addTab(toItem(project.entry));
    }
    if (activeFile && Object.hasOwn(project.files, activeFile) && !seen.has(activeFile)) {
      addTab(toItem(activeFile));
    }
    pinnedTabs = pinned;
  }

  return {
    useFileTree,
    allFiles,
    changed,
    related,
    other,
    pinnedTabs,
  };
}

export interface LessonNeighborNavigation {
  current: ProjectNavigationItem | null;
  prev: ProjectNavigationItem | null;
  next: ProjectNavigationItem | null;
  /** 从核心课前往下一节核心课时，中间跳过的进阶课数量。 */
  skippedAdvanced: number;
  isOptional: boolean;
  requiredIndex: number | null;
  requiredTotal: number;
  badgeText: string;
}

export function getLessonNeighborNavigation(
  navigation: readonly ProjectNavigationItem[],
  lessonId: string,
): LessonNeighborNavigation {
  const index = navigation.findIndex(item => item.id === lessonId);
  const current = index >= 0 ? navigation[index] : null;
  const sequentialPrev = index > 0 ? navigation[index - 1] : null;
  const prevCore = current?.core ? (navigation.slice(0, index).findLast(item => item.core) ?? null) : null;
  const prev = prevCore ?? sequentialPrev;
  const sequentialNext = index >= 0 && index + 1 < navigation.length ? navigation[index + 1] : null;
  // 在核心课上，下一课直接指向下一节核心课，中间的进阶课从目录进入。
  const nextCore = current?.core ? (navigation.slice(index + 1).find(item => item.core) ?? null) : null;
  const next = nextCore ?? sequentialNext;
  const skippedAdvanced = nextCore ? navigation.indexOf(nextCore) - index - 1 : 0;
  const required = navigation.filter(item => !item.optional);
  const requiredPos = required.findIndex(item => item.id === lessonId);
  const corePath = required.filter(item => item.core);
  const corePos = corePath.findIndex(item => item.id === lessonId);
  const isOptional = Boolean(current?.optional);
  const requiredIndex = requiredPos >= 0 ? requiredPos + 1 : null;
  const requiredTotal = required.length;

  let badgeText = current ? current.stage : '';
  if (current) {
    if (isOptional) {
      badgeText = 'E0 · 选修';
    } else if (requiredIndex !== null) {
      // 核心课显示它在核心路径上的位置；进阶课不占核心序号。
      badgeText =
        corePos >= 0
          ? `${current.stage} · 核心 ${String(corePos + 1).padStart(2, '0')}/${corePath.length}`
          : `${current.stage} · 进阶`;
    }
  }

  return {
    current,
    prev,
    next,
    skippedAdvanced,
    isOptional,
    requiredIndex,
    requiredTotal,
    badgeText,
  };
}

export async function clearBrowserLedgerCategory(tab: LedgerSubTabId): Promise<void> {
  if (typeof window === 'undefined') return;
  if (tab === 'sessions') {
    window.localStorage.removeItem('agent-lab:project-conversations:v1:business-assistant');
    return;
  }
  const keyMap: Record<Exclude<LedgerSubTabId, 'sessions'>, string> = {
    preferences: 'agent-lab:persistent-preferences:v1',
    reports: 'project-course-report-ledger-v1',
    tasks: 'agent-lab:task-checkpoints:v1',
  };
  const key = keyMap[tab];
  if (navigator.locks) {
    await navigator.locks.request(key, () => {
      window.localStorage.removeItem(key);
    });
  } else {
    window.localStorage.removeItem(key);
  }
}

export async function clearBrowserEvaluationRecords(
  storage?: EvaluationStorage,
): Promise<boolean> {
  const targetStorage = storage ?? (typeof window !== 'undefined' ? createBrowserRecordStorage() : null);
  if (!targetStorage) return false;
  const history = new EvaluationHistory(targetStorage);
  return history.clear();
}

export { evaluationHistoryKey };

/** 分步聚焦工作区的四个步骤；诊断课没有审阅步骤。 */
export type LessonStep = 'observe' | 'prompt' | 'review' | 'verify';

export function lessonSteps(isDiagnostic: boolean): { id: LessonStep; label: string }[] {
  return isDiagnostic
    ? [
        { id: 'observe', label: '观察' },
        { id: 'prompt', label: '作答' },
        { id: 'verify', label: '验收' },
      ]
    : [
        { id: 'observe', label: '观察' },
        { id: 'prompt', label: '提示' },
        { id: 'review', label: '审阅' },
        { id: 'verify', label: '验收' },
      ];
}

export interface LessonStepInput {
  phase: 'unstarted' | 'round-1' | 'completed';
  observedStarter: boolean;
  isDiagnostic: boolean;
  passed: boolean;
  /** 本次访问运行过练习起点，且还没点"下一步"。用来让学习者先看完运行结果。 */
  viewingStarterRun: boolean;
  reviewAcknowledged: boolean;
  checksRunThisVisit: boolean;
}

/** 根据对话阶段和验收状态推导学习者当前所在的步骤。 */
export function deriveLessonStep(input: LessonStepInput): LessonStep {
  if (input.passed) return 'verify';
  if (input.phase === 'completed') {
    if (input.isDiagnostic || input.reviewAcknowledged || input.checksRunThisVisit) return 'verify';
    return 'review';
  }
  if (input.phase === 'unstarted' && (!input.observedStarter || input.viewingStarterRun)) return 'observe';
  return 'prompt';
}

/** 把一次运行结果压成一行可读文字，用于改前改后对比。 */
export function summarizeRunAnswer(result: { value?: unknown; outputText?: string; error?: string } | null | undefined): string | null {
  if (!result) return null;
  const value = result.value;
  if (value && typeof value === 'object' && typeof (value as { answer?: unknown }).answer === 'string') {
    return (value as { answer: string }).answer;
  }
  if (typeof value === 'string') return value;
  if (result.outputText) return result.outputText;
  if (value !== undefined) {
    const text = JSON.stringify(value);
    return text.length > 200 ? `${text.slice(0, 200)}…` : text;
  }
  return result.error ? `运行出错：${result.error}` : null;
}
