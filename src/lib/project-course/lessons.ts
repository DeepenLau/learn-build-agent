import { reportLessons } from './report-lessons';
import { mcpLessons } from './mcp-lessons';
import { salesQueryLessons } from './sales-query-lessons';
import { loopLessons } from './loop-lessons';
import { salesLessons } from './sales-lessons';
import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';
import { structuredLessons } from './structured-lessons';
import { modelLessons } from './model-lessons';

export const projectLessons = [...reportLessons, ...stageOneLessons, ...streamingLessons, ...structuredLessons, ...modelLessons, ...salesLessons, ...loopLessons, ...mcpLessons, ...salesQueryLessons].sort((a, b) => a.order - b.order);
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
