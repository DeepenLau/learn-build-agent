import {
  collectLessonCodeAnchors,
  resolveCodeAnchor,
  type SnapshotTarget,
} from './conversation';
import type { ProjectLesson } from './guide';

export interface KnowledgeCodeLocation {
  kind: 'code';
  version: SnapshotTarget;
  file: string;
  startLine: number;
  endLine: number;
  anchor: string;
}

export type LessonDeepLinkTarget =
  | { kind: 'checks' }
  | { kind: 'code'; index: number; location: KnowledgeCodeLocation };

export function deriveLessonCodeLocations(
  lesson: ProjectLesson,
  options: { strict?: boolean } = {},
): KnowledgeCodeLocation[] {
  const { strict = true } = options;
  const seen = new Set<string>();
  const locations: KnowledgeCodeLocation[] = [];
  for (const anchor of collectLessonCodeAnchors(lesson.conversation)) {
    const resolved = resolveCodeAnchor(lesson, anchor);
    if (!resolved.ok) {
      if (strict) {
        throw new Error(`失效的课程代码锚点：${lesson.id}/${anchor.file}：${resolved.reason}`);
      }
      continue;
    }
    const key = `${resolved.target}:${resolved.file}:${resolved.startLine}:${resolved.endLine}`;
    if (seen.has(key)) continue;
    seen.add(key);
    locations.push({
      kind: 'code',
      version: resolved.target,
      file: resolved.file,
      startLine: resolved.startLine,
      endLine: resolved.endLine,
      anchor: 'project-block-' + locations.length,
    });
  }
  return locations;
}

const BLOCK_HASH_PATTERN = /^project-block-(\d+)$/;

export function parseLessonDeepLinkHash(
  rawHash: string,
  lesson: ProjectLesson,
): LessonDeepLinkTarget | null {
  const normalized = rawHash.trim().replace(/^#/, '');
  if (!normalized) return null;
  if (normalized === 'project-checks') {
    return { kind: 'checks' };
  }
  const match = BLOCK_HASH_PATTERN.exec(normalized);
  if (!match) return null;
  const index = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(index) || index < 0) return null;
  const locations = deriveLessonCodeLocations(lesson, { strict: false });
  const location = locations[index];
  if (!location) return null;
  return { kind: 'code', index, location };
}
