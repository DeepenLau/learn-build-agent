import assert from 'node:assert/strict';
import test from 'node:test';
import type { ProjectSource, ModelRequest } from '../src/lib/execution/types';
import { executeSandbox } from '../src/lib/execution/sandbox';
import { simulateProjectModel } from '../src/lib/execution/project-simulation';
import { correctedPreferenceProject } from '../src/lib/project-course/preference-projects';
import { reportSource } from '../src/lib/project-course/report-source';
import { salesQueryCheckData } from '../src/lib/project-course/sales-query-checks';
import { projectModelBudget } from '../src/lib/models/project';

const reportProject: ProjectSource = {
  ...correctedPreferenceProject, version: 'report-preference-probe-v1',
  files: { ...correctedPreferenceProject.files,
    'src/conversation-main.ts': correctedPreferenceProject.files['src/main.ts'],
    'src/report.ts': reportSource,
    'src/main.ts': `import type { Adapters } from './contracts';
import { run as runConversation } from './conversation-main';
import { generateReport } from './report';
import { instructions } from './prompt';
import { registerSales } from './tools';
export async function run(input: unknown, adapters: Adapters) {
  if (input && typeof input === 'object' && 'action' in input && input.action === 'preview-report' && 'question' in input && typeof input.question === 'string') {
    registerSales(adapters);
    const { report } = await generateReport(input.question, adapters, instructions);
    return { report };
  }
  return runConversation(input, adapters);
}
`,
  },
};
const input = { action: 'preview-report', question: '2026-10华东线上销售额' };
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};

test('report simulation accepts the real budgeted message array and keeps report fault scenarios', async () => {
  const good = await executeSandbox({ project: reportProject, input, data: salesQueryCheckData, budget: projectModelBudget }, { simulatedModel: simulateProjectModel });
  assert.equal(good.status, 'completed', good.error);
  const report = object(object(good.value).report);
  assert.deepEqual(report.facts, [{ status: 'found', amountCents: 1000, rowIds: ['a', 'b'], filters: { month: '2026-10', region: '华东', channel: 'online' }, dataset: 'query-check-v2', unit: '分' }]);
  const request = good.events!.filter(event => event.kind === 'model-request').at(-1)!.input as ModelRequest;
  assert.ok(Array.isArray(request.input));
  for (const [scenario, code] of [['report-wrong-amount', 'report_facts'], ['report-missing-source', 'report_schema'], ['report-bad-json', 'report_json']] as const) {
    const result = await executeSandbox({ project: reportProject, input, data: salesQueryCheckData, scenario, budget: projectModelBudget }, { simulatedModel: (request, context) => simulateProjectModel(request, context, scenario) });
    assert.equal(result.status, 'failed');
    assert.match(result.error!, new RegExp(code));
  }
});
