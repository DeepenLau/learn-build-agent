import type { ProjectSource } from '../execution/types';
import { salesComparisonProject } from './sales-query-projects';
import { reportSource } from './report-source';
import { reportAdapterSource, reportLifecycleSource } from './report-lifecycle-source';
export const reportPreviewProject: ProjectSource = {
  ...salesComparisonProject, version:'report-checked-v1',
  files: {...salesComparisonProject.files, 'src/report.ts':reportSource,
    'src/main.ts':salesComparisonProject.files['src/main.ts']
      .replace("import { runAgent } from './agent';", "import { generateReport } from './report';")
      .replace('return runAgent(input, adapters, instructions);', 'const { report } = await generateReport(input, adapters, instructions);\n  return { report };'),
  },
};

export const approvedReportProject: ProjectSource = {
  ...reportPreviewProject, version:'report-approval-v1',
  files:{...reportPreviewProject.files,
    'src/report-contract.ts':reportAdapterSource,
    'src/report-approval.ts':reportLifecycleSource,
    'src/contracts.ts':"import type { ReportAdapter } from './report-contract';\n"+reportPreviewProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  report?: ReportAdapter;'),
    'src/main.ts':reportPreviewProject.files['src/main.ts'].replace("import { generateReport } from './report';", "import { generateReport } from './report';\nimport { runReportCommand } from './report-approval';").replace('run(input: string,','run(input: unknown,').replace('  const { report }', "  if (typeof input !== 'string') return runReportCommand(input, adapters, instructions);\n  const { report }"),
  },
};

export const reportContractProject:ProjectSource={...reportPreviewProject,version:'report-contract-v1',files:{...reportPreviewProject.files,'src/report.ts':reportSource.replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // Next lesson compares actual and wanted before accepting the report.')}};
export const reportStarter:ProjectSource={...salesComparisonProject,version:'report-start-v1',files:{...salesComparisonProject.files,'src/report.ts':reportContractProject.files['src/report.ts'].replace(/  const parsed = reportSchema.safeParse\(decoded\);[\s\S]*?  return parsed.data;/, '  return decoded as Report;')}};
const reviewSource=reportLifecycleSource.replace("    const delivery=await io.deliver(command.id,record.revision);", "    await pendingDelivery();\n    const delivery=await io.deliver(command.id,record.revision);")+"\nasync function pendingDelivery():Promise<void>{throw new Error('report_delivery_unimplemented');}\n";
const requestSource=reviewSource.replace("  if (context.now>=record.state.subject.expiresAt)","  await pendingTransition();\n  if (context.now>=record.state.subject.expiresAt)")+"\nasync function pendingTransition():Promise<void>{throw new Error('report_transition_unimplemented');}\n";
export const approvalStarter:ProjectSource={...reportPreviewProject,version:'report-approval-start-v1',files:{...reportPreviewProject.files,'src/report-contract.ts':reportAdapterSource,'src/report-approval.ts':requestSource}};
export const approvalRequestProject:ProjectSource={...approvedReportProject,version:'report-request-v1',files:{...approvedReportProject.files,'src/report-approval.ts':requestSource}};
export const reviewedReportProject:ProjectSource={...approvedReportProject,version:'report-review-v1',files:{...approvedReportProject.files,'src/report-approval.ts':reviewSource}};
export const reportDeliveryChallenge:ProjectSource={...reviewedReportProject,version:'report-delivery-start-v1'};
