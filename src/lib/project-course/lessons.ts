import { salesLessons } from './sales-lessons';
import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';
import { structuredLessons } from './structured-lessons';
import { modelLessons } from './model-lessons';

export const projectLessons = [...stageOneLessons, ...streamingLessons, ...structuredLessons, ...modelLessons, ...salesLessons].sort((a, b) => a.order - b.order);
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
