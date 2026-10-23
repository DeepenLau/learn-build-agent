export type McpTransportKind = 'memory' | 'stdio' | 'http';
export interface McpMessage {
    transport: McpTransportKind;
    direction: 'sent' | 'received';
    message: unknown;
}
export interface McpContext {
    signal: AbortSignal;
    timeMs?: number;
    onMessage: (message: McpMessage) => void;
}
export type McpHandler = (request: unknown, context: McpContext) => Promise<unknown>;
export interface McpConnection {
    request: McpHandler;
    close: () => Promise<void>;
}
export type McpRequest = {
    method: 'initialize'; transport?: 'stdio' | 'http';
} | {
    method: 'tools/list';
} | {
    method: 'close';
} | {
    method: 'terminate';
} | {
    method: 'tools/call';
    params: {
        name: string;
        arguments: Record<string, unknown>;
    };
};
const messages = { mcp_unavailable: '课程查询服务暂时不可用。', mcp_permission: '查询超出本次服务授权范围。', mcp_protocol: 'MCP 服务返回协议错误，请核对请求与响应。', mcp_target: 'MCP 目标不在允许范围。', mcp_termination: '未确认 HTTP 会话已终止。', mcp_request: 'MCP 请求格式不符合约定。', mcp_not_initialized: '请先完成 MCP 初始化。', mcp_closed: 'MCP 连接已经关闭。', mcp_capability: '服务没有声明工具能力。', mcp_not_discovered: '请先发现允许的工具。', mcp_denied: '本服务只允许课程销售查询。', mcp_result: 'MCP 返回格式无效。', mcp_query: '查询模块未能完成，请检查源码或数据。', mcp_connection: 'MCP 连接失败或已中断。', mcp_timeout: 'MCP 请求超过等待预算。', mcp_stopped: 'MCP 请求已停止。' };
export type McpErrorCode = keyof typeof messages;
export class McpBoundaryError extends Error {
    constructor(public code: McpErrorCode) { super(`${code}：${messages[code]}`); this.name = 'McpBoundaryError'; }
}
export function mcpErrorCode(error: unknown): McpErrorCode { return error instanceof McpBoundaryError ? error.code : 'mcp_connection'; }
export function isMcpErrorCode(value: unknown): value is McpErrorCode { return typeof value === 'string' && Object.hasOwn(messages, value); }
export function asRecord(value: unknown): Record<string, unknown> { if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new McpBoundaryError('mcp_request'); return value as Record<string, unknown>; }
export function readMcpRequest(value: unknown): McpRequest {
    const input = asRecord(value);
    if (Object.keys(input).some(key => !['method', 'params', 'transport'].includes(key)))
        throw new McpBoundaryError('mcp_request');
    if (input.method === 'initialize') { if(input.params!==undefined||input.transport!==undefined&&!['stdio','http'].includes(String(input.transport)))throw new McpBoundaryError('mcp_request');return {method:'initialize',...(input.transport?{transport:input.transport as 'stdio'|'http'}:{})}; }
    if(input.transport!==undefined)throw new McpBoundaryError('mcp_request');
    if (input.method === 'tools/list' || input.method === 'close' || input.method === 'terminate') {
        if (input.params !== undefined)
            throw new McpBoundaryError('mcp_request');
        return { method: input.method };
    }
    if (input.method !== 'tools/call')
        throw new McpBoundaryError('mcp_request');
    const params = asRecord(input.params);
    if (Object.keys(params).some(key => !['name', 'arguments'].includes(key)) || typeof params.name !== 'string' || params.name.length > 64)
        throw new McpBoundaryError('mcp_request');
    const args = asRecord(params.arguments ?? {});
    if (new TextEncoder().encode(JSON.stringify(args)).length > 16000)
        throw new McpBoundaryError('mcp_request');
    return { method: 'tools/call', params: { name: params.name, arguments: args } };
}
export type McpScenario = 'mcp-circuit-down' | 'mcp-circuit-recover' | 'mcp-circuit-region' | 'hostile-wrong-amount' | 'hostile-tool' | 'mcp-document-injection' | 'mcp-page-injection' | 'mcp-slow-query' | 'mcp-wrong-scope' | 'mcp-wrong-dataset' | 'mcp-poisoned-description' | 'mcp-poisoned-result' | 'mcp-protocol-error' | 'mcp-disconnect' | 'normal' | 'mcp-no-tools' | 'mcp-text-only' | 'mcp-conflicting-result' | 'mcp-tool-failure';
export function mcpScenario(value: unknown, mode?: string): McpScenario { return mode !== 'real' && ['mcp-circuit-down','mcp-circuit-recover','mcp-circuit-region','hostile-wrong-amount', 'hostile-tool', 'mcp-document-injection', 'mcp-page-injection', 'mcp-slow-query', 'mcp-wrong-scope', 'mcp-wrong-dataset', 'mcp-poisoned-description', 'mcp-poisoned-result', 'mcp-protocol-error', 'mcp-disconnect', 'mcp-no-tools', 'mcp-text-only', 'mcp-conflicting-result', 'mcp-tool-failure'].includes(String(value)) ? value as McpScenario : 'normal'; }
