import { courseData } from '../catalog';
import type { Lesson } from '../types';
import { displayBillingPath } from './project';

/**
 * 《从零写一个 Agent Harness》的 billing 项目随课时进度长出新文件：路径 → 从哪一课起出现。
 * 不在表里的文件第一课就有。只增不减，只看当前打开的是哪一课，和学习进度无关。
 */
const BILLING_FILES_SINCE: Record<string, string> = {
  '/workspace/billing/src/tax.js': 'tail-reminder',
  '/workspace/billing/test/tax.test.js': 'tail-reminder',
  '/workspace/billing/.agents/skills/tax-rules/SKILL.md': 'skill-index',
  '/workspace/billing/.agents/skills/tax-rules/references/tax-table.md': 'skill-index',
  '/workspace/billing/.agents/skills/invoice-format/SKILL.md': 'skill-index',
  '/workspace/billing/logs/billing.log': 'spill-to-tmp',
  '/workspace/billing/src/types.js': 'overlay-worktree',
  '/workspace/billing/test/types.test.js': 'overlay-worktree',
  '/workspace/billing/AGENTS.md': 'mini-harness',
};

const position = (lesson: Lesson, id: string) => courseData[lesson.course].order.indexOf(id);

/** 这一课时还不存在的文件，运行和检查前从 billing 项目里拿掉。 */
export function billingHiddenFiles(lesson: Lesson): string[] {
  if (lesson.course !== 'agent-harness') return [];
  const here = position(lesson, lesson.id);
  return Object.entries(BILLING_FILES_SINCE)
    .filter(([, since]) => position(lesson, since) > here)
    .map(([file]) => file);
}

/** 这一课新加进 billing 项目的文件（绝对路径）。 */
export function billingAddedPaths(lesson: Lesson): string[] {
  if (lesson.course !== 'agent-harness') return [];
  return Object.entries(BILLING_FILES_SINCE)
    .filter(([, since]) => since === lesson.id)
    .map(([file]) => file);
}

/** 同 billingAddedPaths，写成相对 /workspace/billing 的路径（项目外的保留完整路径）。 */
export const billingAddedFiles = (lesson: Lesson): string[] => billingAddedPaths(lesson).map(displayBillingPath);

/** 测试用：表里每一课都要真实存在。 */
export const billingFilesSince = (): Readonly<Record<string, string>> => BILLING_FILES_SINCE;
