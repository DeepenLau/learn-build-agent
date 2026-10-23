export const reportAdapterSource = String.raw`export interface ReportIdentity { projectId: string; version: string; sourceDigest: string }
export interface ReportSubject {
  requestId: string; reportId: string; reportVersion: number;
  artifact: string; parameters: { question: string; format: 'json' };
  recipient: 'local-device'; scope: 'one-report-file'; expiresAt: number; project: ReportIdentity;
}
export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'revoked' | 'cancelled';
export interface ReportState { subject: ReportSubject; expected: unknown[]; status: ApprovalStatus }
export interface ReportRecord {
  revision: number; binding: string; state: ReportState;
  grant?: {decision: 'approved' | 'rejected' | 'revoked' | 'cancelled'; binding: string; at: number};
  effect?: {key:string;status:'requested'|'confirmed'|'unknown'|'not_started';filename:string;message:string};
}
export interface ReportAdapter {
  context(): Promise<ReportIdentity & {now:number}>;
  load(id:string): Promise<ReportRecord|null>;
  save(id:string,revision:number,state:ReportState): Promise<ReportRecord>;
  deliver(id:string,revision:number): Promise<{fresh:boolean;receipt:NonNullable<ReportRecord['effect']>}>;
}
`;
export const reportLifecycleSource = String.raw`import { z } from 'zod';
import type { Adapters } from './contracts';
import type { ReportRecord, ApprovalStatus, ReportAdapter } from './report-contract';
import { factSchema } from './sales-query-contract';
import { generateReport, parseReport } from './report';
import type { QuestionOptions } from './conversation';

const identifier = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/);
const commandSchema = z.discriminatedUnion('action', [
  z.object({action:z.literal('prepare'),id:identifier,requestId:identifier,question:z.string().min(1).max(1000)}).strict(),
  z.object({action:z.literal('request'),id:identifier,requestId:identifier,ttlMs:z.number().int().min(1000).max(600000)}).strict(),
  z.object({action:z.enum(['approve','reject','revoke','cancel','deliver','inspect']),id:identifier}).strict(),
]);
const artifactSchema = z.object({
  report:z.unknown(),
  project:z.object({projectId:z.string(),version:z.string(),sourceDigest:z.string()}),
  parameters:z.object({question:z.string(),format:z.literal('json')}),
  recipient:z.literal('local-device'),scope:z.literal('one-report-file'),
}).strict();
const same = (a:unknown,b:unknown) => JSON.stringify(a)===JSON.stringify(b);
function checkStored(record: ReportRecord) {
  const artifact = artifactSchema.parse(JSON.parse(record.state.subject.artifact));
  const subject = record.state.subject;
  parseReport(JSON.stringify(artifact.report), z.array(factSchema).parse(record.state.expected));
  if (!same(artifact.project,subject.project) || !same(artifact.parameters,subject.parameters) || artifact.recipient!==subject.recipient || artifact.scope!==subject.scope) throw new Error('report_parameters_changed：报告内容与审批参数不一致');
}

export async function runReportCommand(input: unknown, adapters: Adapters & {report?:ReportAdapter}, instructions: string, options?: QuestionOptions) {
  const command=commandSchema.parse(input), io=adapters.report;
  if (!io) throw new Error('report_unavailable：当前宿主未提供本地报告记录');
  const context=await io.context();
  const project={projectId:context.projectId,version:context.version,sourceDigest:context.sourceDigest};
  let record=await io.load(command.id);
  if (command.action==='prepare') {
    if (record?.state.subject.requestId===command.requestId) return {record};
    if (record) throw new Error('report_exists：请为新报告使用新的标识');
    const {report,expected}=await generateReport(command.question,adapters,instructions,options);
    const parameters={question:command.question,format:'json' as const};
    const recipient='local-device' as const, scope='one-report-file' as const;
    const artifact=JSON.stringify({report,project,parameters,recipient,scope},null,2);
    const subject={requestId:command.requestId,reportId:command.id,reportVersion:1,artifact,parameters,recipient,scope,expiresAt:context.now+300000,project};
    record=await io.save(command.id,0,{subject,expected,status:'pending'});
    return {record};
  }
  if (!record) throw new Error('report_missing：请先生成并核对报告');
  checkStored(record);
  if (!same(record.state.subject.project,project)) throw new Error('report_source_changed：工程源码已变化，请重新生成报告');
  if (command.action==='inspect') return {record};
  if (command.action==='request') {
    if (command.requestId===record.state.subject.requestId) throw new Error('report_new_request_required：重新审批需要新的请求标识');
    const subject={...record.state.subject,requestId:command.requestId,expiresAt:context.now+command.ttlMs};
    record=await io.save(command.id,record.revision,{...record.state,subject,status:'pending'});
    return {record};
  }
  if (context.now>=record.state.subject.expiresAt) {
    await io.save(command.id,record.revision,{...record.state,status:'expired'});
    throw new Error('report_expired：本次审批已过期，请重新请求审批');
  }
  if (command.action==='deliver') {
    if (record.state.status!=='approved' || record.grant?.decision!=='approved' || record.grant.binding!==record.binding) throw new Error('report_not_approved：当前报告尚未批准');
    // Recheck immediately before the only operation that can create a local file.
    checkStored(record);
    const delivery=await io.deliver(command.id,record.revision);
    return {record:await io.load(command.id),delivery};
  }
  const target:ApprovalStatus=({approve:'approved',reject:'rejected',revoke:'revoked',cancel:'cancelled'} as const)[command.action];
  const allowed=record.state.status===target || command.action==='approve' && record.state.status==='pending' || command.action==='reject' && record.state.status==='pending' || command.action==='revoke' && record.state.status==='approved' || command.action==='cancel' && ['pending','approved'].includes(record.state.status);
  if (!allowed) throw new Error('report_transition：当前状态不允许这个操作');
  if (record.grant?.decision!==target || record.grant.binding!==record.binding) throw new Error('report_user_action_required：请先在当前预览中作出决定');
  record=await io.save(command.id,record.revision,{...record.state,status:target});
  return {record};
}
`;
