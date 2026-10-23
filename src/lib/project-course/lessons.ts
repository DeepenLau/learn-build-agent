import {circuitLessons} from './circuit-lessons';
import { graduationLessons } from './graduation-lessons';
import {retryLessons} from './retry-lessons';
import {evaluationLessons} from './evaluation-lessons';
import {taskLessons} from './task-lessons';
import { hostileLessons } from './hostile-lessons';
import { analysisRepairLessons } from './analysis-repair-lessons';
import {queryCacheLessons} from './query-cache-lessons';
import { analysisLessons } from './analysis-lessons';
import { mcpHttpLessons } from './mcp-http-lessons';
import { preferenceLessons } from './preference-lessons';
import { contextBudgetLessons } from './context-budget-lessons';
import { reportLessons } from './report-lessons';
import { mcpLessons } from './mcp-lessons';
import { salesQueryLessons } from './sales-query-lessons';
import { contextLessons } from './context-lessons';
import { loopLessons } from './loop-lessons';
import { salesLessons } from './sales-lessons';
import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';
import { structuredLessons } from './structured-lessons';
import { modelLessons } from './model-lessons';

export const projectLessons = [...graduationLessons,...circuitLessons,...evaluationLessons, ...retryLessons, ...taskLessons, ...hostileLessons, ...analysisRepairLessons, ...analysisLessons, ...queryCacheLessons, ...mcpHttpLessons, ...preferenceLessons, ...reportLessons, ...stageOneLessons, ...streamingLessons, ...structuredLessons, ...modelLessons, ...salesLessons, ...loopLessons, ...salesQueryLessons, ...contextLessons, ...contextBudgetLessons, ...mcpLessons].sort((a, b) => a.order - b.order);
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
