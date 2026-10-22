import { stageOneLessons } from './stage-one-lessons';

import { structuredLessons } from './structured-lessons';

export const projectLessons = [...stageOneLessons, ...structuredLessons];
export function getProjectLesson(id: string) { return projectLessons.find(lesson => lesson.id === id); }
