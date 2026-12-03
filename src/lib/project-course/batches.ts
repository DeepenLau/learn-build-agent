import { analysisLessons } from './analysis-lessons';
import { analysisRepairLessons } from './analysis-repair-lessons';
import { circuitLessons } from './circuit-lessons';
import { contextBudgetLessons } from './context-budget-lessons';
import { contextLessons } from './context-lessons';
import { evaluationLessons } from './evaluation-lessons';
import { graduationLessons } from './graduation-lessons';
import type { ProjectLesson } from './guide';
import { hostileLessons } from './hostile-lessons';
import { loopLessons } from './loop-lessons';
import { mcpHttpLessons } from './mcp-http-lessons';
import { mcpLessons } from './mcp-lessons';
import { modelLessons } from './model-lessons';
import { preferenceLessons } from './preference-lessons';
import { queryCacheLessons } from './query-cache-lessons';
import { reportLessons } from './report-lessons';
import { retryLessons } from './retry-lessons';
import { salesLessons } from './sales-lessons';
import { salesQueryLessons } from './sales-query-lessons';
import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';
import { structuredLessons } from './structured-lessons';
import { taskLessons } from './task-lessons';

export type CourseBatchId = 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6' | 'B7' | 'B8';

const sortByOrder = (items: readonly ProjectLesson[]) => [...items].sort((a, b) => a.order - b.order);

export const courseBatches: Record<CourseBatchId, readonly ProjectLesson[]> = {
  B1: sortByOrder([...stageOneLessons, ...streamingLessons, ...structuredLessons, ...modelLessons]),
  B2: sortByOrder([...salesLessons, ...loopLessons, ...salesQueryLessons]),
  B3: sortByOrder([...contextLessons, ...contextBudgetLessons, ...preferenceLessons]),
  B4: sortByOrder([...reportLessons, ...taskLessons]),
  B5: sortByOrder([...mcpLessons, ...mcpHttpLessons, ...analysisLessons]),
  B6: sortByOrder([...analysisRepairLessons, ...retryLessons, ...queryCacheLessons]),
  B7: sortByOrder([...circuitLessons, ...hostileLessons]),
  B8: sortByOrder([...evaluationLessons, ...graduationLessons]),
};

export function parseBatchId(raw: string | undefined): CourseBatchId | undefined {
  if (!raw) return undefined;
  const normalized = raw.trim().toUpperCase();
  if (Object.hasOwn(courseBatches, normalized)) {
    return normalized as CourseBatchId;
  }
  return undefined;
}

export function getBatchLessons(batchId: CourseBatchId): readonly ProjectLesson[] {
  return courseBatches[batchId];
}
