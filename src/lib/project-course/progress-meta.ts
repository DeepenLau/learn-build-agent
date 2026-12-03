import { projectLessons } from './lessons';
import { toLessonProgressMeta, type ProjectLessonProgressMeta } from './progress-v2';

/** Lightweight per-lesson metadata passed from Server Components into the root client progress provider. */
export const projectLessonsProgressMeta: ProjectLessonProgressMeta[] =
  projectLessons.map(toLessonProgressMeta);
