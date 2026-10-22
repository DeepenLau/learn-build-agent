import { taskApprovalSource } from './task-approval-source';
import type { ProjectSource } from '../execution/types';
import { approvedReportProject } from './report-projects';
import { taskContractSource,taskRunSource } from './task-source';
const previousReport=approvedReportProject.files['src/report.ts'];
const separatedReport=previousReport.replace("  const input = JSON.stringify({ task: 'compose-report', question, facts: result.facts });", "  return composeReport(question,result.facts,adapters);\n}\n\nexport async function composeReport(question:string,facts:Fact[],adapters:Adapters){\n  const input = JSON.stringify({ task: 'compose-report', question, facts });").replace('parseReport(response.output_text, result.facts)','parseReport(response.output_text, facts)').replace('expected: result.facts','expected: facts');
export const durableTaskProject:ProjectSource={...approvedReportProject,version:'task-durable-v1',files:{...approvedReportProject.files,
 'src/task-approval.ts':taskApprovalSource,'src/report-approval.ts':approvedReportProject.files['src/report-approval.ts'].replace('function checkStored','export function checkStored'),'src/task-contract.ts':taskContractSource,'src/task-run.ts':taskRunSource,'src/report.ts':separatedReport,
 'src/contracts.ts':"import type { TaskAdapter } from './task-contract';\n"+approvedReportProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  task?:TaskAdapter;'),
 'src/main.ts':"import { runTaskCommand } from './task-run';\n"+approvedReportProject.files['src/main.ts'].replace("  if (typeof input !== 'string')", "  if(input&&typeof input==='object'&&'action' in input&&typeof input.action==='string'&&input.action.startsWith('task-'))return runTaskCommand(input,adapters,instructions);\n  if (typeof input !== 'string')"),
}};
