import { stageOneLessons } from './stage-one-lessons';
import { streamingLessons } from './streaming-lessons';

export const projectLessons = [...stageOneLessons, ...streamingLessons];
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
