import { salesLessons } from './sales-lessons';
import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';
import { structuredLessons } from './structured-lessons';

export const projectLessons = [...stageOneLessons, ...streamingLessons, ...structuredLessons, ...salesLessons];
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
