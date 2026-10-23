import {runMcpCumulativeChecks} from './mcp-cumulative-checks';
import { runGraduationChecks } from './graduation-checks';
import {runCircuitChecks} from './circuit-checks';
import {runRetryChecks} from './retry-checks';
import {runEvaluationChecks} from './evaluation-checks';
import {runTaskChecks} from './task-checks';
import { runHostileChecks } from './hostile-checks';
import { runPreferenceChecks } from './preference-checks';
import { runReportChecks } from './report-checks';
import { runExerciseChecks, type CheckOptions, type ProjectCheckSource } from '../execution/check';
import type { ProjectSource } from '../execution/types';
import type { ProjectLesson } from './guide';
import { projectCheckPlan } from './check-cases';

export function runProjectChecks(lesson: ProjectLesson, current: Pick<ProjectCheckSource, 'project' | 'revision'>, options: CheckOptions = {}) {
  if (lesson.check.startsWith('graduation-')) return runGraduationChecks(lesson, current, options);
  if(['mcp-challenge','mcp-http-challenge','analysis-challenge','repair-challenge'].includes(lesson.check))return runMcpCumulativeChecks(lesson,current,options);
  if(lesson.check.startsWith('circuit-'))return runCircuitChecks(lesson,current,options);
  if(lesson.check.startsWith('retry-'))return runRetryChecks(lesson,current,options);
  if(lesson.check.startsWith('evaluation-'))return runEvaluationChecks(lesson,current,options);
  if(lesson.check.startsWith('task-'))return runTaskChecks(lesson,current,options);
  if(lesson.check.startsWith('hostile-'))return runHostileChecks(lesson,current,options);
  if(lesson.check.startsWith('preference-'))return runPreferenceChecks(lesson,current,options);
  if(lesson.check.startsWith('report-'))return runReportChecks(lesson,current,options);
  return runExerciseChecks(projectCheckPlan(lesson), { project: current.project, revision: current.revision, lessonId: lesson.id, lessonVersion: lesson.version, stage: lesson.stage }, options);
}

export interface GuideCheck { label: string; passed: boolean; evidence: string }
export async function runGuideChecks(lesson: ProjectLesson, project: ProjectSource, execute: CheckOptions['execute']): Promise<GuideCheck[]> {
  const report = await runProjectChecks(lesson, { project, revision: 0 }, { execute });
  return report.rows.map(row => ({ label: row.label, passed: row.passed, evidence: row.evidence ?? row.error ?? '尚未执行' }));
}
