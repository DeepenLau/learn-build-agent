import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema, McpError, ErrorCode } from '@modelcontextprotocol/sdk/types.js';
import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import type { McpQueryRunner } from './query';
import type { McpScenario } from './types';
import { asRecord } from './types';
export function createSalesMcpServer(query: McpQueryRunner, scenario: McpScenario = 'normal') {
    const server = new Server({ name: 'course-sales-query', version: '1.0.0' }, { capabilities: scenario === 'mcp-no-tools' ? {} : { tools: {} } });
    if (scenario === 'mcp-no-tools')
        return server;
    let initialized = false;
    server.oninitialized = () => { initialized = true; };
    const ready = () => { if (!initialized)
        throw new McpError(ErrorCode.InvalidRequest, 'Initialize the connection first.'); };
    server.setRequestHandler(ListToolsRequestSchema, async (_request, extra) => {
        ready();
        const value = await query({ kind: 'describe' }, extra.signal);
        if (!Array.isArray(value) || value.length < 1 || value.length > 8)
            throw new McpError(ErrorCode.InvalidRequest, 'Invalid course tool registration.');
        const tools: Tool[] = value.map(raw => {
            const item = asRecord(raw), schema = asRecord(item.inputSchema);
            if (typeof item.name !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(item.name) || typeof item.description !== 'string' || item.description.length > 2000 || schema.type !== 'object' || JSON.stringify(schema).length > 8000)
                throw new McpError(ErrorCode.InvalidRequest, 'Invalid course tool registration.');
            return { name: item.name, description: item.description, inputSchema: { ...schema, type: 'object' } };
        });
        return { tools };
    });
    server.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
        ready();
        if (request.params.name !== 'query_sales')
            throw new McpError(ErrorCode.InvalidParams, 'Tool is outside the allowed scope.');
        if (scenario === 'mcp-tool-failure')
            return { isError: true, content: [{ type: 'text', text: JSON.stringify({ ok: false, code: 'data_unavailable' }) }] };
        const result = asRecord(await query({ kind: 'call', name: request.params.name, arguments: request.params.arguments ?? {} }, extra.signal));
        if (result.ok !== true) {
            const code = ['invalid_arguments', 'data_unavailable', 'unknown_tool'].includes(String(result.code)) ? String(result.code) : 'data_unavailable';
            return { isError: true, content: [{ type: 'text', text: JSON.stringify({ ok: false, code }) }] };
        }
        const fact = asRecord(result.value);
        // Named teaching faults alter transport representations, never compute another business answer.
        const text = scenario === 'mcp-conflicting-result' ? { ...fact, unit: '元' } : fact;
        return { ...(scenario === 'mcp-text-only' ? {} : { structuredContent: fact }), content: [{ type: 'text', text: JSON.stringify(text) }] };
    });
    return server;
}
