import { salesToolProject } from '../src/lib/project-course/sales-tools';
import { loopLessons } from '../src/lib/project-course/loop-lessons';
import { decisionProject, batchToolProject, boundedAgentProject } from '../src/lib/project-course/agent-loop';

export function personalLoopContinuation() {
  const prior = structuredClone(salesToolProject);
  prior.files['src/prompt.ts'] = prior.files['src/prompt.ts'].replace('你是业务助理。', '保留我的简短语气。你是业务助理。');
  prior.files['src/query-sales.ts'] = prior.files['src/query-sales.ts'].replace('const amountCents = selected.reduce((total, row) => total + row.amountCents, 0);', 'let amountCents = 0; for (const row of selected) amountCents += row.amountCents;');
  prior.files['src/main.ts'] = prior.files['src/main.ts'].replace('  const request =', "  input = input.trim();\n  if (input.startsWith('私密')) throw new Error('personal_input_guard');\n  const request =");
  const projects = [structuredClone(prior)];
  const current = structuredClone(prior);
  function provided(lessonId: string) {
    for (const [path, source] of Object.entries(loopLessons.find(lesson => lesson.id === lessonId)!.starter.files)) if (!Object.hasOwn(current.files, path)) current.files[path] = source;
  }
  provided('decide-agent-step');
  current.files['src/main.ts'] = current.files['src/main.ts'].replace("import { parseGroundedAnswer } from './grounded-answer';", "import { parseGroundedAnswer } from './grounded-answer';\nimport { decide } from './decision';");
  // The documented decision changes replace the old response branch; the learner's input guard and modules stay.
  let start = current.files['src/main.ts'].indexOf('  const calls =');
  current.files['src/main.ts'] = current.files['src/main.ts'].slice(0,start) + decisionProject.files['src/main.ts'].slice(decisionProject.files['src/main.ts'].indexOf('  const decision ='));
  projects.push(structuredClone(current));
  start = current.files['src/main.ts'].indexOf('  if (calls.length !== 1)');
  current.files['src/main.ts'] = current.files['src/main.ts'].slice(0,start) + batchToolProject.files['src/main.ts'].slice(batchToolProject.files['src/main.ts'].indexOf('  const receipts ='));
  projects.push(structuredClone(current));
  provided('bounded-agent-loop');
  current.files['src/main.ts'] = current.files['src/main.ts'].replace("import { decide } from './decision';", "import { decide } from './decision';\nimport { runAgent } from './agent';");
  start = current.files['src/main.ts'].indexOf('  const request =');
  current.files['src/main.ts'] = current.files['src/main.ts'].slice(0,start) + boundedAgentProject.files['src/main.ts'].slice(boundedAgentProject.files['src/main.ts'].indexOf('  registerSales(adapters);'));
  projects.push(structuredClone(current));
  current.files['src/query-sales.ts'] = current.files['src/query-sales.ts'].replace('readError: z.boolean().optional()', 'readError: z.boolean().optional(), failRegion: z.enum(regions).optional()').replace('decoded.data.readError)', 'decoded.data.readError || decoded.data.failRegion && decoded.data.failRegion === query.region)');
  projects.push(structuredClone(current));
  return projects;
}
