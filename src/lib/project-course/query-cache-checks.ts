import {queryReadMetrics} from '../execution/query-activity';
import type {BehaviorCheck,CheckPlan} from '../execution/check';
import {sameValue} from '../execution/check';
import type {SandboxResult} from '../execution/types';
import type {ProjectLesson} from './guide';
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
const list=(value:unknown):unknown[]=>Array.isArray(value)?value:[];
const query={month:'2026-10',region:'华东',channel:'online'};
export const queryCacheData={dataset:'cache-rule-v1',rows:[
 {id:'east-online',month:'2026-10',region:'华东',channel:'online',product:'a',quantity:1,amountCents:7100},
 {id:'east-offline',month:'2026-10',region:'华东',channel:'offline',product:'b',quantity:2,amountCents:2900},
 {id:'south-online',month:'2026-10',region:'华南',channel:'online',product:'a',quantity:1,amountCents:3300},
 {id:'before-east',month:'2026-09',region:'华东',channel:'online',product:'a',quantity:1,amountCents:5000},
]};

function receipts(result:SandboxResult){return list(object(result.value).receipts).map(object);}
function facts(result:SandboxResult){return list(object(result.value).facts).map(object);}
function amounts(result:SandboxResult){return receipts(result).map(item=>object(item.result)).filter(item=>item.ok===true).map(item=>object(item.fact).amountCents);}
function codes(result:SandboxResult){return receipts(result).map(item=>object(item.result)).filter(item=>item.ok===false).map(item=>item.code);}
function hasVerifiedRead(result:SandboxResult){
 return result.events?.some(event=>{
  if(event.kind!=='tool-result')return false;
  const fact=object(event.output),filters=object(fact.filters);
  const rows=queryCacheData.rows.filter(row=>row.month===filters.month&&(filters.region===undefined||row.region===filters.region)&&(filters.channel===undefined||row.channel===filters.channel));
  return fact.dataset===queryCacheData.dataset&&fact.unit==='分'&&fact.amountCents===(rows.length?rows.reduce((sum,row)=>sum+row.amountCents,0):null)&&sameValue(fact.rowIds,rows.map(row=>row.id));
 })===true;
}
function evidence(result:SandboxResult){const metric=queryReadMetrics(result.events);return `${result.status}；实际读取 ${metric.reads} 次，复用 ${metric.reused} 次，读取最大并发 ${metric.peak}；${result.error??JSON.stringify(result.value)}`;}
export function queryCacheCheckPlan(lesson:ProjectLesson):CheckPlan{
 const phase=['cache-key','cache-ttl','cache-version','cache-pool','cache-singleflight','cache-cancel','cache-challenge'].indexOf(lesson.check);
 const checks:BehaviorCheck[]=[];
 const add=(id:string,label:string,input:unknown,verify:(result:SandboxResult)=>boolean,extra:Partial<BehaviorCheck>={})=>checks.push({id,label,input,data:queryCacheData,verify:result=>({passed:verify(result),evidence:evidence(result)}),...extra});
 const lab=(value:unknown)=>'实验 '+JSON.stringify(value);
 add('model-query','普通问答经过实际 MCP 读取，事实来自当前记录','2026-10 华东线上销售额',result=>facts(result)[0]?.amountCents===7100&&sameValue(facts(result)[0]?.rowIds,['east-online'])&&queryReadMetrics(result.events).reads===1&&!!result.events?.some(event=>event.kind==='model-request')&&!!result.events?.some(event=>event.kind==='mcp-message'&&object(event.output).direction==='sent'&&object(object(event.output).message).method==='tools/call'));
 add('repeat','同一缓存连续命中，两个调用标识各自保留',lab({queries:[query,query]}),result=>sameValue(amounts(result),[7100,7100])&&sameValue(receipts(result).map(item=>item.callId),['lab_0','lab_1'])&&queryReadMetrics(result.events).reads===1&&queryReadMetrics(result.events).reused===1);
 add('range-channel','地区与渠道改变后实际重新读取',lab({queries:[query,query,{...query,channel:'offline'},{...query,region:'华南'}]}),result=>sameValue(amounts(result),[7100,7100,2900,3300])&&queryReadMetrics(result.events).reads===3&&queryReadMetrics(result.events).reused===1);
 add('zero-empty','零金额与空集分别保留来源',lab({queries:[query,{...query,region:'华北'}]}),result=>sameValue(amounts(result),[0,null])&&sameValue(object(object(receipts(result)[0]?.result).fact).rowIds,['east-online'])&&queryReadMetrics(result.events).reads===2,{data:{...queryCacheData,rows:queryCacheData.rows.map(row=>row.id==='east-online'?{...row,amountCents:0}:row)}});
 if(phase>=1)add('ttl','同一缓存先命中，再经过有效期重新读取',lab({steps:[{query},{query},{waitMs:1200},{query}]}),result=>sameValue(amounts(result),[7100,7100,7100])&&queryReadMetrics(result.events).reads===2&&queryReadMetrics(result.events).reused===1&&!!result.events?.some(event=>event.kind==='wait-end'&&(event.durationMs??0)>=1100));
 if(phase>=2){
  const changed={...queryCacheData,rows:queryCacheData.rows.map(row=>row.id==='east-online'?{...row,amountCents:9300}:row)};
  add('version-grant','已命中后换版本与授权，再撤销查询范围',lab({steps:[{query},{query},{source:{version:'2'}},{query},{source:{scope:{id:'another-reader'}}},{query},{source:{scope:{regions:['华南']}}},{query}]}),result=>sameValue(amounts(result),[7100,7100,7100,7100])&&sameValue(codes(result),['query_permission'])&&facts(result).length===0&&queryReadMetrics(result.events).reads===3);
  add('fresh-snapshot','新运行捕获新记录后实际读取新金额','2026-10华东线上销售额',result=>facts(result)[0]?.amountCents===9300&&queryReadMetrics(result.events).reads===1,{data:changed});
  add('changed-snapshot','同次运行不能替换已捕获的 MCP 数据',lab({steps:[{query},{source:{version:'2',data:changed}},{query}]}),result=>sameValue(codes(result),['cache_source_changed'])&&facts(result).length===0);
  add('unchanged-version','记录改变但版本未变时拒绝旧事实',lab({steps:[{query},{query},{source:{data:changed}},{query}]}),result=>sameValue(codes(result),['cache_version_conflict'])&&facts(result).length===0&&queryReadMetrics(result.events).reads===1);
 }
 if(phase>=3){
  add('pool','不同查询可以并发，但读取数始终受限',lab({parallel:[query,{...query,channel:'offline'},{...query,region:'华南'},{month:'2026-09'}]}),result=>sameValue(amounts(result),[7100,2900,3300,5000])&&queryReadMetrics(result.events).reads===4&&queryReadMetrics(result.events).peak<=2&&queryReadMetrics(result.events).active===0);
  add('model-batch','模型同批请求保持原调用配对','2026-10 华东和华南销售额',result=>sameValue(facts(result).map(fact=>fact.amountCents).sort((a,b)=>Number(a)-Number(b)),[3300,10000])&&queryReadMetrics(result.events).reads===2&&queryReadMetrics(result.events).peak<=2,{scenario:'loop-reversed'});
  add('partial-failure','一次读取失败后释放并发名额并保留其它事实',lab({parallel:[query,{...query,region:'华南'},{month:'2026-09'}]}),result=>sameValue(amounts(result),[7100,5000])&&sameValue(codes(result),['data_unavailable'])&&queryReadMetrics(result.events).reads===3&&queryReadMetrics(result.events).peak<=2&&queryReadMetrics(result.events).active===0,{data:{...queryCacheData,failRegion:'华南'}});
 }
 if(phase>=4){
  add('model-duplicate','普通模型路径的重复请求也只读取一次','2026-10 华东线上销售额',result=>facts(result).every(fact=>fact.amountCents===7100)&&facts(result).length>0&&queryReadMetrics(result.events).reads===1&&queryReadMetrics(result.events).reused===2&&new Set(result.events?.filter(event=>event.kind==='tool-call'&&event.label==='query_sales').map(event=>event.callId)).size===3,{scenario:'query-duplicate-requests'});
  add('singleflight','相同键同时请求只实际读取一次',lab({parallel:[query,query,query]}),result=>sameValue(amounts(result),[7100,7100,7100])&&new Set(receipts(result).map(item=>item.callId)).size===3&&queryReadMetrics(result.events).reads===1&&queryReadMetrics(result.events).reused===2);
  add('failed-promise','失败不缓存，同一失败输入仍再次实际读取',lab({steps:[{parallel:[query,query,query]},{query}]}),result=>sameValue(amounts(result),[])&&codes(result).length===4&&codes(result).every(code=>code==='data_unavailable')&&queryReadMetrics(result.events).reads===2&&queryReadMetrics(result.events).reused===0,{data:{...queryCacheData,readError:true}});
 }
 if(phase>=5){
  const queued=[{month:'2026-10',region:'华南'},{month:'2026-09'},{month:'2026-10'}];
  add('cancel-queued','取消排队不启动读取，保留旧事实并允许后续查询',lab({steps:[{query},{parallel:queued,cancelAfterMs:20},{query},{query:queued[2]}]}),result=>sameValue(codes(result),['query_cancelled'])&&object(object(receipts(result)[4]?.result).fact).amountCents===7100&&object(object(receipts(result)[5]?.result).fact).amountCents===13300&&queryReadMetrics(result.events).reads===4&&queryReadMetrics(result.events).reused===1);
  add('stop-task','用户停止保留已取事实并停止后续派发',lab({parallel:[query,...queued]}),result=>hasVerifiedRead(result)&&!result.events?.some(event=>event.kind==='final')&&queryReadMetrics(result.events).peak<=2,{expectedStatus:'stopped',stopAfterEvent:'tool-result'});
 }
 return {version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000,outputChars:32000,maxSteps:48},checks};
}
