import { CodeSnippet } from './code-snippet';
import type {McpSource} from '@/lib/mcp/sources';
export function ProjectMcpSources({sources,http=false}:{sources:McpSource[];http?:boolean}) {
  return <section><h2>预置 MCP SDK 两端代码</h2><p>以下是实际运行的可信脚手架，只读展示。可编辑的 mcp-client.ts / mcp-service.ts 使用 adapters.mcp 接入它们；QuickJS 不导入 Node SDK。网页用内存协议模拟，{http ? '下载后按工程选择实际 HTTP 或 stdio；HTTP 的会话终止与连接关闭分别处理。' : '下载后用独立 stdio 服务。'}</p>{sources.map(source=><details key={source.path}><summary>{source.title}</summary><p>{source.path}</p><pre><CodeSnippet code={source.code} /></pre></details>)}</section>;
}
