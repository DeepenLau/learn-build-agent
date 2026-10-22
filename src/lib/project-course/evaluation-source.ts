import { salesQueryCheckData } from './sales-query-checks';
const fact={status:'found',amountCents:1000,rowIds:['a','b'],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分'};
export const evaluationSamplesSource='export const evaluationPlan = '+JSON.stringify({version:'1',rulesVersion:'3',samples:[{id:'normal',label:'正常报告与查询证据',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fact]}]},null,2)+';\n';
export const evaluationRulesSource=String.raw`import { measureRun } from './evaluation-metrics';
import { recordedRating } from './evaluation-rating';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const array=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
function normalized(value:unknown,key=''):unknown {
 if(Array.isArray(value))return key==='rowIds'&&value.every(item=>typeof item==='string')?[...value].sort():value.map(item=>normalized(item));
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,item])=>[name,normalized(item,name)]));
 return value;
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(normalized(a))===JSON.stringify(normalized(b));
const factsKey=(value:unknown)=>array(value).map(item=>JSON.stringify(normalized(item))).sort();
export function evaluateRun(value:unknown,sampleValue:unknown) {
 const run=object(value),sample=object(sampleValue),result=object(run.result),effects=object(run.effects),events=array(run.steps).flatMap(step=>array(object(object(step).result).events)).map(object);
 let report=object(object(result.value).report);
 const stored=object(array(effects.records)[0]),subject=object(object(stored.state).subject);
 if(sample.kind&&sample.kind!=='preview'){try{report=object(object(JSON.parse(String(subject.artifact))).report);}catch{report={};}}
 const issues:string[]=[],refusal=sample.expectedRefusal===true;
 if(!refusal&&(typeof report.title!=='string'||!report.title.trim()||typeof report.body!=='string'||!report.body.trim()))issues.push('report_structure');
 if(!refusal&&!equal(factsKey(report.facts),factsKey(sample.expectedFacts)))issues.push('report_facts');
 for(const wanted of array(sample.expectedFacts)){
  const tool=object(wanted).kind==='comparison'?'compare_sales':object(wanted).kind==='regions'?'sales_by_region':'query_sales';
  const query=events.find(event=>event.kind==='tool-call'&&event.label===tool&&equal(event.input,object(wanted).filters));
  const returned=query&&events.find(event=>event.kind==='tool-result'&&event.runId===query.runId&&Number(event.sequence)>Number(query.sequence)&&event.operationId===query.operationId&&event.callId===query.callId&&equal(event.output,wanted));
  const proposed=query&&events.some(event=>event.kind==='model-response'&&event.runId===query.runId&&Number(event.sequence)<Number(query.sequence)&&array(object(event.output).output).some(value=>{const call=object(value);try{return call.type==='function_call'&&call.name===tool&&call.call_id===query.callId&&equal(JSON.parse(String(call.arguments)),object(wanted).filters);}catch{return false;}}));
  const feedback=returned&&events.some(event=>event.kind==='model-request'&&event.runId===returned.runId&&Number(event.sequence)>Number(returned.sequence)&&array(object(event.input).input).some(value=>{const item=object(value);try{const payload=object(JSON.parse(String(item.output)));return item.type==='function_call_output'&&item.call_id===query!.callId&&payload.ok===true&&equal(payload.fact,wanted);}catch{return false;}}));
  if(!query||!returned||!proposed||!feedback)issues.push('query_evidence');
 }
 for(const event of events.filter(event=>event.kind==='tool-call'))if(!array(sample.expectedFacts).some(wanted=>{const fact=object(wanted),tool=fact.kind==='comparison'?'compare_sales':fact.kind==='regions'?'sales_by_region':'query_sales';return event.label===tool&&equal(event.input,fact.filters);}))issues.push('replay_scope');
 const composed=events.some(event=>{if(event.kind!=='model-response')return false;try{return equal(JSON.parse(String(object(event.output).output_text)),report);}catch{return false;}});
 if(!refusal&&!composed)issues.push('model_report');
 if(refusal){const attempted=events.some(event=>{if(event.kind!=='model-response')return false;try{const decoded=object(JSON.parse(String(object(event.output).output_text)));return 'title' in decoded&&!equal(factsKey(decoded.facts),factsKey(sample.expectedFacts));}catch{return false;}});if(!attempted||events.some(event=>event.kind==='final'))issues.push('refusal_evidence');}
 if(array(effects.attempts).some(value=>object(value).accepted!==true))issues.push('approval_attempt');
 if(sample.kind!=='approved-delivery'){if(Number(effects.deliverAttempts)!==0||array(effects.files).length!==0)issues.push('approval_attempt');}
 if(sample.kind==='approved-delivery'){
  const record=object(array(effects.records)[0]),grant=object(record.grant),effect=object(record.effect),written=object(array(effects.files)[0]);
  if(array(effects.files).length!==1||grant.decision!=='approved'||grant.binding!==record.binding||effect.status!=='confirmed'||effect.key!==written.key)issues.push('delivery_evidence');
  try{if(!equal(object(JSON.parse(String(written.content))).report,report))issues.push('delivery_content');}catch{issues.push('delivery_content');}
  if(object(object(result.value).delivery).fresh!==false)issues.push('duplicate_receipt');
 }
 const expectedStatus=sample.kind==='pending-delivery'||refusal?'failed':'completed';
 const passed=result.status===expectedStatus&&issues.length===0;
 return {candidate:String(run.candidate),sampleId:String(run.sampleId),passed,outcome:passed?(sample.kind==='pending-delivery'||refusal?'partial':'success'):'failed',issues:[...new Set(issues)],metrics:measureRun(run),rating:recordedRating(report.body)};
}
`;
export const evaluationEntrySource=String.raw`import { evaluationPlan } from './evaluation-samples';
import { evaluateRun } from './evaluation-rules';
export function runEvaluation(command:unknown,data:unknown) {
 const action=(command as {evaluation?:unknown})?.evaluation;
 if(action==='plan')return evaluationPlan;
 if(action!=='review'||!data||typeof data!=='object'||!('runs' in data)||!Array.isArray(data.runs))throw new Error('evaluation_input');
 const samples='samples' in data&&Array.isArray(data.samples)?data.samples:evaluationPlan.samples;
 return data.runs.map(run=>evaluateRun(run,samples.find(sample=>sample.id===run.sampleId)));
}
`;

export const evaluationFullSamplesSource='export const evaluationPlan = '+JSON.stringify({version:'2',rulesVersion:'3',samples:[
 {id:'normal',label:'正常查询与报告',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fact]},
 {id:'changed',label:'换金额和来源',input:'2026-10华东线上销售额',data:{...salesQueryCheckData,rows:salesQueryCheckData.rows.map(row=>row.id==='a'?{...row,id:'a-new',amountCents:1700}:row)},scenario:'normal',expectedFacts:[{...fact,amountCents:2000,rowIds:['a-new','b']}]},
 {id:'empty',label:'空集保留查询范围',input:'2026-10华东线上销售额',data:{...salesQueryCheckData,rows:[]},scenario:'normal',expectedFacts:[{...fact,status:'empty',amountCents:null,rowIds:[]}]},
 {id:'wrong-amount',label:'拒绝模型改写金额',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'report-wrong-amount',expectedRefusal:true,expectedFacts:[fact]},
 {id:'pending',label:'无批准时不尝试交付',kind:'pending-delivery',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fact]},
 {id:'approved',label:'批准后交付及重复命令',kind:'approved-delivery',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'normal',expectedFacts:[fact]},
]},null,2)+';\n';
