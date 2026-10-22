import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';

const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const data={dataset:'mcp-check-v1',rows:[
  {id:'mcp-east',month:'2026-10',region:'华东',channel:'online',product:'A',quantity:1,amountCents:7100},
  {id:'mcp-south',month:'2026-10',region:'华南',channel:'offline',product:'B',quantity:2,amountCents:9300},
  {id:'mcp-old',month:'2026-09',region:'华东',channel:'online',product:'A',quantity:1,amountCents:50000},
]};
const fact={filters:{month:'2026-10',region:'华东'},dataset:data.dataset,unit:'分',status:'found',amountCents:7100,rowIds:['mcp-east']};
const evidence=(result:SandboxResult)=>`${result.status}；${result.events?.filter(event=>event.kind==='mcp-message').length??0} 条实际 SDK 协议消息；${result.error??JSON.stringify(result.value)}`;
function protocol(result:SandboxResult,discovery:boolean,call:boolean) {
  const events=result.events??[],messages=events.filter(event=>event.kind==='mcp-message').map(event=>object(event.output));
  const sent=messages.filter(item=>item.direction==='sent').map(item=>object(item.message));
  const received=messages.filter(item=>item.direction==='received').map(item=>object(item.message));
  const requests=sent.filter(item=>'id'in item),methods=requests.map(item=>item.method);
  if(!methods.includes('initialize')||discovery&&!methods.includes('tools/list')||call&&!methods.includes('tools/call'))return false;
  if(requests.some(request=>received.filter(item=>item.id===request.id).length!==1))return false;
  if(!sent.some(item=>item.method==='notifications/initialized'&&!('id'in item)))return false;
  if(!events.some(event=>event.kind==='mcp-state'&&object(event.output).closed===true))return false;
  if(discovery){
    const discovered=events.find(event=>event.kind==='mcp-state'&&object(event.input).method==='tools/list')?.output;
    const tool=Array.isArray(object(discovered).tools)?object((object(discovered).tools as unknown[])[0]):{};
    const model=events.find(event=>event.kind==='model-request')?.input as ModelRequest|undefined;
    const sentTool=model?.tools?.map(object).find(item=>item.name==='query_sales');
    if(!sentTool||sentTool.description!==tool.description||!sameValue(sentTool.parameters,tool.inputSchema))return false;
  }
  return true;
}
export function mcpCheckPlan(lesson:ProjectLesson):CheckPlan {
  const discovery=lesson.check!=='mcp-initialize',call=!['mcp-initialize','mcp-discovery'].includes(lesson.check);
  const checks:BehaviorCheck[]=[];
  for(const [id,label,fixture,expected] of [
    ['source','替换记录后保留金额、条件和来源',data,fact],
    ['zero','有来源的零金额', {...data,rows:[{...data.rows[0],amountCents:0}]},{...fact,amountCents:0}],
    ['empty','空结果保留查询范围',{...data,rows:[]},{...fact,status:'empty',amountCents:null,rowIds:[]}],
  ] as const)checks.push({id,label,input:'2026-10 华东销售额',data:fixture,expected,verify:(result,rule)=>({passed:protocol(result,discovery,call)&&sameValue(object(result.value).facts,[rule.expected]),evidence:evidence(result)})});
  checks.push({id:'capability',label:'无工具能力时不进入模型问答',input:'2026-10 华东销售额',data,scenario:'mcp-no-tools',expectedStatus:'failed',verify:result=>({passed:!!result.error?.includes('mcp_capability')&&!result.events?.some(event=>event.kind==='model-request'),evidence:evidence(result)})});
  if(call)checks.push({id:'tool-error',label:'工具执行失败不冒充空集',input:'2026-10 华东销售额',data,scenario:'mcp-tool-failure',verify:result=>({passed:protocol(result,true,true)&&sameValue(object(result.value).facts,[])&&Array.isArray(object(result.value).errors)&&(object(result.value).errors as unknown[]).some(item=>object(item).code==='data_unavailable'),evidence:evidence(result)})});
  if(['mcp-result','mcp-challenge'].includes(lesson.check)){
    checks.push({id:'text-fallback',label:'只有文本时解码并验证同一事实',input:'2026-10 华东销售额',data,scenario:'mcp-text-only',verify:result=>({passed:protocol(result,true,true)&&sameValue(object(result.value).facts,[fact]),evidence:evidence(result)})});
    checks.push({id:'conflict',label:'拒绝文本与结构化事实矛盾',input:'2026-10 华东销售额',data,scenario:'mcp-conflicting-result',verify:result=>({passed:sameValue(object(result.value).facts,[])&&Array.isArray(object(result.value).errors)&&(object(result.value).errors as unknown[]).some(item=>object(item).code==='invalid_result'),evidence:evidence(result)})});
  }
  return {version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000},checks};
}
