import {
  collectLessonCodeAnchors,
  isConversationalLesson,
  resolveCodeAnchor,
  type ProjectLesson,
  type SnapshotTarget,
} from './guide';
import data from './knowledge-map-data.json';
import { projectLessons } from './lessons';

export const knowledgeMap = data;

export interface KnowledgeCodeLocation {
  kind: 'code';
  version: SnapshotTarget;
  file: string;
  startLine: number;
  endLine: number;
  anchor: string;
}

function deriveLessonCodeLocations(lesson: ProjectLesson): KnowledgeCodeLocation[] {
  if (!isConversationalLesson(lesson)) {
    return lesson.blocks.flatMap((block, index) =>
      block.kind === 'code' ? [{ ...block, anchor: 'project-block-' + index }] : [],
    );
  }
  const seen = new Set<string>();
  const locations: KnowledgeCodeLocation[] = [];
  for (const anchor of collectLessonCodeAnchors(lesson.conversation)) {
    const resolved = resolveCodeAnchor(lesson, anchor);
    if (!resolved.ok) {
      throw new Error(`失效的课程代码锚点：${lesson.id}/${anchor.file}：${resolved.reason}`);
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

export function getKnowledgeMapping(id: string) {
  const topic = knowledgeMap.find(row => row.id === id);
  if (!topic) return;
  return {
    ...topic,
    lessons: projectLessons
      .filter(lesson => lesson.legacyTopics.includes(id))
      .map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        stage: lesson.stage,
        optional: !!lesson.optional,
        version: lesson.version,
        starterVersion: lesson.starter.version,
        referenceVersion: lesson.reference.version,
        check: lesson.check,
        checksVersion: lesson.checksVersion,
        entry: lesson.reference.entry,
        code: deriveLessonCodeLocations(lesson),
      })),
  };
}
