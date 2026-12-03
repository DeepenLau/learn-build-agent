import { reportPreferenceSource } from './report-preference-source';
import { conversationSource } from './conversation-source';
import type { ProjectSource } from '../execution/types';
import { correctedPreferenceProject as base } from './preference-projects';
import { reportSource } from './report-source';
import { reportAdapterSource, reportLifecycleSource } from './report-lifecycle-source';
const runStart = 'export async function run(input: unknown, adapters: Adapters) {\n';
const previousMain = base.files['src/main.ts']
  .replace("import { runAgent } from './agent';", "import { answerQuestion } from './conversation';")
  .replace("import { readSession, historyFor, appendTurn } from './context-memory';\n", '')
  .replace('memoryItems,memoryInstructions', 'memoryInstructions');
const conversationStart = previousMain.indexOf('  const session =');
const sharedMain = previousMain.slice(0, conversationStart) + '  registerSales(adapters);\n  return answerQuestion(input, adapters, instructions);\n}\n';
const previewMain = "import { z } from 'zod';\nimport { generateReport } from './report';\n" + sharedMain.replace(runStart, runStart + `  if(input && typeof input === 'object' && 'action' in input && input.action === 'preview-report') {
    const command = z.object({action:z.literal('preview-report'),question:z.string().trim().min(1).max(1000)}).strict().parse(input);
    registerSales(adapters);
    const {report} = await generateReport(command.question, adapters, instructions);
    return {report};
  }
`);
export const reportPreviewProject: ProjectSource = {
  ...base, version:'report-checked-v2',
  files: {...base.files, 'src/report-preference.ts':reportPreferenceSource, 'src/conversation.ts':conversationSource, 'src/report.ts':reportSource, 'src/main.ts':previewMain,
    'src/agent.ts':base.files['src/agent.ts'].replace('context?: { items?: unknown[];', 'context?: { tools?: unknown[]; items?: unknown[];').replace('instructions, salesTools', 'instructions, context?.tools ?? salesTools')},
};

export const approvedReportProject: ProjectSource = {
  ...reportPreviewProject, version:'report-approval-v2',
  files:{...reportPreviewProject.files,
    'src/report-contract.ts':reportAdapterSource,
    'src/report-approval.ts':reportLifecycleSource,
    'src/contracts.ts':"import type { ReportAdapter } from './report-contract';\n"+reportPreviewProject.files['src/contracts.ts'].replace('export interface Adapters {','export interface Adapters {\n  report?: ReportAdapter;'),
    'src/main.ts':"import { runReportCommand } from './report-approval';\n"+previewMain.replace(runStart,runStart+`  if(input && typeof input === 'object' && 'action' in input && typeof input.action === 'string' && ['prepare','inspect','request','approve','reject','revoke','cancel','deliver'].includes(input.action)) {
    registerSales(adapters);
    return runReportCommand(input, adapters, instructions);
  }
`),
  },
};

export const reportContractProject:ProjectSource={...reportPreviewProject,version:'report-contract-v2',files:{...reportPreviewProject.files,'src/report.ts':reportSource.replace("  if (JSON.stringify(actual) !== JSON.stringify(wanted)) throw new Error('report_facts：金额、筛选范围或来源与查询事实不一致');",'  // Next lesson compares actual and wanted before accepting the report.')}};
export const reportStarter:ProjectSource={...base,version:'report-start-v2',files:{...base.files,'src/report-preference.ts':reportPreferenceSource, 'src/conversation.ts':conversationSource,'src/report.ts':reportContractProject.files['src/report.ts'].replace(/  const parsed = reportSchema.safeParse\(decoded\);[\s\S]*?  return parsed.data;/, '  return decoded as Report;')}};
const deliveryStart=reportLifecycleSource.indexOf("  if (command.action==='deliver')");
const deliveryEnd=reportLifecycleSource.indexOf('  const target:');
const reviewSource=reportLifecycleSource.slice(0,deliveryStart)+"  if (command.action==='deliver') throw new Error('report_delivery_unimplemented');\n"+reportLifecycleSource.slice(deliveryEnd);
const requestSource=reviewSource.slice(0,reviewSource.indexOf('  if (context.now>=record.state.subject.expiresAt)'))+"  throw new Error('report_transition_unimplemented');\n}\n";
const prepareStart=requestSource.indexOf("  if (command.action==='prepare')"),prepareEnd=requestSource.indexOf('  if (!record)');
const approvalStartSource=requestSource.slice(0,prepareStart)+"  if (command.action==='prepare') throw new Error('report_prepare_unimplemented');\n"+requestSource.slice(prepareEnd);
export const approvalStarter:ProjectSource={...reportPreviewProject,version:'report-approval-start-v2',files:{...reportPreviewProject.files,'src/report-contract.ts':reportAdapterSource,'src/report-approval.ts':approvalStartSource}};
export const approvalRequestProject:ProjectSource={...approvedReportProject,version:'report-request-v2',files:{...approvedReportProject.files,'src/report-approval.ts':requestSource}};
export const approvalRequestInitialProject:ProjectSource={...approvalRequestProject,version:'report-request-v2-initial',files:{...approvalRequestProject.files,'src/report-approval.ts':requestSource.replace("    if (record?.state.subject.requestId===command.requestId) return {record};\n",'')}};
export const reviewedReportProject:ProjectSource={...approvedReportProject,version:'report-review-v2',files:{...approvedReportProject.files,'src/report-approval.ts':reviewSource}};
export const reviewedReportInitialProject:ProjectSource={...reviewedReportProject,version:'report-review-v2-initial',files:{...reviewedReportProject.files,'src/report-approval.ts':reviewSource.replace("  if (record.grant?.decision!==target || record.grant.binding!==record.binding) throw new Error('report_user_action_required：请先在当前预览中作出决定');\n",'')}};
export const reportDeliveryChallenge:ProjectSource={...reviewedReportProject,version:'report-delivery-start-v2'};
