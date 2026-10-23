import { evaluationCompleteProject } from './evaluation-projects';
import type { ExperienceStageSource } from './experience';
import { projectLessons } from './lessons';
import { projectStageTitle } from './stages';

export const finalProject = evaluationCompleteProject;

const lastInStage = new Map<string, (typeof projectLessons)[number]>();
for (const lesson of projectLessons) if (!lesson.optional) lastInStage.set(lesson.stage, lesson);

export const stageReferences: ExperienceStageSource[] = [...lastInStage.values()].map(lesson => ({
  id: lesson.id,
  label: projectStageTitle(lesson.stage),
  stage: lesson.stage,
  project: lesson.reference,
  input: lesson.input,
}));
