import {safeReportError} from './report-errors';
import type { ProjectSource } from '../execution/types';

export interface ReportIdentity { projectId: string; version: string; sourceDigest: string }
export interface ReportSubject {
  requestId: string; reportId: string; reportVersion: number;
  artifact: string; parameters: { question: string; format: 'json' };
  recipient: 'local-device'; scope: 'one-report-file'; expiresAt: number;
  project: ReportIdentity;
}
export type ReportDecision = 'approved' | 'rejected' | 'revoked' | 'cancelled';
export interface ReportGrant { decision: ReportDecision; binding: string; at: number }
export interface ReportReceipt { key: string; status: 'requested' | 'confirmed' | 'unknown' | 'not_started'; filename: string; message: string }
export interface ReportRecord { revision: number; state: { subject: ReportSubject; [key: string]: unknown }; binding: string; grant?: ReportGrant; effect?: ReportReceipt }
export interface ReportLedger { records: Record<string, ReportRecord>; effects: Record<string, ReportReceipt> }
export interface ReportStorage { transact<T>(change: (ledger: ReportLedger) => T): Promise<T> }
export type ReportOperation = 'context' | 'load' | 'save' | 'deliver';
export type ReportHandler = (operation: ReportOperation, args: unknown) => Promise<unknown>;
export interface ReportEffect { (content: string, filename: string, key: string): Promise<Pick<ReportReceipt, 'status' | 'message'>> }
const idPattern = /^[a-zA-Z0-9_-]{1,80}$/;
export const emptyReportLedger = (): ReportLedger => ({ records: {}, effects: {} });
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const clone = <T>(value: T): T => structuredClone(value);
const stable = (value: unknown): string => JSON.stringify(value && typeof value === 'object' ? Array.isArray(value) ? value.map(item => JSON.parse(stable(item))) : Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,item])=>[key,JSON.parse(stable(item))])) : value);
export async function reportDigest(value: unknown) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(value))))).map(byte=>byte.toString(16).padStart(2,'0')).join(''); }
export async function reportIdentity(project: ProjectSource): Promise<ReportIdentity> { return {projectId:project.id,version:project.version,sourceDigest:await reportDigest(project)}; }
function id(value: unknown) { if (typeof value !== 'string' || !idPattern.test(value) || ['constructor','prototype','__proto__'].includes(value)) throw new Error('report_id'); return value; }
function subject(value: unknown): ReportSubject {
  const data = object(value), params = object(data.parameters), project = object(data.project);
  id(data.requestId); id(data.reportId);
  if (!Number.isSafeInteger(data.reportVersion) || Number(data.reportVersion)<1 || typeof data.artifact!=='string' || !data.artifact.length || data.artifact.length>12000 || params.format!=='json' || typeof params.question!=='string' || params.question.length>1000 || data.recipient!=='local-device' || data.scope!=='one-report-file' || !Number.isSafeInteger(data.expiresAt) || typeof project.sourceDigest!=='string' || !/^[a-f0-9]{64}$/.test(project.sourceDigest)) throw new Error('report_subject');
  if (JSON.stringify(data).length>14000) throw new Error('report_size');
  return clone(data) as unknown as ReportSubject;
}

/** Host capability boundary: opaque learner state, trusted review records and an idempotent local effect. */
export class ReportStore {
  constructor(private storage: ReportStorage, private effect: ReportEffect, private now = () => Date.now()) {}
  private async transaction<T>(change:(ledger:ReportLedger)=>T):Promise<T>{
    try{return await this.storage.transact(change);}catch(error){throw safeReportError(error);}
  }
  async list() { return this.transaction(ledger => clone(Object.values(ledger.records))); }
  async review(reportId: string, binding: string, decision: ReportDecision) {
    id(reportId);
    if (!['approved','rejected','revoked','cancelled'].includes(decision)) throw new Error('report_decision');
    return this.transaction(ledger => {
      const record = ledger.records[reportId];
      if (!record || record.binding!==binding) throw new Error('report_changed：预览版本已变化，请重新查看');
      if (decision==='approved' && (record.state.subject.expiresAt<=this.now() || record.grant && record.grant.decision!=='approved')) throw new Error('report_review_closed：请创建新的审批请求');
      record.grant = {decision,binding,at:this.now()};
      return clone(record);
    });
  }
  handler(project: ProjectSource): ReportHandler {
    const identity = reportIdentity(clone(project));
    return async (operation, value) => {
      const current = await identity;
      if (operation==='context') return {...current,now:this.now()};
      const args = object(value), reportId = id(args.id);
      if (operation==='load') return this.transaction(ledger => clone(ledger.records[reportId] ?? null));
      if (operation==='save') {
        const state = object(args.state), candidate = subject(state.subject);
        if (candidate.reportId!==reportId || stable(candidate.project)!==stable(current)) throw new Error('report_source_changed');
        const binding = await reportDigest(candidate);
        return this.transaction(ledger => {
          const previous=ledger.records[reportId];
          if (args.revision!==(previous?.revision ?? 0)) throw new Error('report_conflict：记录已变化，请重新读取');
          if (Object.keys(ledger.records).length>=40 && !previous) throw new Error('report_storage_limit');
          const same=previous?.binding===binding;
          const record:ReportRecord={revision:(previous?.revision??0)+1,state:clone(state) as ReportRecord['state'],binding,...(same && previous?.grant ? {grant:previous.grant}:{}),...(same && previous?.effect?{effect:previous.effect}:{})};
          // A closed request cannot be resurrected by changing unrelated state or clearing a guest flag.
          if (!same && previous?.state.subject.requestId===candidate.requestId) throw new Error('report_new_request_required');
          ledger.records[reportId]=record;return clone(record);
        });
      }
      if (operation!=='deliver') throw new Error('report_operation');
      const initial=await this.transaction(ledger=>clone(ledger.records[reportId]??null));
      if (!initial) throw new Error('report_missing');
      const proposal=initial.state.subject;
      const key=await reportDigest({reportId:proposal.reportId,reportVersion:proposal.reportVersion,artifact:proposal.artifact,parameters:proposal.parameters,recipient:proposal.recipient,scope:proposal.scope,project:proposal.project});
      const intent=await this.transaction(ledger=>{
        const record=ledger.records[reportId];
        if (!record || record.revision!==args.revision || record.binding!==initial.binding) throw new Error('report_conflict');
        if (stable(record.state.subject.project)!==stable(current)) throw new Error('report_source_changed');
        if (record.state.subject.expiresAt<=this.now()) throw new Error('report_expired');
        if (record.grant?.decision!=='approved' || record.grant.binding!==record.binding) throw new Error('report_not_approved');
        const existing=ledger.effects[key];
        if (existing && existing.status!=='not_started') {record.effect=existing;return {fresh:false,receipt:clone(existing)};}
        const receipt:ReportReceipt={key,status:'unknown',filename:`report-${key.slice(0,24)}.json`,message:'交付意图已保存；若未取得回执，需核对实际文件，不能自动重试。'};
        ledger.effects[key]=receipt; record.effect=receipt;
        return {fresh:true,receipt};
      });
      if (!intent.fresh) return intent;
      let outcome:Pick<ReportReceipt,'status'|'message'>;
      try { outcome=await this.effect(proposal.artifact,intent.receipt.filename,key); }
      catch { outcome={status:'unknown',message:'交付结果未知，请核对文件；本记录不会自动重试。'}; }
      if (!['requested','confirmed','unknown','not_started'].includes(outcome.status)) outcome={status:'unknown',message:'交付回执无效，请人工核对。'};
      const receipt={...intent.receipt,...outcome};
      await this.transaction(ledger=>{ledger.effects[key]=receipt;const record=ledger.records[reportId];if(record?.binding===initial.binding)record.effect=receipt;});
      return {fresh:true,receipt};
    };
  }
}
