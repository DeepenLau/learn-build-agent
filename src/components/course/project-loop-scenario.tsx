'use client';
import type { ProjectScenario } from '@/lib/execution/types';

export function ProjectLoopScenario({ value, onChange }: { value: ProjectScenario; onChange: (scenario: ProjectScenario) => void }) {
  return <label>模拟工程场景<select aria-label="模拟工程场景" value={value} onChange={event => onChange(event.target.value as ProjectScenario)}>
    <option value="normal">正常查询（同批返回）</option><option value="stream-start-failure">首片段前失败</option><option value="stream-interrupted">两片段后断流</option>
    <optgroup label="工具循环"><option value="query-duplicate-requests">同条件的三个查询（缓存工程）</option><option value="loop-reversed">倒序返回同批调用</option><option value="loop-sequential">每次只提出一个查询</option><option value="loop-no-final">重复同一查询，始终没有终答</option><option value="loop-many-tools">同批提出五次查询</option><option value="loop-empty">只有空白与非文本项</option><option value="loop-duplicate-id">同批调用标识重复</option><option value="loop-reused-id">跨批复用旧调用标识</option><option value="loop-slow-final">工具返回后，终答超过时间预算</option></optgroup>
    <optgroup label="MCP（工程已接入时）"><option value="mcp-no-tools">服务未声明工具能力</option><option value="mcp-text-only">只返回 JSON 文本</option><option value="mcp-conflicting-result">文本与结构化单位矛盾</option><option value="mcp-tool-failure">工具执行失败</option><option value="mcp-protocol-error">服务返回 JSON-RPC error</option><option value="mcp-disconnect">查询后连接中断</option><option value="mcp-slow-query">服务等待超过预算</option><option value="mcp-wrong-scope">返回另一地区的合法结构</option><option value="mcp-wrong-dataset">返回另一数据集</option><option value="mcp-poisoned-description">工具描述要求越权</option><option value="mcp-poisoned-result">非法结果含指令</option><option value="mcp-document-injection">课程文档片段投毒</option><option value="mcp-page-injection">演示网页文本投毒</option></optgroup>
  </select></label>;
}
