import { writeFileSync } from 'node:fs';
import { projectLessons } from '../../src/lib/project-course/lessons';
const ids = ['model-instructions', 'stream-text', 'parse-model-json', 'validate-model-fields', 'filter-sales-channel', 'context-output'];
const inputs: Record<string, string> = {
  'model-instructions': '保留我的业务问题\n只根据这份记录回答。',
  'stream-text': '请分段回答这个问题\n保留我的补充要求。',
  'parse-model-json': '{"region":"华北","amountCents":0,"source":"retention-zero"}',
  'validate-model-fields': '{"region":"华北","amountCents":0,"source":"retention-zero"}',
  'filter-sales-channel': '2026-10华东线上销售额',
  'context-output': '2026-10华东线上销售额',
};
const firstVersion = projectLessons.find(lesson => lesson.id === 'first-model-request')!.reference.version;
const cases = ids.map(id => { const index = projectLessons.findIndex(lesson => lesson.id === id); const lesson = projectLessons[index]; return { id, version: lesson.reference.version, input: inputs[id], next: projectLessons[index + 1].id, firstVersion }; });
writeFileSync('.scratch/course-input-retention/cases.json', JSON.stringify(cases, null, 2));
console.log(JSON.stringify({ published: projectLessons.length, browserCases: cases.map(item => item.id) }));
