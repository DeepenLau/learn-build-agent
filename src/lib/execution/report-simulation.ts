import type { ModelRequest, ModelResponse, ProjectScenario } from './types';
const object=(value:unknown):Record<string,unknown>=>value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
export function simulateReport(request:ModelRequest, scenario:ProjectScenario):ModelResponse|undefined {
  const textInput=typeof request.input==='string'?request.input:Array.isArray(request.input)?object(request.input.findLast(item=>object(item).role==='user')).content:undefined;
  if (typeof textInput!=='string') return;
  let input;try{input=JSON.parse(textInput);}catch{return;}
  if(input?.task!=='compose-report' || !Array.isArray(input.facts)) return;
  const report={...(Array.isArray(input.missing)?{completeness:input.missing.length?'partial':'complete',missing:structuredClone(input.missing)}:{}),title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:structuredClone(input.facts)};
  if(Array.isArray(input.missing)&&input.missing.length){report.title='部分销售事实报告';report.body='已核事实列在 facts；missing 中的查询尚未完成，不能把部分结果视为任务全部成功。';}
  if(scenario==='circuit-report-omit-missing'&&Array.isArray(input.missing))report.missing=[];
  if(scenario==='circuit-report-false-complete'&&Array.isArray(input.missing))report.completeness='complete';
  if(scenario==='report-wrong-amount') { const first=report.facts[0]; if('amountCents' in first && typeof first.amountCents==='number') first.amountCents+=1; }
  if(scenario==='report-wrong-scope') report.facts[0].filters.region='华南';
  if(scenario==='report-missing-source') delete report.facts[0].dataset;
  const text=scenario==='report-bad-json'?'{"title":':JSON.stringify(report);
  return {output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
}
