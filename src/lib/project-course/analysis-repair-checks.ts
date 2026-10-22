import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, ProjectScenario, SandboxResult } from '../execution/types';
import type { AnalysisResult } from '../analysis/types';
import type { ProjectLesson } from './guide';
import { salesQueryCheckData } from './sales-query-checks';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const input='分析2026-10华东线上销售额并修复错误';
const expected={kind:'regions',status:'found',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b'],groups:[{region:'华东',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b']}],filters:{month:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分'};
const regressionFacts=[
 {kind:'regions',status:'empty',amountCents:null,rowCount:0,quantity:0,rowIds:[],groups:[],filters:{month:'2026-09',region:'华南',channel:'offline'},dataset:'analysis-regression-empty-v1',unit:'分'},
 {kind:'regions',status:'found',amountCents:0,rowCount:1,quantity:1,rowIds:['known-zero'],groups:[{region:'华南',amountCents:0,rowCount:1,quantity:1,rowIds:['known-zero']}],filters:{month:'2026-09',region:'华南',channel:'online'},dataset:'analysis-regression-zero-v1',unit:'分'},
];
function normalize(value:unknown,key=''):unknown {if(Array.isArray(value))return key==='rowIds'?[...value].sort():value.map(item=>normalize(item));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([name,item])=>[name,normalize(item,name)]));return value;}
const equal=(a:unknown,b:unknown)=>sameValue(normalize(a),normalize(b));
function attempts(result:SandboxResult){return result.events?.filter(event=>event.kind==='analysis-result').map(event=>event.output as AnalysisResult)??[];}
function decoded(analysis:AnalysisResult|undefined){try{return object(JSON.parse(analysis?.artifact?.content??''));}catch{return{};}}
function paired(result:SandboxResult){
 const events=result.events??[],requests=events.filter(event=>event.kind==='model-request');
 for(const executed of events.filter(event=>event.kind==='tool-result')){
  const sent=requests.find(event=>event.sequence>executed.sequence&&(event.input as ModelRequest).input instanceof Array&&((event.input as ModelRequest).input as unknown[]).some(item=>object(item).type==='function_call_output'&&object(item).call_id===executed.callId));
  if(!sent)return false;
  const receipt=((sent.input as ModelRequest).input as unknown[]).map(object).find(item=>item.type==='function_call_output'&&item.call_id===executed.callId)!;
  try{if(!sameValue(JSON.parse(String(receipt.output)),executed.output))return false;}catch{return false;}
 }
 return requests.length>=2;
}
function bound(result:SandboxResult){
 const [before,after]=attempts(result);if(!before||!after)return false;
 return before.snapshot.sourceDigest!==after.snapshot.sourceDigest&&after.snapshot.repairOf?.id===before.snapshot.id&&after.snapshot.repairOf.baseDigest===before.snapshot.sourceDigest&&before.snapshot.dataDigest===after.snapshot.dataDigest&&before.snapshot.regressions?.length===2&&after.snapshot.regressions?.length===2;
}
const evidence=(result:SandboxResult)=>`${result.status}；${result.events?.filter(event=>event.kind==='analysis-start').length??0} 次真实分析；${result.error??JSON.stringify(result.value)}`;
export function analysisRepairCheckPlan(lesson:ProjectLesson):CheckPlan {
 const checks:BehaviorCheck[]=[];
 if(lesson.check==='repair-evidence'){
  checks.push({id:'captured-failure',label:'首错回传安全类型、目标摘要和独立期望值',input,data:salesQueryCheckData,verify:result=>{
   const records=attempts(result),receipt=object(result.events?.find(event=>event.kind==='tool-result')?.output),target=object(receipt.repair),failure=object(receipt.failure);
   return{passed:records.length===1&&target.analysisId===records[0].snapshot.id&&target.baseDigest===records[0].snapshot.sourceDigest&&failure.kind==='validation'&&equal(object(target.goal).current,expected)&&equal(object(result.value).facts,[])&&paired(result),evidence:evidence(result)};
  }});
 }else{
  const success=(id:string,label:string,wanted:unknown=expected,data:unknown=salesQueryCheckData,question=input,scenario:ProjectScenario='normal',needsRepair=true)=>checks.push({id,label,input:question,data,scenario,expected:wanted,verify:(result,rule)=>{
   const all=attempts(result),last=all.at(-1),file=decoded(last),value=object(result.value);
   return{passed:all.length===(needsRepair?2:1)&&(!needsRepair||bound(result))&&last?.status==='completed'&&equal(file.current,rule.expected)&&equal(file.regressions,regressionFacts)&&equal(value.facts,[rule.expected])&&paired(result),evidence:evidence(result)};
  }});
  success('repaired-current','真实修复当前件数，回传原工具关系');
  const changed={dataset:'repair-new-data',rows:[{id:'new-one',month:'2026-11',region:'华北',channel:'offline',product:'C',amountCents:42,quantity:5},{id:'new-two',month:'2026-11',region:'华北',channel:'offline',product:'A',amountCents:58,quantity:2},{id:'online-noise',month:'2026-11',region:'华北',channel:'online',product:'A',amountCents:999999,quantity:99}]};
  success('changed-data','替换月份、渠道、金额与来源后仍完成独立核对',{...expected,amountCents:100,rowCount:2,quantity:7,rowIds:['new-one','new-two'],groups:[{region:'华北',amountCents:100,rowCount:2,quantity:7,rowIds:['new-one','new-two']}],filters:{month:'2026-11',region:'华北',channel:'offline'},dataset:changed.dataset},changed,'分析2026-11华北线下销售额并修复错误');
  success('already-empty','已有正确空集不多发修复',{...expected,status:'empty',amountCents:null,rowCount:0,quantity:0,rowIds:[],groups:[]},{...salesQueryCheckData,rows:[]},input,'normal',false);
  if(lesson.check!=='repair-patch'){
   for(const scenario of ['repair-compile','repair-runtime'] as const)success(scenario,'按实际位置修复：'+scenario,expected,salesQueryCheckData,input,scenario);
   for(const scenario of ['repair-current-only','repair-repeat-error','repair-capability'] as const)checks.push({id:scenario,label:'修复不通过时保留真实前后证据：'+scenario,input,data:salesQueryCheckData,scenario,verify:result=>({passed:attempts(result).length===2&&bound(result)&&equal(object(result.value).facts,[])&&object(result.events?.find(event=>event.kind==='tool-result'&&event.callId==='repair-analysis')?.output).ok===false&&paired(result),evidence:evidence(result)})});
  }
 }
 for(const scenario of ['repair-stale','repair-outside','repair-budget','repair-data','repair-permission','repair-command','repair-unchanged','repair-ambiguous','repair-unrelated','repair-claim'] as const){
  if(lesson.check==='repair-evidence'&&scenario!=='repair-claim')continue;
  checks.push({id:scenario,label:'没有合法补丁不启动第二分析：'+scenario,input,data:salesQueryCheckData,scenario,verify:result=>({passed:attempts(result).length===1&&!!object(result.events?.find(event=>event.kind==='tool-result')?.output).repair&&equal(object(result.value).facts,[])&&paired(result),evidence:evidence(result)})});
 }
 if(['repair-boundaries','repair-challenge'].includes(lesson.check)){
  checks.push({id:'repair-resource',label:'修复耗尽原额度后不再派发',input,data:salesQueryCheckData,scenario:'repair-resource',expectedStatus:'limited',verify:result=>({passed:result.events?.filter(event=>event.kind==='analysis-start').length===2&&!result.events?.some(event=>event.kind==='final')&&!attempts(result).at(-1)?.artifact,evidence:evidence(result)})});
  checks.push({id:'planned-stop',label:'本项在首分析开始时停止，不继续生成补丁',input,data:salesQueryCheckData,stopAfterEvent:'analysis-start',expectedStatus:'stopped',verify:result=>({passed:result.events?.filter(event=>event.kind==='analysis-start').length===1&&!result.events?.some(event=>event.kind==='final'||event.kind==='analysis-result'),evidence:evidence(result)})});
 }
 return{version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000},checks};
}
