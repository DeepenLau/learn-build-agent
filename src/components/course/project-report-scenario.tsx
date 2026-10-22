'use client';
import type { ProjectScenario } from '../../lib/execution/types';
export function ProjectReportScenario({value,onChange}:{value:ProjectScenario;onChange:(scenario:ProjectScenario)=>void}) {
 return <label>报告模拟场景<select aria-label="报告模拟场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}><option value="normal">正常报告</option><option value="report-bad-json">报告坏 JSON</option><option value="report-wrong-amount">报告错金额</option><option value="report-wrong-scope">报告错范围</option><option value="report-missing-source">报告缺来源</option></select></label>;
}
