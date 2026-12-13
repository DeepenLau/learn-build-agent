import { CWD as SHOP_CWD, displayPath as displayShopPath } from './coding/project';
import { addedPaths as codingAddedPaths, hiddenFiles as codingHiddenFiles } from './coding/project-files';
import { BILLING_CWD, displayBillingPath } from './harness/project';
import { billingAddedPaths, billingHiddenFiles } from './harness/project-files';
import type { CourseId, Lesson } from './types';

export function hasProjectFiles(course: CourseId): boolean {
  return course === 'coding-agent' || course === 'agent-harness';
}

export function courseProjectCwd(course: CourseId): string {
  return course === 'agent-harness' ? BILLING_CWD : SHOP_CWD;
}

export function courseDisplayPath(path: string, course: CourseId): string {
  return course === 'agent-harness' ? displayBillingPath(path) : displayShopPath(path);
}

export function courseHiddenFiles(lesson: Lesson): string[] {
  if (lesson.course === 'coding-agent') return codingHiddenFiles(lesson);
  if (lesson.course === 'agent-harness') return billingHiddenFiles(lesson);
  return [];
}

export function courseAddedPaths(lesson: Lesson): string[] {
  if (lesson.course === 'coding-agent') return codingAddedPaths(lesson);
  if (lesson.course === 'agent-harness') return billingAddedPaths(lesson);
  return [];
}
