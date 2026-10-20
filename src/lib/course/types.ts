import type { ExecutionBudget, Simulation } from '../execution/types';

export interface LessonSection { title: string; paragraphs: string[]; code?: string }
export interface ExerciseCheck { id: string; label: string; data?: unknown; expected: unknown }
export interface Exercise {
  version: string;
  starter: string;
  reference: string;
  failureCode: string;
  hints: string[];
  data?: unknown;
  dataLabel?: string;
  declarations?: string;
  checks: ExerciseCheck[];
  checksVersion: string;
  budget: ExecutionBudget;
  sampleOutput: string;
  simulation?: Simulation;
}
export interface Lesson {
  id: string;
  chapterId: string;
  order: number;
  title: string;
  objective: string;
  prerequisites: string[];
  minutes: number;
  status: 'published' | 'coming-soon';
  version: string;
  sections: LessonSection[];
  exercise?: Exercise;
}
