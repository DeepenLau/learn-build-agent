import {readEvaluationPlan,readEvaluationTextPreviews,validEvaluationRow} from './evaluation-engine';
import type { ProjectEvaluation } from './evaluation';
import { readProjectSource } from './source';
export const evaluationHistoryKey='business-assistant:project-evaluations:v1';
export interface EvaluationStorage {getItem(key:string):string|null|Promise<string|null>;setItem(key:string,value:string):void|Promise<void>;removeItem?(key:string):void|Promise<void>}
export function readEvaluationReport(value:unknown):ProjectEvaluation {
 if(!value||typeof value!=='object')throw new Error('评测报告格式无效');
 const report=value as ProjectEvaluation;
 if(report.mode!=='simulated'||!['complete','stopped'].includes(report.status)||!report.plan||!Array.isArray(report.plan.samples)||report.plan.samples.length<1||report.plan.samples.length>6||!Array.isArray(report.sources)||report.sources.length!==2||!Array.isArray(report.runs)||!Array.isArray(report.rows)||report.runs.length!==report.plan.samples.length*2||report.rows.length!==report.runs.length||typeof report.planDigest!=='string')throw new Error('评测报告格式无效');
 readEvaluationPlan(report.plan);if(report.textPreviewSamples!==undefined)readEvaluationTextPreviews(report.textPreviewSamples,report.plan);if(!report.rows.every(validEvaluationRow)||!report.sources.every(source=>typeof source.label==='string'))throw new Error('evaluation_record_shape');
 readProjectSource(report.rules.project);for(const source of report.sources)readProjectSource(source.project);
 for(const[index,run]of report.runs.entries())if(run.candidate!==report.sources[Math.floor(index/report.plan.samples.length)].label||run.sampleId!==report.plan.samples[index%report.plan.samples.length].id||report.rows[index].candidate!==run.candidate||report.rows[index].sampleId!==run.sampleId||!Array.isArray(run.steps))throw new Error('评测计划与记录不一致');
 return {...structuredClone(report),id:typeof report.id==='string'?report.id:crypto.randomUUID()};
}

interface HistoryState {reports:ProjectEvaluation[];persistedIds:string[];status:'loading'|'saved'|'memory';error:string|null;originalRaw:string|null}
export class EvaluationHistory {
 private writable=false;
 private state:HistoryState={reports:[],persistedIds:[],status:'loading',error:null,originalRaw:null};
 constructor(private storage:EvaluationStorage){}
 getSnapshot=()=>this.state;
 async load(){
  this.writable=false;
  try{
   const raw=await this.storage.getItem(evaluationHistoryKey);
   this.state={...this.state,originalRaw:raw};
   if(raw!==null){
    const data=JSON.parse(raw);
    if(data.version!==1||!Array.isArray(data.reports))throw new Error('evaluation_history_shape');
    const reports:ProjectEvaluation[]=data.reports.map(readEvaluationReport);
    this.state={reports,persistedIds:reports.map(report=>report.id),status:'saved',error:null,originalRaw:null};
   }else this.state={...this.state,status:'saved',error:null};
   this.writable=true;
  }catch{this.state={...this.state,status:'memory',error:'原评测记录无法读取，已保留原文；本次结果仅保留在内存，可下载备份。'};}
 }
 async save(report:ProjectEvaluation){
  const saved=readEvaluationReport(report),previous=this.state.reports.find(item=>item.id===saved.id);
  if(previous&&JSON.stringify(previous)!==JSON.stringify(saved))throw new Error('evaluation_id_conflict');
  const reports=previous?this.state.reports:[saved,...this.state.reports];
  this.state={...this.state,reports};
  if(!this.writable||this.state.originalRaw!==null){this.state={...this.state,status:'memory'};return false;}
  try{
   await this.storage.setItem(evaluationHistoryKey,JSON.stringify({version:1,reports}));
   this.state={...this.state,persistedIds:reports.map(item=>item.id),status:'saved',error:null};
   return true;
  }catch{
   this.state={...this.state,status:'memory',error:'评测记录未能写入存储；旧持久记录未改，本次结果仍在本页，可下载备份。'};
   return false;
  }
 }
 async clear(){
  try{
   if(this.storage.removeItem){
    await this.storage.removeItem(evaluationHistoryKey);
   }else{
    await this.storage.setItem(evaluationHistoryKey,JSON.stringify({version:1,reports:[]}));
   }
   this.writable=true;
   this.state={reports:[],persistedIds:[],status:'saved',error:null,originalRaw:null};
   return true;
  }catch{
   this.state={...this.state,error:'未能清空工程评测记录，请稍后重试。'};
   return false;
  }
 }
}
