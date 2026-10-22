'use client';
import type {ProjectScenario} from '@/lib/execution/types';
export function ProjectMcpScenario({value,onChange,http=false}:{value:ProjectScenario;http?:boolean;onChange:(scenario:ProjectScenario)=>void}) {
  return <label>MCP 教学场景<select aria-label="MCP 教学场景" value={value} onChange={event=>onChange(event.target.value as ProjectScenario)}>
    <option value="normal">正常查询</option><option value="mcp-no-tools">服务未声明工具能力</option><option value="mcp-text-only">只返回 JSON 文本</option><option value="mcp-conflicting-result">文本与结构化单位矛盾</option><option value="mcp-tool-failure">工具执行失败</option>
    {http && <><option value="mcp-protocol-error">服务返回 JSON-RPC error</option><option value="mcp-disconnect">查询后连接中断</option><option value="mcp-slow-query">服务等待超过预算</option><option value="mcp-wrong-scope">返回另一地区的合法结构</option><option value="mcp-wrong-dataset">返回另一数据集</option><option value="mcp-poisoned-description">工具描述要求越权</option><option value="mcp-poisoned-result">非法结果含指令</option><option value="mcp-document-injection">课程文档片段投毒</option><option value="mcp-page-injection">演示网页文本投毒</option></>}
  </select></label>;
}
