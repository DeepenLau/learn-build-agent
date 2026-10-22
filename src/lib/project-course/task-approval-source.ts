export const taskApprovalSource=String.raw`import type { Adapters } from './contracts';
import type { ReportRecord } from './report-contract';
import type { TaskState } from './task-contract';
import { checkStored } from './report-approval';
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function approvalSnapshot(record:ReportRecord){return {id:record.state.subject.reportId,requestId:record.state.subject.requestId,binding:record.binding,expiresAt:record.state.subject.expiresAt,status:record.state.status,effect:record.effect??null};}
export async function readTaskReport(state:TaskState,adapters:Adapters){
 if(!adapters.report)throw new Error('report_unavailable');
 const record=await adapters.report.load(state.id+'-report');if(!record)return null;
 checkStored(record);
 const artifact=JSON.parse(record.state.subject.artifact),subject=record.state.subject;
 if(!same(artifact.report,state.report)||!same(record.state.expected,state.facts)||!same(subject.project,state.project)||subject.parameters.question!==state.question||subject.reportVersion!==1||subject.recipient!=='local-device'||subject.scope!=='one-report-file')throw new Error('task_report_changed：报告与任务保存的事实、参数或版本不一致');
 if(state.approval&&(state.approval.binding!==record.binding||state.approval.id!==subject.reportId||state.approval.requestId!==subject.requestId||state.approval.expiresAt!==subject.expiresAt))throw new Error('task_approval_changed：审批对象已变化，请明确重新请求并同步任务记录');
 return record;
}
export async function ensureTaskReport(state:TaskState,adapters:Adapters){
 const current=await readTaskReport(state,adapters);if(current)return current;
 if(state.approval)throw new Error('task_report_missing：原审批记录缺失，不能按旧批准重新创建');
 const io=adapters.report!,context=await io.context();
 const parameters={question:state.question,format:'json' as const},recipient='local-device' as const,scope='one-report-file' as const;
 const artifact=JSON.stringify({report:state.report,project:state.project,parameters,recipient,scope},null,2);
 const subject={requestId:state.id+'-request-1',reportId:state.id+'-report',reportVersion:1,artifact,parameters,recipient,scope,expiresAt:context.now+300000,project:state.project};
 return io.save(subject.reportId,0,{subject,expected:state.facts,status:'pending'});
}
`;
