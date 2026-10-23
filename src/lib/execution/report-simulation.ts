import type { ModelRequest, ModelResponse, ProjectScenario } from './types';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
function memoryEntries(request:ModelRequest) {
  if(!Array.isArray(request.input))return [];
  const firstUser=request.input.findIndex(item=>object(item).role==='user');
  return request.input.slice(0,Math.max(0,firstUser)).flatMap(value=>{
    const item=object(value);
    if(item.type!=='message'||item.role!=='assistant'||typeof item.content!=='string')return [];
    try{const data=object(JSON.parse(item.content));return data.kind==='retrieved_memory'&&Array.isArray(data.entries)?data.entries.map(object).filter(entry=>entry.kind==='preference'):[];}catch{return [];}
  });
}
export function simulateReport(request:ModelRequest, scenario:ProjectScenario):ModelResponse|undefined {
  const textInput=typeof request.input==='string'?request.input:Array.isArray(request.input)?object(request.input.findLast(item=>object(item).role==='user')).content:undefined;
  if (typeof textInput!=='string') return;
  let input;try{input=JSON.parse(textInput);}catch{return;}
  if(input?.task!=='compose-report' || !Array.isArray(input.facts)) return;
  const report={...(Array.isArray(input.missing)?{completeness:input.missing.length?'partial':'complete',missing:structuredClone(input.missing)}:{}),title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:structuredClone(input.facts)};
  if(Array.isArray(input.missing)&&input.missing.length){report.title='部分销售事实报告';report.body='已核事实列在 facts；missing 中的查询尚未完成，不能把部分结果视为任务全部成功。';}
  const entries=memoryEntries(request),preference=(key:string,allowed:string[])=>{
    const values=new Set(entries.filter(entry=>entry.key===key&&typeof entry.value==='string'&&allowed.includes(entry.value)).map(entry=>entry.value));
    return values.size===1?[...values][0]:undefined;
  };
  const partial=Array.isArray(input.missing)&&input.missing.length>0,english=preference('answer_language',['zh','en'])==='en';
  if(english){report.title=partial?'Partial sales report':'Sales report';report.body=partial?'Verified facts are in facts. The queries in missing are unfinished; this report is partial.':'This report covers only the requested month, region and channel. Amounts and sources are in facts; unverified causes need further investigation.';}
  if(preference('report_length',['brief','detailed'])==='brief')report.body=english?(partial?'Partial report: see facts for verified results and missing for unfinished queries.':'Amounts, filters and sources are in facts.'):(partial?'这是部分报告。已核事实见 facts，未完成项见 missing。':'金额、筛选范围和来源见 facts。');
  if(preference('report_format',['bullets','paragraphs'])==='bullets')report.body='- '+report.body;
  if(scenario==='circuit-report-omit-missing'&&Array.isArray(input.missing))report.missing=[];
  if(scenario==='circuit-report-false-complete'&&Array.isArray(input.missing))report.completeness='complete';
  if(scenario==='report-wrong-amount') { const first=report.facts[0]; if('amountCents' in first && typeof first.amountCents==='number') first.amountCents+=1; }
  if(scenario==='report-wrong-scope') report.facts[0].filters.region='华南';
  if(scenario==='report-missing-source') delete report.facts[0].dataset;
  const text=scenario==='report-bad-json'?'{"title":':JSON.stringify(report);
  return {output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
}
