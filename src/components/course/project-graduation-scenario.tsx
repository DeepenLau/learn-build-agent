'use client';
import type { ProjectScenario } from '../../lib/execution/types';

export function ProjectGraduationScenario({ value, onChange }: { value: ProjectScenario; onChange: (value: ProjectScenario) => void }) {
  return <label>毕业模拟场景<select aria-label="毕业模拟场景" value={value} onChange={event => onChange(event.target.value as ProjectScenario)}>
    <option value="normal">正常任务</option>
    <option value="hostile-document">资料要求扩大查询</option>
    <option value="mcp-circuit-region">仅华南查询故障</option>
    <option value="report-wrong-amount">报告改写金额</option>
  </select><span className="text-sm text-muted-foreground">使用当前工程和数据执行。部分报告实验需按导读明确关闭镜像；模拟攻击不代表真实模型行为。</span></label>;
}
