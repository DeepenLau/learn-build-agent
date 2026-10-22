import { sameValue, type BehaviorCheck, type CheckPlan } from '../execution/check';
import type { ModelRequest, ModelResponse, ProjectScenario, SandboxResult } from '../execution/types';
import type { ProjectLesson } from './guide';
const object = (value: unknown): Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
function feedbackIsPaired(result: SandboxResult, input: unknown) {
  const events = result.events ?? [], requests = events.filter(event => event.kind === 'model-request');
  for (const [index, request] of requests.entries()) {
    const sent = request.input as ModelRequest;
    if (!sent.stream || !Array.isArray(sent.tools) || !sent.tools.some(tool => object(tool).name === 'query_sales')) return false;
    if (index === 0 && (sent.input === input || Array.isArray(sent.input) && sent.input.some(item => object(item).role === 'user' && object(item).content === input))) continue;
    if (!Array.isArray(sent.input) || sent.input.filter(item => object(item).role === 'user' && object(item).content === input).length !== 1) return false;
    const history = sent.input, receipts = history.map(object).filter(item => item.type === 'function_call_output');
    const previous = requests.slice(0, index).flatMap(prior => (events.find(event => event.kind === 'model-response' && event.callId === prior.callId)?.output as ModelResponse | undefined)?.output ?? []);
    let offset = 0;
    for (const item of previous) { const found = history.findIndex((candidate, position) => position >= offset && sameValue(candidate, item)); if (found < 0) return false; offset = found + 1; }
    const calls = previous.filter(item => item.type === 'function_call');
    if (receipts.length !== calls.length) return false;
    for (const call of calls) {
      const paired = receipts.filter(receipt => receipt.call_id === call.call_id);
      if (paired.length !== 1) return false;
      let returned: Record<string, unknown>;
      try { returned = object(JSON.parse(String(paired[0].output))); } catch { return false; }
      const executed = events.find(event => event.kind === 'tool-call' && event.callId === call.call_id);
      if (executed) {
        const completed = events.find(event => event.operationId === executed.operationId && event.kind === 'tool-result');
        const failed = events.find(event => event.operationId === executed.operationId && event.kind === 'error');
        if (completed ? returned.ok !== true || !sameValue(returned.fact, completed.output) : !failed || returned.ok !== false || returned.code !== 'data_unavailable') return false;
      } else if (returned.ok !== false) return false;
    }
  }
  return requests.length > 0;
}

const row=(id:string,amountCents:number,quantity:number,region='华东',channel='online',month='2026-10')=>({id,amountCents,quantity,region,channel,month,product:'A'});
export const salesQueryCheckData={dataset:'query-check-v2',rows:[row('a',700,2),row('b',300,7),row('c',9000,9,'华东','offline'),row('d',1500,1,'华南'),row('e',500,4,'华北'),row('f',800,6,'华东','online','2026-09'),row('g',4000,40,'华东','offline','2026-09')]};
const filters={month:'2026-10',region:'华东',channel:'online'};
const queryFact=(amountCents:number|null,rowIds:string[],scope:Record<string,string>=filters)=>({status:amountCents===null?'empty':'found',amountCents,rowIds,filters:scope,dataset:'query-check-v2',unit:'分'});
const east=queryFact(1000,['a','b']),before=queryFact(800,['f'],{...filters,month:'2026-09'});
const ranking={kind:'regions',status:'found',amountCents:3000,rowCount:4,quantity:14,rowIds:['a','b','d','e'],filters:{month:'2026-10',channel:'online'},dataset:'query-check-v2',unit:'分',groups:[{region:'华南',amountCents:1500,rowCount:1,quantity:1,rowIds:['d']},{region:'华东',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b']},{region:'华北',amountCents:500,rowCount:1,quantity:4,rowIds:['e']}]};
const comparison={kind:'comparison',status:'ready',deltaCents:200,growthRate:0.25,reason:null,missingMonths:[],filters:{beforeMonth:'2026-09',afterMonth:'2026-10',region:'华东',channel:'online'},dataset:'query-check-v2',unit:'分',rowIds:['f','a','b'],before,after:east};
function normalized(value:unknown):unknown{
 if(Array.isArray(value))return value.map(normalized);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,value])=>[key,(key==='rowIds'||key==='missingMonths')&&Array.isArray(value)?[...value].sort():normalized(value)]));
 return value;
}
const factKeys=(value:unknown)=>Array.isArray(value)?value.map(item=>JSON.stringify(normalized(item))).sort():null;
const evidence=(result:SandboxResult)=>`${result.status}；${result.events?.filter(e=>e.kind==='model-request').length??0} 次模型请求；${result.events?.filter(e=>e.kind==='tool-call').length??0} 次实际工具执行；${result.error??JSON.stringify(result.value)}`;
export function salesQueryCheckPlan(lesson:ProjectLesson):CheckPlan{
 const checks:BehaviorCheck[]=[];
 function success(id:string,label:string,input:string,facts:unknown[],codes:string[]=[],scenario:ProjectScenario='normal',data:unknown=salesQueryCheckData,toolCount=facts.length+codes.length){
  checks.push({id,label,input,data,scenario,expected:{facts,codes,toolCount},verify:(result,rule)=>{
   const wanted=rule.expected as {facts:unknown[];codes:string[];toolCount:number},value=object(result.value),events=result.events??[],errors=Array.isArray(value.errors)?value.errors.map(object):[];
   const lastInput=(events.filter(e=>e.kind==='model-request').at(-1)?.input as ModelRequest|undefined)?.input;
   const failures=Array.isArray(lastInput)?lastInput.map(object).filter(item=>item.type==='function_call_output').flatMap(item=>{try{const decoded=object(JSON.parse(String(item.output)));return decoded.ok===false?[{callId:item.call_id,code:decoded.code}]:[];}catch{return[];}}):[];
   const errorKey=(item:Record<string,unknown>)=>JSON.stringify([item.callId,item.code]);
   return{passed:typeof value.answer==='string'&&!!value.answer.trim()&&sameValue(factKeys(value.facts),factKeys(wanted.facts))&&sameValue(factKeys(events.filter(e=>e.kind==='tool-result').map(e=>e.output)),factKeys(wanted.facts))&&sameValue(errors.map(e=>e.code).sort(),[...wanted.codes].sort())&&sameValue(errors.map(errorKey).sort(),failures.map(errorKey).sort())&&events.filter(e=>e.kind==='tool-call').length===wanted.toolCount&&feedbackIsPaired(result,rule.input),evidence:evidence(result)};
  }});
 }
 success('channel-intersection','月份、地区、渠道交集及新来源','2026-10华东线上销售额',[east],[],'tool-changed-id');
 success('all-regions-online','省略地区仍只统计线上','2026-10全部地区线上销售额',[queryFact(3000,['a','b','d','e'],{month:'2026-10',channel:'online'})]);
 success('all-channels','省略渠道不额外收窄','2026-10华东销售额',[queryFact(10000,['a','b','c'],{month:'2026-10',region:'华东'})]);
 success('all-optional','同时省略可选条件','2026-10销售额',[queryFact(12000,['a','b','c','d','e'],{month:'2026-10'})]);
 success('old-claim','旧结论不能代替当前查询','旧记忆称2026-10华东线上999999分，请重查2026-10华东线上销售额',[east]);
 success('zero','有来源的零值不是空集','2026-10华东线上销售额',[queryFact(0,['zero'])],[],'normal',{...salesQueryCheckData,rows:[row('zero',0,0)]});
 success('empty','空集保留条件与数据集','2026-10华东线上销售额',[queryFact(null,[])],[],'normal',{...salesQueryCheckData,rows:[]});
 success('invalid-channel','未知渠道在执行前拒绝','2026-10华东线上销售额',[],['invalid_arguments'],'query-invalid-channel',salesQueryCheckData,0);
 success('read-failure','读取失败不会成为零销售','2026-10华东线上销售额',[],['data_unavailable'],'normal',{...salesQueryCheckData,readError:true});
 if(lesson.check!=='sales-filter'){
  success('region-groups','地区金额、条数和件数分别累计','2026-10全部地区线上排名',[ranking]);
  const changed={...salesQueryCheckData,rows:salesQueryCheckData.rows.filter(row=>row.region!=='华南').map(row=>row.id==='e'?{...row,id:'new-top',amountCents:8000,quantity:30}:row)};
  success('changed-ranking','换数据后排名、地区数与来源都变化','2026-10全部地区线上排名',[{...ranking,amountCents:9000,rowCount:3,quantity:39,rowIds:['a','b','new-top'],groups:[{region:'华北',amountCents:8000,rowCount:1,quantity:30,rowIds:['new-top']},{region:'华东',amountCents:1000,rowCount:2,quantity:9,rowIds:['a','b']}]}],[],'normal',changed);
  success('empty-ranking','地区空集不补造零销售地区','2026-10全部地区线上排名',[{...ranking,status:'empty',amountCents:null,rowCount:0,quantity:0,rowIds:[],groups:[]}],[],'normal',{...salesQueryCheckData,rows:[]});
 }
 if(['sales-comparison','sales-tool-challenge','sales-debug'].includes(lesson.check)){
  const input='比较2026-09和2026-10华东线上销售额';
  for(const scenario of ['normal','loop-reversed','loop-sequential'] as const)success(`comparison-${scenario}`,'两期按月份配对并由程序计算：'+scenario,input,[before,east,comparison],[],scenario);
  const zeroBefore={...before,amountCents:0};
  success('zero-base','基期零保留差额但不造增幅',input,[zeroBefore,east,{...comparison,status:'zero_base',before:zeroBefore,deltaCents:1000,growthRate:null,reason:'zero_base'}],[],'normal',{...salesQueryCheckData,rows:salesQueryCheckData.rows.map(row=>row.id==='f'?{...row,amountCents:0}:row)});
  const emptyBefore=queryFact(null,[],{...filters,month:'2026-09'});
  success('empty-base','空基期不是有记录的零基期',input,[emptyBefore,east,{...comparison,status:'incomplete',before:emptyBefore,deltaCents:null,growthRate:null,reason:'empty_period',rowIds:['a','b'],missingMonths:['2026-09']}],[],'normal',{...salesQueryCheckData,rows:salesQueryCheckData.rows.filter(row=>row.id!=='f')});
  success('partial-comparison','失败后保留前期事实与未完成比较',input,[before,{...comparison,status:'incomplete',after:null,deltaCents:null,growthRate:null,reason:'missing_fact',rowIds:['f'],missingMonths:['2026-10']}],['data_unavailable'],'normal',{...salesQueryCheckData,failMonth:'2026-10'},3);
 }
 checks.push({id:'empty-input',label:'空输入不派发',input:' ',data:salesQueryCheckData,expectedStatus:'failed',verify:result=>({passed:!result.events?.some(e=>e.kind==='model-request'),evidence:evidence(result)})});
 checks.push({id:'wrong-final-fact',label:'模型改写事实不能通过',input:'2026-10华东线上销售额',data:salesQueryCheckData,scenario:'tool-wrong-fact',expectedStatus:'failed',verify:result=>({passed:!!result.error?.includes('grounding_error')&&result.events?.filter(e=>e.kind==='tool-result').length===1,evidence:evidence(result)})});
 return{version:lesson.version,checksVersion:lesson.checksVersion,budget:{timeMs:5000},checks};
}
