import data from './knowledge-map-data.json';
import { projectLessons } from './lessons';

export const knowledgeMap = data;

export function getKnowledgeMapping(id: string) {
  const topic = knowledgeMap.find(row => row.id === id);
  if (!topic) return;
  return {
    ...topic,
    lessons: projectLessons.filter(lesson => lesson.legacyTopics.includes(id)).map(lesson => ({
      id: lesson.id,
      title: lesson.title,
      stage: lesson.stage,
      optional: !!lesson.optional,
      version: lesson.version,
      starterVersion: lesson.starter.version,
      referenceVersion: lesson.reference.version,
      check: lesson.check,
      checksVersion: lesson.checksVersion,
      code: lesson.blocks.filter(block => block.kind === 'code'),
    })),
  };
}
