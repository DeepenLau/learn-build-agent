import type { Exercise } from '../course/types';
import type { CheckResult, SandboxRequest, SandboxResult } from './types';
import { executeSandbox } from './sandbox';

export async function checkExercise(exercise: Exercise, code: string, execute: (request: SandboxRequest) => Promise<SandboxResult> = executeSandbox): Promise<CheckResult[]> {
  const results: CheckResult[] = [];
  for (const check of exercise.checks) {
    const result = await execute({ code, data: check.data ?? exercise.data, budget: exercise.budget });
    results.push({ id: check.id, label: check.label, passed: result.status === 'completed' && JSON.stringify(result.value) === JSON.stringify(check.expected), actual: result.value, expected: check.expected, error: result.error });
    if (result.status === 'stopped' || result.status === 'limited') break;
  }
  return results;
}
