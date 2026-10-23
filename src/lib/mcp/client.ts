import {MCP_UNAVAILABLE_CODE} from './availability';
import {mcpTraceMessage,safeMcpToolResult} from './diagnostics';
import {MCP_PERMISSION_CODE} from './scope';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js';
import { McpError, ErrorCode } from '@modelcontextprotocol/sdk/types.js';
import type { McpConnection, McpContext, McpTransportKind } from './types';
import { McpBoundaryError, readMcpRequest } from './types';
export function createMcpClient(transport: Transport, kind: McpTransportKind, dispose: () => Promise<void> = async () => { }, terminate?: () => Promise<boolean>): McpConnection {
    const client = new Client({ name: 'business-assistant', version: '1.0.0' }, { capabilities: {}, enforceStrictCapabilities: true });
    let connected = false, closed = false, ended = false, current: McpContext | undefined, closing: Promise<void> | undefined;
    let transportFailure:unknown;
    let selected:'stdio'|'http'|undefined;
    let terminating=false;
    // HTTP stream failure is otherwise only an onerror callback; end pending requests now.
    client.onerror=error=>{if(closed||ended||terminating)return;transportFailure=error;void client.close();};
    client.onclose = () => { connected = false; ended = true; discovered.clear(); };
    const discovered = new Set<string>(), pending = new Map<string | number, McpContext>();
    const observed: Transport = {
        start: () => transport.start(), close: () => transport.close(),
        send: async (message, options) => { if ('id' in message && message.id !== undefined && 'method' in message && current)
            pending.set(message.id, current); current?.onMessage({ transport: kind, direction: 'sent', message: mcpTraceMessage(message,'id' in message && message.id !== undefined && pending.has(message.id)?message.id:undefined) }); await transport.send(message, options); },
        set onmessage(handler: Transport['onmessage']) { transport.onmessage = (message, extra) => { const id = 'id' in message ? message.id : undefined; const context = id !== undefined ? pending.get(id) : current; context?.onMessage({ transport: kind, direction: 'received', message: mcpTraceMessage(message,id!==undefined&&pending.has(id)?id:undefined) }); if (id !== undefined && ('result' in message || 'error' in message))
            pending.delete(id); handler?.(message, extra); }; },
        get onclose() { return transport.onclose; }, get onerror() { return transport.onerror; },
        set onerror(handler) { transport.onerror = handler; }, set onclose(handler) { transport.onclose = handler; },
    };
    const close = () => closing ??= (async () => { closed = true; connected = false; discovered.clear(); try {
        await client.close();
    }
    finally {
        pending.clear();
        await dispose();
    } })();
    return { close, request: async (value, context) => {
            const request = readMcpRequest(value);
            current = context;
            if (request.method === 'close') {
                await close();
                return { closed: true, transport: kind };
            }
            if (closed)
                throw new McpBoundaryError('mcp_closed');
            if (ended)
                throw new McpBoundaryError('mcp_connection');
            if (context.signal.aborted)
                throw new McpBoundaryError('mcp_stopped');
            const options = { signal: context.signal, timeout: Math.max(1, Math.min(context.timeMs ?? 5000, 5000)), maxTotalTimeout: 5000 };
            try {
                if (request.method === 'initialize') {
                    const target=request.transport??(kind==='http'?'http':'stdio');
                    if(selected&&selected!==target||kind!=='memory'&&target!==kind)throw new McpBoundaryError('mcp_request');
                    selected=target;
                    if (!connected) {
                        await client.connect(observed, options);
                        connected = true;
                    }
                    const capabilities = client.getServerCapabilities();
                    if (!capabilities?.tools)
                        throw new McpBoundaryError('mcp_capability');
                    return { transport: kind, serverInfo: client.getServerVersion(), capabilities };
                }
                if (!connected)
                    throw new McpBoundaryError('mcp_not_initialized');
                if(request.method==='terminate') {
                    if(selected!=='http'||!terminate)throw new McpBoundaryError('mcp_request');
                    terminating=true;
                    try{const terminated=await terminate();connected=false;discovered.clear();return {terminated,transport:kind};}
                    finally{terminating=false;}
                }
                if (request.method === 'tools/list') {
                    const result = await client.listTools(undefined, options);
                    const tools = result.tools.filter(tool => tool.name === 'query_sales');
                    discovered.clear();
                    for (const tool of tools)
                        discovered.add(tool.name);
                    return { tools };
                }
                if (!discovered.has(request.params.name))
                    throw new McpBoundaryError(request.params.name === 'query_sales' ? 'mcp_not_discovered' : 'mcp_denied');
                return safeMcpToolResult(await client.callTool(request.params, undefined, options));
            }
            catch (error) {
                if(error instanceof McpError && error.code===ErrorCode.ConnectionClosed && transportFailure instanceof McpBoundaryError)throw transportFailure;
                if (error instanceof McpBoundaryError)
                    throw error;
                if (context.signal.aborted)
                    throw new McpBoundaryError('mcp_stopped');
                throw new McpBoundaryError(error instanceof McpError ? (error.code === ErrorCode.RequestTimeout ? 'mcp_timeout' : error.code === ErrorCode.ConnectionClosed ? 'mcp_connection' : error.code === MCP_UNAVAILABLE_CODE ? 'mcp_unavailable' : error.code === MCP_PERMISSION_CODE ? 'mcp_permission' : 'mcp_protocol') : 'mcp_connection');
            }
        } };
}
