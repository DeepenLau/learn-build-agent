import { stageOneLessons } from './stage-one-lessons';

export const projectLessons = [...stageOneLessons];
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
