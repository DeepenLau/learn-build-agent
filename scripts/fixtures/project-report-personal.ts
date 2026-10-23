import { correctedPreferenceProject } from '../../src/lib/project-course/preference-projects';
import { reportStarter, approvalStarter, reportPreviewProject, approvedReportProject } from '../../src/lib/project-course/report-projects';

export function continuedReportProject() {
  const personal = structuredClone(correctedPreferenceProject);
  const guard = "function personalQuestion(input:string){input=input.trim();if(input.startsWith('私密'))throw new Error('personal_input_guard');return input;}\n";
  personal.files['src/main.ts'] = personal.files['src/main.ts'].replace('  const session =', '  input=personalQuestion(input);\n  const session =') + '\n' + guard;
  personal.files['src/prompt.ts'] = personal.files['src/prompt.ts'].replace('你是业务助理。', '保持我的简短表达。你是业务助理。');
  personal.files['src/sales-query.ts'] += '\n// My query implementation remains in this module.\n';
  // Add provided files, then implement the new report parser and fact checks.
  for (const [file, source] of Object.entries(reportStarter.files)) if (!Object.hasOwn(personal.files, file)) personal.files[file] = source;
  personal.files['src/report.ts'] = reportPreviewProject.files['src/report.ts'];
  let main = personal.files['src/main.ts'];
  const start = 'export async function run(input: unknown, adapters: Adapters) {\n';
  main = "import { z } from 'zod';\nimport { generateReport } from './report';\n" + main.replace(start, start + `  if(input && typeof input==='object' && 'action' in input && input.action==='preview-report') {
    const command=z.object({action:z.literal('preview-report'),question:z.string()}).strict().parse(input);
    const question=personalQuestion(command.question);registerSales(adapters);
    const {report}=await generateReport(question,adapters,instructions);return {report};
  }
`);
  // Approval is a new file; retain all prior personal modules and their commands.
  for (const [file, source] of Object.entries(approvalStarter.files)) if (!Object.hasOwn(personal.files, file)) personal.files[file] = source;
  personal.files['src/report-approval.ts'] = approvedReportProject.files['src/report-approval.ts'];
  personal.files['src/contracts.ts'] = "import type { ReportAdapter } from './report-contract';\n" + personal.files['src/contracts.ts'].replace('export interface Adapters {', 'export interface Adapters {\n  report?: ReportAdapter;');
  personal.files['src/main.ts'] = "import { runReportCommand } from './report-approval';\n" + main.replace(start, start + `  if(input && typeof input==='object' && 'action' in input && typeof input.action==='string' && ['prepare','inspect','request','approve','reject','revoke','cancel','deliver'].includes(input.action)) {
    if('question' in input && typeof input.question==='string')input={...input,question:personalQuestion(input.question)};
    registerSales(adapters);return runReportCommand(input,adapters,instructions);
  }
`);
  return personal;
}
