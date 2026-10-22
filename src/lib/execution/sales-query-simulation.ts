import type { FunctionCall, ModelRequest, ModelResponse, ProjectScenario } from './types';
const record=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function supportsSalesQuery(tools: unknown[] | undefined): boolean {
 return tools?.some(tool => Object.hasOwn(record(record(record(tool).parameters).properties), 'channel')) ?? false;
}
export interface SalesQueryPlanItem { name: 'query_sales' | 'sales_by_region' | 'compare_sales'; args: Record<string,string> }
const key=(name:unknown,args:Record<string,unknown>)=>JSON.stringify([name,args.month??null,args.beforeMonth??null,args.afterMonth??null,args.region??null,args.channel??null]);

// Only this simulated adapter interprets the bounded exercise wording.
export function makeSalesQueryPlan(question:string, tools:unknown[]=[]):SalesQueryPlanItem[]{
 const months=[...new Set(question.match(/\b\d{4}-(?:0[1-9]|1[0-2])\b/g)??[])].sort();
 const regions=['华东','华南','华北'].filter(value=>question.includes(value));
 const online=/线上|online/.test(question), offline=/线下|offline/.test(question);
 if(!months.length||months.length>2||online&&offline)throw new Error('simulation_scope：提供一至两个月份和一个渠道');
 const channels: Record<string, string> =online?{channel:'online'}:offline?{channel:'offline'}:{};
 const scopes: Record<string, string>[] =question.includes('全部地区')||!regions.length?[{}]:regions.map(region=>({region}));
 let plan:SalesQueryPlanItem[];
 if(question.includes('比较')){
  if(months.length!==2||scopes.length!==1)throw new Error('simulation_scope：比较需要两个不同月份与同一地区范围');
  const scope={...scopes[0],...channels};
  plan=[...months.map(month=>({name:'query_sales' as const,args:{month,...scope}})),{name:'compare_sales',args:{beforeMonth:months[0],afterMonth:months[1],...scope}}];
 }else{
  if(months.length!==1)throw new Error('simulation_scope：两个月份请明确要求比较');
  const name=question.includes('排名')||question.includes('按地区')?'sales_by_region':'query_sales';
  plan=scopes.map(scope=>({name,args:{month:months[0],...scope,...channels}}));
 }
 if(plan.some(item=>!tools.some(tool=>record(tool).name===item.name)))throw new Error('simulation_scope：当前工程未公开所需查询工具');
 return plan;
}
export function simulateSalesQueryResponse(request:ModelRequest,scenario:ProjectScenario):ModelResponse{
 const all=(Array.isArray(request.input)?request.input:[{role:'user',content:request.input}]).map(record);
 const userIndex=all.findLastIndex(item=>item.role==='user'), items=all.slice(userIndex);
 const question=String(items[0]?.content??'');
 const finish=(value:unknown):ModelResponse=>{const text=JSON.stringify(value);return{output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};};
 if(question==='介绍当前能力')return finish({answer:'可以按月份、地区和渠道查询课程记录，汇总地区并比较两期事实。',facts:[],errors:[]});
 if(scenario==='loop-empty')return{output_text:' ',output:[{type:'reasoning',id:'empty',summary:[]}]};
 const plan=makeSalesQueryPlan(question,request.tools);
 const calls=items.filter(item=>item.type==='function_call'),outputs=items.filter(item=>item.type==='function_call_output');
 if(calls.length!==outputs.length||new Set(calls.map(call=>call.call_id)).size!==calls.length||new Set(outputs.map(output=>output.call_id)).size!==outputs.length)throw new Error('simulation_feedback：当前轮调用与回执不完整或重复');
 const completed=new Set<string>(),facts:unknown[]=[],errors:unknown[]=[];
 for(const output of outputs){
  const call=calls.find(call=>call.call_id===output.call_id);if(!call)throw new Error('simulation_feedback：孤立回执');
  const result=record(JSON.parse(String(output.output)));
  if(result.ok===true)facts.push(result.fact);else if(result.ok===false&&typeof result.code==='string')errors.push({callId:output.call_id,code:result.code});else throw new Error('simulation_feedback：无效工具结果');
  try{completed.add(key(call.name,record(JSON.parse(String(call.arguments)))));}catch{/* Invalid JSON is represented by its paired failure. */}
 }
 let pending=plan.filter(item=>!completed.has(key(item.name,item.args)));
 if(outputs.length&&(scenario.startsWith('tool-')||scenario==='query-invalid-channel'))pending=[];
 if(scenario==='loop-no-final')pending=[plan[0]];
 if(!pending.length){
  if(scenario==='tool-wrong-fact'&&facts.length)facts[0]={...record(facts[0]),amountCents:1};
  if(scenario==='tool-bad-final')return{output_text:'{"answer":',output:[]};
  const comparison=facts.map(record).find(fact=>fact.kind==='comparison');
  const answer=errors.length?(comparison?'部分查询失败，保留已取得事实，比较尚未完成。':facts.length?'部分查询失败，已取得的事实保留。':'当前查询失败，请查看错误回执。'):comparison?.status==='zero_base'?'基期为零，差额见比较事实，增长率不可计算。':comparison?.status==='incomplete'?'缺少可比较的销售记录，差额与增长率未计算。':facts.length&&facts.every(fact=>record(fact).status==='empty')?'该查询范围没有记录。':'已根据查询事实组织说明，金额单位为分。';
  return finish({answer,facts,errors});
 }
 if(pending.some(item=>item.name==='query_sales'))pending=pending.filter(item=>item.name!=='compare_sales');
 if(scenario==='loop-reversed')pending.reverse();
 if(scenario==='loop-sequential'||scenario==='loop-reused-id')pending=pending.slice(0,1);
 if(scenario==='query-duplicate-requests'&&!outputs.length)pending=Array.from({length:3},()=>plan[0]);
 if(scenario==='loop-many-tools'&&!outputs.length)pending=Array.from({length:7},()=>plan[0]);
 const turn=all.filter(item=>item.role==='user').length;
 const next=pending.map((item,index):FunctionCall=>{
  let hash=0;for(const char of key(item.name,item.args))hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
  const call:FunctionCall={type:'function_call',name:item.name,call_id:`query_${turn}_${hash.toString(16)}`,arguments:JSON.stringify(item.args)};
  if(scenario==='tool-changed-id')call.call_id=`replacement_${turn}_${hash.toString(16)}`;
  if(scenario==='loop-no-final')call.call_id+=`_again_${calls.length}`;
  if(scenario==='loop-many-tools'||scenario==='query-duplicate-requests')call.call_id+=`_item_${index}`;
  if(scenario==='tool-unknown')call.name='missing_tool';if(scenario==='tool-prototype')call.name='constructor';
  if(scenario==='tool-bad-json')call.arguments='{';if(scenario==='tool-missing-month')call.arguments='{}';
  if(scenario==='tool-bad-month')call.arguments=JSON.stringify({...item.args,month:'2026-13'});
  if(scenario==='tool-bad-region')call.arguments=JSON.stringify({...item.args,region:'其它地区'});
  if(scenario==='query-invalid-channel')call.arguments=JSON.stringify({...item.args,channel:'fax'});
  if(scenario==='tool-extra-args')call.arguments=JSON.stringify({...item.args,execute:'write'});
  return call;
 });
 if(scenario==='loop-duplicate-id'){if(next.length===1)next.push({...next[0]});next[1].call_id=next[0].call_id;}
 if(scenario==='loop-reused-id'&&calls.length)next[0].call_id=String(calls[0].call_id);
 const text='正在按查询范围读取课程记录。';return{output_text:text,output:[{type:'reasoning',id:`query-context-${turn}-${calls.length}`,summary:[]},{type:'message',role:'assistant',content:[{type:'output_text',text}]},...next]};
}
