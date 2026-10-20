import type { ExecutionBudget, Simulation, TraceEvent } from '../execution/types';

export interface LessonSection { title: string; paragraphs: string[]; code?: string }
export interface EventRequirement {
  kind: TraceEvent['kind'];
  label?: string;
  input?: unknown;
  output?: unknown;
  inputItems?: unknown[];
  inputTools?: unknown[];
  min?: number;
  max?: number;
}
export interface ExerciseCheck { id: string; label: string; data?: unknown; expected: unknown; simulation?: Simulation; events?: EventRequirement[] }
export interface QualityExample { answer: string; assessment: string }
export interface ModelQuality { criteria: string[]; examples: QualityExample[] }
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
  modelQuality?: ModelQuality;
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
