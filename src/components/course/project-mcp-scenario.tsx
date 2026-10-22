'use client';
import type {ProjectScenario} from '@/lib/execution/types';
export function ProjectMcpScenario({value,onChange}:{value:ProjectScenario;onChange:(scenario:ProjectScenario)=>void}) {
  return <label>MCP 教学场景<select aria-label="MCP 教学场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}>
    <option value="normal">正常查询</option><option value="mcp-no-tools">服务未声明工具能力</option><option value="mcp-text-only">只返回 JSON 文本</option><option value="mcp-conflicting-result">文本与结构化单位矛盾</option><option value="mcp-tool-failure">工具执行失败</option>
  </select></label>;
}
