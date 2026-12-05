// 核心路径：做出一个能用的业务助理 Agent 必须学的课时。
// 主线里不在这份清单中的课时是进阶课，可以跳过，不影响后面核心课的练习起点。
// 调整分层只改这份清单；E0 选修课不参与分层。
export const CORE_LESSON_IDS: readonly string[] = [
  // S1 模型调用
  'first-model-request',
  'model-instructions',
  'stream-text',
  'parse-model-json',
  'validate-model-fields',
  'model-failure-evidence',
  // S2 工具与循环
  'describe-sales-tool',
  'validate-sales-call',
  'execute-sales-tool',
  'feedback-sales-facts',
  'decide-agent-step',
  'complete-tool-batch',
  'bounded-agent-loop',
  'keep-partial-facts',
  'loop-budget-challenge',
  // S3 上下文与记忆
  'context-lifecycle',
  'context-output',
  'context-pairing',
  'context-fixed-cost',
  'context-whole-turns',
  'roll-context-summary',
  'choose-persistent-preferences',
  'recall-relevant-memories',
  // S4 报告与审批
  'generate-sales-report',
  'verify-report-facts',
  'request-report-approval',
  'review-report-version',
  'deliver-approved-report',
  // S5 任务恢复
  'sequence-report-task',
  'save-task-checkpoint',
  'resume-report-approval',
  // S6 MCP
  'initialize-mcp',
  'discover-mcp-tools',
  'register-mcp-query',
  'validate-mcp-results',
  // S7 受限分析
  'bounded-analysis-contract',
  'bounded-analysis-artifact',
  'bounded-analysis-errors',
  // S8 可靠性与安全
  'classify-retry-failure',
  'wait-within-retry-budget',
  'handoff-verified-results',
  'open-failing-service',
  'verify-query-fallback',
  'external-data-boundaries',
  'authorize-report-query',
  'verify-hostile-tool-content',
  // S9 评测
  'evaluation-trace',
  'evaluation-samples',
  'evaluation-rules',
  'evaluation-regression',
  // S10 结课
  'define-graduation-outcomes',
  'graduate-with-new-records',
  'graduate-under-failure',
];

const coreIds = new Set(CORE_LESSON_IDS);

export function isCoreLesson(lessonId: string): boolean {
  return coreIds.has(lessonId);
}

/** 核心课的前置知识里点名了哪些进阶课。分层后这些前置需要改写，或把被点名的课升为核心。 */
export function findCorePrerequisiteConflicts(
  lessons: readonly { id: string; title: string; optional?: boolean; prerequisites: string[] }[],
): { lessonId: string; lessonTitle: string; requires: { id: string; title: string }[] }[] {
  const byTitle = new Map(lessons.map(lesson => [lesson.title, lesson]));
  return lessons
    .filter(lesson => isCoreLesson(lesson.id))
    .map(lesson => {
      const named = lesson.prerequisites.flatMap(text => [...text.matchAll(/「([^」]+)」/g)].map(m => m[1]));
      const requires = named
        .map(title => byTitle.get(title))
        .filter((found): found is NonNullable<typeof found> => !!found && !found.optional && !isCoreLesson(found.id))
        .map(found => ({ id: found.id, title: found.title }));
      return { lessonId: lesson.id, lessonTitle: lesson.title, requires };
    })
    .filter(row => row.requires.length > 0);
}
