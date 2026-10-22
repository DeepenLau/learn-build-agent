import type { ModelRequest, ModelResponse, ProjectScenario } from './types';
export function simulateReport(request:ModelRequest, scenario:ProjectScenario):ModelResponse|undefined {
  if (typeof request.input!=='string') return;
  let input;try{input=JSON.parse(request.input);}catch{return;}
  if(input?.task!=='compose-report' || !Array.isArray(input.facts)) return;
  const report={title:'销售事实报告',body:'以下结论仅覆盖本次查询的月份、地区与渠道。金额和来源见 facts；未查询的业务原因需要另行核实。',facts:structuredClone(input.facts)};
  if(scenario==='report-wrong-amount') { const first=report.facts[0]; if('amountCents' in first && typeof first.amountCents==='number') first.amountCents+=1; }
  if(scenario==='report-wrong-scope') report.facts[0].filters.region='华南';
  if(scenario==='report-missing-source') delete report.facts[0].dataset;
  const text=scenario==='report-bad-json'?'{"title":':JSON.stringify(report);
  return {output_text:text,output:[{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};
}
