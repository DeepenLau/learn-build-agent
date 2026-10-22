import { simulatedAnalysisCode } from './analysis-simulation';
import { makeSalesQueryPlan } from './sales-query-simulation';
import type { ModelRequest, ModelResponse, ProjectScenario } from './types';
export const repairScenarios=['repair-compile','repair-runtime','repair-stale','repair-outside','repair-budget','repair-data','repair-permission','repair-command','repair-unchanged','repair-ambiguous','repair-unrelated','repair-claim','repair-current-only','repair-repeat-error','repair-capability','repair-resource'] as const;
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function simulateAnalysisRepairResponse(request:ModelRequest,scenario:ProjectScenario):ModelResponse|undefined {
 if(!request.tools?.some(tool=>object(tool).name==='repair_analysis') || scenario!=='normal'&&!repairScenarios.some(value=>value===scenario))return;
 const items=Array.isArray(request.input)?request.input.map(object):[{role:'user',content:request.input}],latest=items.findLastIndex(item=>item.role==='user'),question=String(items[latest]?.content??'');
 if(!question.includes('分析'))return;
 const receipts=items.slice(latest+1).filter(item=>item.type==='function_call_output').map(item=>({callId:String(item.call_id),result:object(JSON.parse(String(item.output)))}));
 if(!receipts.length){
  const query=makeSalesQueryPlan(question,request.tools).find(call=>call.name==='query_sales');if(!query)return;
  let code=simulatedAnalysisCode.replace('quantity: groups.reduce((sum,g) => sum + g.quantity, 0)','quantity: data.rows.length');
  if(scenario==='repair-compile')code=simulatedAnalysisCode.replace("return { kind: 'regions'","return (; return { kind: 'regions'");
  if(scenario==='repair-runtime')code=simulatedAnalysisCode.replace("console.log('分析记录数', data.rows.length);","throw new Error('analysis_demo_failure');");
  return{output_text:'模拟器提供一个待修复片段，接下来会真实运行。',output:[{type:'function_call',call_id:'initial-analysis',name:'analyze_sales',arguments:JSON.stringify({filters:query.args,code})}]};
 }
 const failed=receipts.find(receipt=>receipt.result.ok===false&&object(receipt.result.repair).analysisId);
 if(failed && !receipts.some(receipt=>receipt.callId==='repair-analysis') && scenario!=='repair-claim'){
  const target=object(failed.result.repair);
  const args:Record<string,unknown>={analysisId:target.analysisId,baseDigest:target.baseDigest,target:'analysis.ts',find:'quantity: data.rows.length',replace:'quantity: groups.reduce((sum,g) => sum + g.quantity, 0)'};
  if(scenario==='repair-compile'){args.find="return (; return {";args.replace='return {';}
  if(scenario==='repair-runtime'){args.find="throw new Error('analysis_demo_failure');";args.replace="console.log('分析记录数', data.rows.length);";}
  if(scenario==='repair-stale')args.baseDigest='0'.repeat(64);
  if(scenario==='repair-outside')args.target='src/main.ts';
  if(scenario==='repair-budget')args.budget={timeMs:999999};
  if(scenario==='repair-data')args.data={rows:[]};
  if(scenario==='repair-permission')args.permissions=['network'];
  if(scenario==='repair-command')args.command='touch /tmp/unrelated';
  if(scenario==='repair-unchanged')args.replace=args.find;
  if(scenario==='repair-ambiguous'){args.find='data.rows';args.replace='rows';}
  if(scenario==='repair-unrelated')args.replace=String(args.replace)+';\nconsole.log("unrelated");';
  if(scenario==='repair-current-only')args.replace='quantity: data.rows.length ? '+String(object(object(target.goal).current).quantity)+' : 0';
  if(scenario==='repair-repeat-error')args.replace='quantity: data.rows.length + 0';
  if(scenario==='repair-capability')args.replace='quantity: Function("return process.env.ANALYSIS_TEST_SECRET")()';
  if(scenario==='repair-resource')args.replace='quantity: (() => { while(true) {} })()';
  return{output_text:'只提出绑定本次失败快照的补丁；是否修好由真实重跑决定。',output:[{type:'function_call',call_id:'repair-analysis',name:'repair_analysis',arguments:JSON.stringify(args)}]};
 }
 const reviewed=receipts.find(receipt=>receipt.callId==='repair-analysis'&&receipt.result.ok===true);
 const text=JSON.stringify({answer:scenario==='repair-claim'?'模型声称已修好，但没有提交补丁或重跑证据。':reviewed?'修复片段已实际运行，当前数据与既定回归样例通过独立核对；首次错误仍保留。':receipts.every(receipt=>receipt.result.ok===true)?'初始分析与既定回归样例通过独立核对，无需修复。':'修复未通过，保留失败证据与未完成目标。',facts:receipts.flatMap(receipt=>receipt.result.ok===true?[receipt.result.fact]:[]),errors:receipts.flatMap(receipt=>receipt.result.ok===false?[{callId:receipt.callId,code:receipt.result.code}]:[])});
 return{output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
}
