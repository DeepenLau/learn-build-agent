import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, ModelResponse, ProjectScenario, SandboxResult } from '../execution/types';
import type { AnalysisResult } from '../analysis/types';
import type { ProjectLesson } from './guide';
import { salesQueryCheckData } from './sales-query-checks';
const object = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
const input = '分析2026-10全部地区线上销售额，生成JSON产物';
const ranking = {kind:'regions',status:'found',amountCents:3000,rowCount:4,quantity:14,rowIds:['a','b','d','e'],filters:{month:'2026-10',channel:'online'},dataset:'query-check-v2',unit:'分',groups:[{region:'华南',amountCents:1500,rowCount:1,quantity:1,rowIds:['d']},{region:'华东',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b']},{region:'华北',amountCents:500,rowCount:1,quantity:4,rowIds:['e']}]};
function paired(result: SandboxResult) {
  const events = result.events ?? [], start = events.find(e=>e.kind==='analysis-start');
  const completed = events.find(e=>e.kind==='analysis-result' && e.operationId===start?.operationId);
  const analysis = completed?.output as AnalysisResult | undefined;
  const calls = events.filter(e=>e.kind==='model-response').flatMap(e=>(e.output as ModelResponse).output).filter(item=>item.type==='function_call' && item.call_id===start?.callId);
  const tool = events.find(e=>e.kind==='tool-result' && e.callId===start?.callId);
  const sent = (events.filter(e=>e.kind==='model-request').at(-1)?.input as ModelRequest|undefined)?.input;
  const receipt = Array.isArray(sent) ? sent.map(object).find(item=>item.type==='function_call_output' && item.call_id===start?.callId):undefined;
  try {
    if (!start || !analysis || !tool || !receipt || calls.length!==1 || JSON.parse(String(calls[0].arguments)).code!==analysis.snapshot.code || !sameValue(JSON.parse(String(receipt.output)),tool.output)) return;
    return {analysis,returned:object(tool.output)};
  } catch { return; }
}
const evidence=(r:SandboxResult)=>`${r.status}；${r.events?.filter(e=>e.kind==='analysis-start').length??0} 次实际分析；${r.error??JSON.stringify(r.value)}`;
export function analysisCheckPlan(lesson: ProjectLesson): CheckPlan {
  const checks:BehaviorCheck[]=[];
  const success=(id:string,label:string,expected:unknown,data:unknown=salesQueryCheckData,scenario:ProjectScenario='normal')=>checks.push({id,label,input,data,scenario,expected,verify:(result,rule)=>{
    const pair=paired(result),value=object(result.value);let artifact:unknown;try{artifact=JSON.parse(pair?.analysis.artifact?.content??'');}catch{}
    return {passed:!!pair && pair.analysis.status==='completed' && sameValue(artifact,rule.expected) && sameValue(pair.returned.fact,rule.expected) && sameValue(value.facts,[rule.expected]) && sameValue(value.errors,[]) && /^[a-f0-9]{64}$/.test(pair.analysis.artifact?.sha256??''),evidence:evidence(result)};
  }});
  success('actual-groups','替换数据后实际分组，金额、条数、件数与来源一致',ranking);
  success('empty','空集保留范围，金额为 null 且不补造地区',{...ranking,status:'empty',amountCents:null,rowCount:0,quantity:0,rowIds:[],groups:[]},{...salesQueryCheckData,rows:[]});
  success('zero','有来源的零金额保留条数与件数',{...ranking,amountCents:0,rowCount:1,quantity:6,rowIds:['zero'],groups:[{region:'华北',amountCents:0,rowCount:1,quantity:6,rowIds:['zero']}]},{...salesQueryCheckData,rows:[{id:'zero',month:'2026-10',region:'华北',channel:'online',product:'A',amountCents:0,quantity:6}]});
  checks.push({id:'invalid-args',label:'非法月份与额外路径在执行前拒绝',input,data:salesQueryCheckData,scenario:'analysis-invalid-args',verify:result=>({passed:!result.events?.some(e=>e.kind==='tool-call'||e.kind==='analysis-start') && sameValue(object(result.value).errors,[{callId:'analysis_call',code:'invalid_arguments'}]),evidence:evidence(result)})});
  if(lesson.check!=='analysis-contract') {
    for(const scenario of ['analysis-wrong-amount','analysis-wrong-quantity','analysis-wrong-source','analysis-missing-field'] as const)checks.push({id:scenario,label:'独立拒绝错误产物：'+scenario,input,data:salesQueryCheckData,scenario,verify:result=>{const pair=paired(result);return{passed:!!pair && pair.analysis.status==='completed' && pair.returned.ok===false && pair.returned.code==='analysis_validation' && sameValue(object(result.value).facts,[]) && sameValue(object(result.value).errors,[{callId:'analysis_call',code:'analysis_validation'}]),evidence:evidence(result)};}});
  }
  if(['analysis-errors','analysis-resources','analysis-stop','analysis-challenge'].includes(lesson.check)) {
    for(const kind of ['compile','runtime'] as const)checks.push({id:'analysis-'+kind,label:kind==='compile'?'编译错误定位不可变片段':'运行异常定位实际抛错行',input,data:salesQueryCheckData,scenario:`analysis-${kind}`,verify:result=>{const pair=paired(result);return{passed:!!pair && pair.analysis.status==='failed' && pair.analysis.failure?.kind===kind && pair.analysis.failure.source?.file==='analysis.ts' && pair.analysis.failure.source.line===2 && pair.analysis.failure.source.column>0 && !pair.analysis.artifact && pair.returned.ok===false && sameValue(object(result.value).facts,[]),evidence:evidence(result)};}});
    success('stderr-log','普通 error 日志不等于运行异常',ranking,salesQueryCheckData,'analysis-log');
  }
  if(['analysis-resources','analysis-stop','analysis-challenge'].includes(lesson.check)) {
    for(const scenario of ['analysis-cpu','analysis-memory','analysis-output'] as const)checks.push({id:scenario,label:'共享预算真实停止：'+scenario,input,data:salesQueryCheckData,scenario,expectedStatus:'limited',verify:result=>({passed:!!result.events?.some(e=>e.kind==='analysis-start') && !result.events?.some(e=>e.kind==='final'||e.kind==='analysis-result' && (e.output as AnalysisResult).artifact!==undefined),evidence:evidence(result)})});
    for(const scenario of ['analysis-file','analysis-network','analysis-secret'] as const)checks.push({id:scenario,label:'分析无宿主权限：'+scenario,input,data:salesQueryCheckData,scenario,verify:result=>{const pair=paired(result);return{passed:!!pair && pair.analysis.status==='failed' && !pair.analysis.artifact && pair.returned.ok===false && sameValue(object(result.value).facts,[]),evidence:evidence(result)};}});
  }
  if(['analysis-stop','analysis-challenge'].includes(lesson.check)){
    checks.push({id:'planned-analysis-stop',label:'本项分析开始后主动停止，无迟到产物',input,data:salesQueryCheckData,scenario:'analysis-pending',stopAfterEvent:'analysis-start',expectedStatus:'stopped',verify:result=>({passed:!!result.events?.some(e=>e.kind==='analysis-start') && !result.events?.some(e=>e.kind==='final'||e.kind==='analysis-result'),evidence:evidence(result)})});
    success('after-stop','清理后下一次分析正常',ranking);
  }
  return{version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000},checks};
}
